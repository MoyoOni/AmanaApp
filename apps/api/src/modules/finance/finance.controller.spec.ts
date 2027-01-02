import { CanActivate, ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import request from 'supertest';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RefundsService } from '../integrations/refunds.service';
import { BankDetailsService } from '../vendors/bank-details.service';

import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

describe('FinanceController', () => {
  const refunds = { requestRefund: jest.fn(), checkRefund: jest.fn() };
  const finance = { getRecentPayments: jest.fn() };
  const bankDetails = { confirm: jest.fn() };
  const user = { id: 'user-1', role: UserRole.FINANCE as UserRole };
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user: typeof user }>().user = user;
      return true;
    },
  };
  const body = { paymentId: '0b1f2f2e-7a3b-4f0e-9d53-2f6b0b7f3a11', amount: 300, reason: 'Out of stock' };
  let app: INestApplication;

  const ask = (data: object) => request(app.getHttpServer()).post('/finance/refunds').send(data);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [FinanceController],
      providers: [
        { provide: FinanceService, useValue: finance },
        { provide: RefundsService, useValue: refunds },
        { provide: BankDetailsService, useValue: bankDetails },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(signIn)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0, '127.0.0.1');
  });

  beforeEach(() => {
    jest.resetAllMocks();
    user.role = UserRole.FINANCE;
  });

  afterAll(() => app.close());

  it('should let Finance refund', async () => {
    await ask({ ...body, reason: ' Out of stock ' }).expect(201);
    expect(refunds.requestRefund).toHaveBeenCalledWith(body, 'user-1');
  });

  it.each(Object.values(UserRole).filter((role) => role !== UserRole.FINANCE))('should refuse a %s', async (role) => {
    user.role = role;
    await ask(body).expect(403);
    await request(app.getHttpServer()).post('/finance/refunds/ref-1/check').expect(403);
    await request(app.getHttpServer()).post('/finance/bank-changes/chg-1/confirm').expect(403);
    expect(bankDetails.confirm).not.toHaveBeenCalled();
    expect(refunds.requestRefund).not.toHaveBeenCalled();
    expect(refunds.checkRefund).not.toHaveBeenCalled();
  });

  it.each([
    ['no reason', { ...body, reason: undefined }],
    ['a blank reason', { ...body, reason: '        ' }],
    ['no amount', { ...body, amount: undefined }],
    ['nothing', { ...body, amount: 0 }],
    ['a negative amount', { ...body, amount: -5 }],
    ['part of a naira', { ...body, amount: 1.5 }],
    ['an unknown field', { ...body, provider: 'flutterwave' }],
  ])('should refuse a refund with %s', async (_name, data) => {
    await ask(data).expect(400);
    expect(refunds.requestRefund).not.toHaveBeenCalled();
  });

  it.each([
    ['', 200, [undefined, undefined]],
    ['?status=PAID', 200, ['PAID', undefined]],
    ['?order=1001', 200, [undefined, 1001]],
    ['?order=abc', 400, null],
    ['?order=99999999999', 400, null],
    ['?status=NOPE', 400, null],
  ])('should list payments for "%s" with %i', async (query, code, asked) => {
    await request(app.getHttpServer()).get(`/finance/payments${query}`).expect(code);
    if (asked) expect(finance.getRecentPayments).toHaveBeenCalledWith(...asked);
    else expect(finance.getRecentPayments).not.toHaveBeenCalled();
  });
});
