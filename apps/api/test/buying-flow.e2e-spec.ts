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
  const attach = (person: Person, path: string) =>
    call(person, 'post', path).attach('file', Buffer.from('%PDF-1.4\n%%EOF'), { filename: 'Signed note.pdf', contentType: 'application/pdf' });
  const signInStaff = async (person: Person) => {
    const login = await call(null, 'post', '/auth/login', { email: `${person}@e2e.test`, password: PASSWORD }).expect(200);
    expect(login.body).toEqual({ requiresMfaSetup: true, mfaToken: expect.any(String) });
    const { mfaToken } = login.body;
    const { secret } = (await call(null, 'post', '/auth/login/mfa/setup', { mfaToken }).expect(200)).body;
    const done = await call(null, 'post', '/auth/login/mfa/setup/verify', { mfaToken, code: await generate({ secret }) }).expect(200);
    tokens[person] = done.body.accessToken;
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
    const people: [Person, string][] = [['buyer', '0801'], ['vendor', '0802'], ['admin', '0803']];
    for (const [person, prefix] of people) {
      const body = { name: `Test ${person}`, email: `${person}@e2e.test`, phone: `${prefix} 234 5678`, password: PASSWORD };
      const reply = await call(null, 'post', '/auth/signup', body).expect(201);
      expect(reply.body.user.role).toBe('BUYER');
      tokens[person] = reply.body.accessToken;
    }

    // The first staff account can only be made in the database
    await prisma.user.update({ where: { email: 'admin@e2e.test' }, data: { role: 'ADMIN' } });
    await signInStaff('admin');
  });

  it('lets an Admin invite staff, who choose their own password', async () => {
    const person = { name: 'Test finance', email: 'finance@e2e.test', phone: '0805 234 5678', role: 'FINANCE' };
    await call('buyer', 'post', '/users/staff', person).expect(403);
    paystack.request.mockReturnValue(of({ data: { id: 'email-0' } }));
    const invited = await call('admin', 'post', '/users/staff', person).expect(201);
    expect(invited.body).toMatchObject({ role: 'FINANCE', isEmailSent: true });
    expect(JSON.stringify(invited.body)).not.toMatch(/passwordHash|mfaSecret/);

    const token = /reset-password\?token=(\S+)/.exec(paystack.request.mock.calls[0][0].data.text)?.[1];
    await call(null, 'post', '/auth/reset-password', { token, newPassword: PASSWORD }).expect(200);
    await signInStaff('finance');
    await call('finance', 'post', '/users/staff', { ...person, email: 'more@e2e.test' }).expect(403);
  });

  it('takes a vendor application, which staff approve only after their checks', async () => {
    const application = {
      legalName: 'Eko Power Ltd', cacNumber: 'RC123456', tin: '1234567890', contactName: 'Ada', contactEmail: 'ada@eko.test', phone: '0802 111 1111',
      categories: ['SOLAR_POWER'], regions: ['Lagos'], references: 'Mr Bello, 0803 000 0000. Mrs Obi, 0805 000 0000.',
    };
    vendorId = (await call('vendor', 'put', '/vendors/me/application', application).expect(200)).body.application.id;
    await call('vendor', 'post', '/vendors/me/application/submit').expect(400);
    await attach('vendor', '/vendors/me/documents/CAC_CERTIFICATE').expect(201);
    const id = (await attach('vendor', '/vendors/me/documents/CONTACT_ID').expect(201)).body.id;
    await call('buyer', 'get', `/vendors/documents/${id}/link`).expect(404);
    await call('vendor', 'post', '/vendors/me/application/submit').expect(201);

    const approve = (person: Person) => call(person, 'patch', `/admin/vendors/${vendorId}/status`, { status: 'APPROVED' });
    await approve('finance').expect(403);
    expect((await approve('admin').expect(400)).body.message).toContain('Finish the checks');
    const checks = ['CAC_NUMBER', 'TAX_NUMBER', 'CONTACT_PHONED', 'REFERENCES'];
    await call('admin', 'put', `/admin/vendors/${vendorId}/checks`, { checks }).expect(200);
    await call('vendor', 'get', '/quotes').expect(403);
    await approve('admin').expect(200);
    await call('vendor', 'get', '/quotes').expect(200);
    await call('vendor', 'put', '/vendors/me/application', application).expect(400);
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

    const changes = { changes: 'Please use lithium batteries' };
    await call('vendor', 'post', `/requests/${requestId}/quotes/${quoteId}/changes`, changes).expect(403);
    await call('buyer', 'post', `/requests/${requestId}/quotes/${quoteId}/changes`, changes).expect(201);
    expect(JSON.stringify((await call('vendor', 'get', `/quotes/${quoteId}`).expect(200)).body)).not.toContain('lithium');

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

    const proof = await attach('admin', `/files/orders/${orderId}`).expect(201);
    await call('admin', 'post', `/admin/orders/${orderId}/delivery-approval`, { fileIds: [proof.body.id] }).expect(201);
    expect(await orderStatus()).toBe('DELIVERED');
  });

  it('holds the order and its money while a problem is open', async () => {
    const problem = { orderId, type: 'PARTIAL_DELIVERY', description: 'Two of the ten panels are missing' };
    await call('finance', 'post', '/disputes', problem).expect(403);
    const disputeId = (await call('buyer', 'post', '/disputes', problem).expect(201)).body.id;
    await call('vendor', 'post', '/disputes', problem).expect(400);
    expect(await orderStatus()).toBe('DISPUTED');

    await attach('buyer', `/files/disputes/${disputeId}`).expect(201);
    const seenByVendor = (await call('vendor', 'get', `/disputes/orders/${orderId}`).expect(200)).body;
    expect(seenByVendor).toMatchObject([{ description: problem.description, files: [] }]);
    await call('vendor', 'post', `/disputes/${disputeId}/replies`, { body: 'We packed eight by mistake' }).expect(201);
    expect((await call('buyer', 'get', `/disputes/orders/${orderId}`).expect(200)).body[0].replies).toEqual([]);

    const [payment] = (await call('finance', 'get', '/finance/payments').expect(200)).body;
    await call('finance', 'post', '/finance/refunds', { paymentId: payment.id, amount: 1, reason: 'Too early to refund' }).expect(400);
    const pay = () => call('finance', 'post', `/finance/payouts/${orderId}`, { reference: 'BANK-REF-0' });
    expect((await pay().expect(400)).body.message).toContain('not settled yet');

    const decision = { outcome: 'PARTIAL_REFUND', refundAmount: 200_000, resolution: 'Two panels were not delivered' };
    await call('finance', 'post', `/disputes/${disputeId}/settle`, decision).expect(403);
    await call('admin', 'post', `/disputes/${disputeId}/settle`, decision).expect(201);
    await call('admin', 'post', `/disputes/${disputeId}/settle`, decision).expect(400);
    expect(await orderStatus()).toBe('DELIVERED');
    expect((await pay().expect(400)).body.message).toContain('refund agreed in the dispute');
  });

  it('refunds the agreed part of the payment', async () => {
    const [payment] = (await call('finance', 'get', '/finance/payments').expect(200)).body;
    expect(payment.refundDue).toBe(200_000);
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
      'Quotes for request # are ready', 'We have received your payment for order #', 'Order # has been delivered',
      'A problem was reported on order #', 'The problem on order # has been settled', 'A refund for order # has been sent',
    ]);
    expect(await titles('vendor')).toEqual([
      'Your vendor application is approved', 'You are invited to quote on request #', 'Your quote was approved as order #', 'Order # has been paid',
      'We have approved the delivery of order #', 'A problem was reported on order #', 'The problem on order # has been settled',
      'Your payment for order # has been sent',
    ]);
    expect(await titles('admin')).toEqual([
      'Eko Power Ltd: New vendor application', '#: New request', '#: A vendor sent a quote', '#: The buyer asked for changes to a quote',
      '#: A dispute was opened', '#: There is a reply on a dispute',
    ]);
    expect(await titles('finance')).toEqual(['#: A dispute was settled with a refund']);

    await call('buyer', 'get', '/notifications/unread-count').expect(200, { count: 6 });
    await call('buyer', 'post', '/notifications/read').expect(200);
    await call('buyer', 'get', '/notifications/unread-count').expect(200, { count: 0 });
    await call('vendor', 'get', '/notifications/unread-count').expect(200, { count: 8 });
    await call(null, 'get', '/notifications').expect(401);

    paystack.request.mockReturnValue(of({ data: { id: 'email-1' } }));
    await app.get(MessageSender).sendPending();
    expect(await prisma.notification.groupBy({ by: ['channel', 'status'], _count: true, where: { channel: { not: 'IN_APP' } } })).toEqual([
      { channel: 'EMAIL', status: 'SENT', _count: 14 },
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

  it('lets another Admin reset a lost authenticator, which ends every session', async () => {
    const list = (await call('admin', 'get', '/users/staff').expect(200)).body as { id: string; email: string }[];
    const idOf = (person: Person) => list.find(({ email }) => email === `${person}@e2e.test`)?.id;
    const reset = (person: Person) => call('admin', 'post', `/users/staff/${idOf(person)}/reset-authenticator`, { reason: 'Lost phone, called back' });
    await reset('admin').expect(403);
    await call('finance', 'get', '/finance/payments').expect(200);
    await reset('finance').expect(201);
    await call('finance', 'get', '/finance/payments').expect(401);
    // A new token must come from a later second than the reset
    await new Promise((resolve) => setTimeout(resolve, 1_100));
    await signInStaff('finance');
    await call('finance', 'get', '/finance/payments').expect(200);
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
