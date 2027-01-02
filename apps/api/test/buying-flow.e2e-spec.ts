import * as crypto from 'crypto';

import { HttpService } from '@nestjs/axios';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { PARAMS_PROVIDER_TOKEN } from 'nestjs-pino';
import { generate } from 'otplib';
import { of } from 'rxjs';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { PrismaService } from '../src/db/prisma.service';
import { MessageSender } from '../src/modules/notifications/message-sender.service';
import { StorageService } from '../src/modules/files/storage.service';

const PASSWORD = 'a-long-password';
const DAY = 24 * 60 * 60 * 1000;
const soon = (days: number) => new Date(Date.now() + days * DAY).toISOString();

type Person = 'buyer' | 'vendor' | 'admin' | 'finance';

// Steps follow each other, as they do for one real order. Only Paystack and the file storage are replaced.
describe('One order, from sign-up to payout', () => {
  const paystack = { request: jest.fn() };
  const storage = { save: jest.fn(), remove: jest.fn(), createLink: jest.fn() };
  const tokens = {} as Record<Person, string>;
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let vendorId: string;
  let requestId: string;
  let quoteId: string;
  let orderId: string;
  let reference: string;

  const call = (person: Person | null, method: 'get' | 'post' | 'put' | 'patch', path: string, body?: object) => {
    const sent = request(app.getHttpServer())[method](`/api/v1${path}`);
    if (person) sent.set('Authorization', `Bearer ${tokens[person]}`);
    return body ? sent.send(body) : sent;
  };
  const orderStatus = async () => (await call('buyer', 'get', `/orders/${orderId}`).expect(200)).body.status;
  const fromPaystack = (event: string, data: object) => {
    const body = JSON.stringify({ event, data });
    const signature = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY ?? '').update(body).digest('hex');
    return request(app.getHttpServer())
      .post('/api/v1/integration/webhook/paystack')
      .set({ 'Content-Type': 'application/json', 'x-paystack-signature': signature })
      .send(body);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(paystack)
      .overrideProvider(StorageService)
      .useValue(storage)
      .overrideProvider(PARAMS_PROVIDER_TOKEN)
      .useValue({ pinoHttp: { level: 'silent' } })
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    prisma = app.get(PrismaService);
  });

  afterAll(() => app?.close());

  it('lets people sign up, and staff sign in only with a second factor', async () => {
    const people: [Person, string][] = [['buyer', '0801'], ['vendor', '0802'], ['admin', '0803'], ['finance', '0805']];
    for (const [person, prefix] of people) {
      const body = { name: `Test ${person}`, email: `${person}@e2e.test`, phone: `${prefix} 234 5678`, password: PASSWORD };
      const reply = await call(null, 'post', '/auth/signup', body).expect(201);
      expect(reply.body.user.role).toBe('BUYER');
      tokens[person] = reply.body.accessToken;
    }

    // The first staff account can only be made in the database
    await prisma.user.update({ where: { email: 'admin@e2e.test' }, data: { role: 'ADMIN' } });
    const signInStaff = async (person: Person) => {
      const login = await call(null, 'post', '/auth/login', { email: `${person}@e2e.test`, password: PASSWORD }).expect(200);
      expect(login.body).toEqual({ requiresMfaSetup: true, mfaToken: expect.any(String) });
      const { mfaToken } = login.body;
      const { secret } = (await call(null, 'post', '/auth/login/mfa/setup', { mfaToken }).expect(200)).body;
      const done = await call(null, 'post', '/auth/login/mfa/setup/verify', { mfaToken, code: await generate({ secret }) }).expect(200);
      tokens[person] = done.body.accessToken;
    };
    await signInStaff('admin');

    const users = await prisma.user.findMany({ where: { email: { in: ['vendor@e2e.test', 'finance@e2e.test'] } } });
    for (const [person, role] of [['vendor', 'VENDOR'], ['finance', 'FINANCE']] as const) {
      const id = users.find(({ email }) => email.startsWith(person))?.id;
      await call('admin', 'patch', `/users/${id}/role`, { role }).expect(200);
    }
    await signInStaff('finance');
    const vendor = await call(null, 'post', '/auth/login', { email: 'vendor@e2e.test', password: PASSWORD }).expect(200);
    tokens.vendor = vendor.body.accessToken;
  });

  it('takes a vendor application, which staff approve', async () => {
    const application = {
      legalName: 'Eko Power Ltd', contactName: 'Ada', contactEmail: 'ada@eko.test', contactPhone: '+2348021111111',
      categories: ['SOLAR_POWER'], regions: ['Lagos'],
    };
    vendorId = (await call('vendor', 'post', '/vendors/register', application).expect(201)).body.id;
    await call('admin', 'patch', `/admin/vendors/${vendorId}/status`, { status: 'APPROVED' }).expect(200);
  });

  it('turns a request into an invitation', async () => {
    const body = {
      category: 'SOLAR_POWER', description: '5kVA solar kit for a clinic', deliveryCity: 'Lagos', deliveryLga: 'Ikeja', deliveryAddress: '1 Test Road',
    };
    requestId = (await call('buyer', 'post', '/requests', body).expect(201)).body.id;

    await call('admin', 'patch', `/admin/requests/${requestId}/status`, { status: 'UNDER_REVIEW' }).expect(200);
    await call('admin', 'put', `/admin/requests/${requestId}/review`, {
      items: [{ description: 'Solar panel', quantity: 10, unit: 'unit' }],
      checks: ['UNITS_AND_QUANTITIES', 'SPECIFICATIONS', 'NOTHING_MISSING'],
    }).expect(200);
    await call('admin', 'post', `/admin/requests/${requestId}/ready`).expect(201);

    const quote = { requestId, validUntil: soon(7), lineItems: [{ description: 'Solar panel', quantity: 10, unit: 'unit', unitPrice: 100_000 }] };
    const early = await call('vendor', 'post', '/quotes', quote);
    expect(early.status).toBeGreaterThanOrEqual(400);
    await call('admin', 'post', `/admin/requests/${requestId}/invitations`, { vendorIds: [vendorId], deadline: soon(3) }).expect(201);
    quoteId = (await call('vendor', 'post', '/quotes', quote).expect(201)).body.id;
    await call('vendor', 'post', `/quotes/${quoteId}/send`).expect(201);
  });

  it('shows the buyer a quote only when staff choose it, and turns it into an order', async () => {
    const seen = async () => JSON.stringify((await call('buyer', 'get', `/requests/${requestId}`).expect(200)).body);
    expect(await seen()).not.toContain(quoteId);
    await call('admin', 'put', `/admin/requests/${requestId}/shared-quotes`, { quoteIds: [quoteId] }).expect(200);
    expect(await seen()).toContain(quoteId);

    const order = await call('buyer', 'post', `/orders/from-quote/${quoteId}`).expect(201);
    orderId = order.body.id;
    expect(order.body).toMatchObject({ status: 'CONFIRMED', totalAmount: 1_000_000 });
  });

  it('starts work only after Paystack confirms the payment', async () => {
    await call('vendor', 'patch', `/orders/${orderId}/status`, { status: 'IN_FULFILMENT' }).expect(400);

    paystack.request.mockReturnValue(of({ data: { data: { authorization_url: 'https://checkout.paystack.com/x' } } }));
    reference = (await call('buyer', 'post', '/integration/initiate-payment', { orderId }).expect(201)).body.reference;
    expect(paystack.request).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ amount: 100_000_000, reference }) }));

    const charge = { id: 1, reference, amount: 100_000_000, currency: 'NGN' };
    await request(app.getHttpServer()).post('/api/v1/integration/webhook/paystack').send({ event: 'charge.success', data: charge }).expect(401);
    expect(await orderStatus()).toBe('CONFIRMED');
    await fromPaystack('charge.success', charge).expect(200, { status: 'success' });
    await fromPaystack('charge.success', charge).expect(200, { status: 'already_processed' });
    expect(await orderStatus()).toBe('PAID');

    await call('vendor', 'patch', `/orders/${orderId}/status`, { status: 'IN_FULFILMENT' }).expect(200);
  });

  it('accepts a delivery only with proof', async () => {
    await call('admin', 'patch', `/admin/orders/${orderId}/status`, { status: 'DELIVERED' }).expect(400);
    await call('admin', 'post', `/admin/orders/${orderId}/delivery-approval`, { fileIds: [] }).expect(400);

    const proof = await call('admin', 'post', `/files/orders/${orderId}`)
      .attach('file', Buffer.from('%PDF-1.4\n%%EOF'), { filename: 'Signed note.pdf', contentType: 'application/pdf' })
      .expect(201);
    await call('admin', 'post', `/admin/orders/${orderId}/delivery-approval`, { fileIds: [proof.body.id] }).expect(201);
    expect(await orderStatus()).toBe('DELIVERED');
  });

  it('refunds part of the payment', async () => {
    const [payment] = (await call('finance', 'get', '/finance/payments').expect(200)).body;
    const refund = { paymentId: payment.id, amount: 200_000, reason: 'Two panels were missing' };
    await call('admin', 'post', '/finance/refunds', refund).expect(403);
    paystack.request.mockReturnValue(of({ data: { data: { id: 77, status: 'pending' } } }));
    await call('finance', 'post', '/finance/refunds', refund).expect(201, { status: 'PENDING', isReceived: true });

    paystack.request.mockReturnValue(of({ data: { data: { id: 77, status: 'processed' } } }));
    await fromPaystack('refund.processed', { transaction_reference: reference }).expect(200, { status: 'success' });
    await call('finance', 'post', '/finance/refunds', { ...refund, amount: 800_001 }).expect(400);
  });

  it('pays the vendor what is left minus 5%, once, into a confirmed account', async () => {
    const pay = () => call('finance', 'post', `/finance/payouts/${orderId}`, { reference: 'BANK-REF-1' });
    expect((await pay().expect(400)).body.message).toContain('bank details');

    const bank = { bankName: 'GTBank', bankAccountNo: '0123456789', bankAccountName: 'Eko Power Ltd' };
    await call('vendor', 'put', '/vendors/me/bank-details', { ...bank, password: 'wrong' }).expect(400);
    await call('vendor', 'put', '/vendors/me/bank-details', { ...bank, password: PASSWORD }).expect(200);
    expect((await pay().expect(400)).body.message).toContain('not confirmed');

    const [change] = (await call('finance', 'get', '/finance/bank-changes').expect(200)).body;
    expect(change).toMatchObject({ bankAccountNo: '0123456789', callPhone: '+2348022345678' });
    await call('finance', 'post', `/finance/bank-changes/${change.id}/confirm`).expect(201);

    expect((await pay().expect(201)).body).toMatchObject({ amount: 760_000, fee: 40_000, bankAccountNo: '0123456789' });
    await pay().expect(400);
    expect(await orderStatus()).toBe('CLOSED');
    await call('admin', 'patch', `/admin/orders/${orderId}/status`, { status: 'REFUNDED' }).expect(400);
  });

  it('has told each person what they need to know, in the app and by email', async () => {
    const titles = async (person: Person) =>
      (await call(person, 'get', '/notifications').expect(200)).body.map(({ title }: { title: string }) => title.replace(/(AM|RQ)-\d+/, '#')).reverse();
    expect(await titles('buyer')).toEqual([
      'Quotes for request # are ready', 'We have received your payment for order #', 'Order # has been delivered', 'A refund for order # has been sent',
    ]);
    expect(await titles('vendor')).toEqual([
      'You are invited to quote on request #', 'Your quote was approved as order #', 'Order # has been paid',
      'We have approved the delivery of order #', 'Your payment for order # has been sent',
    ]);
    expect(await titles('admin')).toEqual(['#: New request', '#: A vendor sent a quote']);

    await call('buyer', 'get', '/notifications/unread-count').expect(200, { count: 4 });
    await call('buyer', 'post', '/notifications/read').expect(200);
    await call('buyer', 'get', '/notifications/unread-count').expect(200, { count: 0 });
    await call('vendor', 'get', '/notifications/unread-count').expect(200, { count: 5 });
    await call(null, 'get', '/notifications').expect(401);

    paystack.request.mockReturnValue(of({ data: { id: 'email-1' } }));
    await app.get(MessageSender).sendPending();
    expect(await prisma.notification.groupBy({ by: ['channel', 'status'], _count: true, where: { channel: { not: 'IN_APP' } } })).toEqual([
      { channel: 'EMAIL', status: 'SENT', _count: 9 },
    ]);
  });

  it('lets someone who forgot their password choose a new one, once', async () => {
    paystack.request.mockClear();
    const reply = { message: 'If that email is registered, a reset link has been sent.' };
    await call(null, 'post', '/auth/forgot-password', { email: 'nobody@e2e.test' }).expect(200, reply);
    await call(null, 'post', '/auth/forgot-password', { email: 'buyer@e2e.test' }).expect(200, reply);
    for (let i = 0; i < 50 && paystack.request.mock.calls.length === 0; i++) await new Promise((resolve) => setTimeout(resolve, 20));
    expect(paystack.request).toHaveBeenCalledTimes(1);
    const { to, text } = paystack.request.mock.calls[0][0].data;
    expect(to).toBe('buyer@e2e.test');
    const token = /reset-password\?token=(\S+)/.exec(text)?.[1];

    await call(null, 'post', '/auth/reset-password', { token, newPassword: 'another-long-password' }).expect(200);
    await call(null, 'post', '/auth/reset-password', { token, newPassword: 'a-third-long-password' }).expect(400);
    await call(null, 'post', '/auth/login', { email: 'buyer@e2e.test', password: PASSWORD }).expect(401);
    await call(null, 'post', '/auth/login', { email: 'buyer@e2e.test', password: 'another-long-password' }).expect(200);
  });

  describe('when the buyer changes their mind', () => {
    // A second request, already at the point where the buyer has approved a quote
    const approvedOrder = async () => {
      const buyer = await prisma.user.findUniqueOrThrow({ where: { email: 'buyer@e2e.test' } });
      const place = { deliveryCity: 'Lagos', deliveryLga: 'Ikeja', deliveryAddress: '1 Test Road' };
      const made = await prisma.request.create({
        data: { buyerId: buyer.id, category: 'SOLAR_POWER', description: 'Batteries', status: 'QUOTED', ...place },
      });
      const quote = await prisma.quote.create({
        data: { requestId: made.id, vendorId, totalAmount: 5_000, status: 'SENT', sharedAt: new Date(), validUntil: soon(7) },
      });
      const order = await call('buyer', 'post', `/orders/from-quote/${quote.id}`).expect(201);
      return { id: order.body.id as string, requestId: made.id, quoteId: quote.id };
    };

    it('lets them cancel a request, which then takes no order', async () => {
      const body = { category: 'SOLAR_POWER', description: 'One inverter', deliveryCity: 'Lagos', deliveryLga: 'Ikeja', deliveryAddress: '1 Test Road' };
      const { id } = (await call('buyer', 'post', '/requests', body).expect(201)).body;
      await call('vendor', 'post', `/requests/${id}/cancel`).expect(403);
      expect((await call('buyer', 'post', `/requests/${id}/cancel`).expect(201)).body.status).toBe('CANCELLED');
      await call('buyer', 'post', `/requests/${id}/cancel`).expect(400);
      await call('admin', 'patch', `/admin/requests/${id}/status`, { status: 'UNDER_REVIEW' }).expect(400);
    });

    it('lets them cancel an unpaid order together with its request', async () => {
      const order = await approvedOrder();
      await call('buyer', 'post', `/requests/${order.requestId}/cancel`).expect(400);
      await call('buyer', 'post', `/orders/${order.id}/cancel`).expect(201, { id: order.id, status: 'CANCELLED' });
      expect((await call('buyer', 'get', `/requests/${order.requestId}`).expect(200)).body.status).toBe('CANCELLED');
      await call('buyer', 'post', '/integration/initiate-payment', { orderId: order.id }).expect(400);
    });

    it('keeps an order whose payment Paystack has received, even before its message arrives', async () => {
      const order = await approvedOrder();
      paystack.request.mockReturnValue(of({ data: { data: { authorization_url: 'https://checkout.paystack.com/y' } } }));
      const started = await call('buyer', 'post', '/integration/initiate-payment', { orderId: order.id }).expect(201);

      const verified = { id: 2, status: 'success', reference: started.body.reference, amount: 500_000, currency: 'NGN' };
      paystack.request.mockReturnValue(of({ data: { data: verified } }));
      await call('buyer', 'post', `/orders/${order.id}/cancel`).expect(400);
      expect((await call('buyer', 'get', `/orders/${order.id}`).expect(200)).body.status).toBe('PAID');
    });
  });
});
