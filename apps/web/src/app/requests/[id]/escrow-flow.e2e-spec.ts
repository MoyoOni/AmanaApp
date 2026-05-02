import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '../src/db/prisma.service';
import { OrderStatus, QuoteStatus } from '@prisma/client';

/**
 * E21 & F2: End-to-End Escrow and Payout Flow
 * Validates the core financial trust mechanism of the Amana platform.
 */
describe('Escrow & Settlement Lifecycle (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  
  // E2E State Tracking
  let testOrderId: string;
  let mockWebhookPayload: Record<string, unknown>;

  // Note: In a real test run, AppModule would be imported here with mocked guards
  // and authentication tokens bypassed or mocked for testing standard E2E flows.
  
  beforeAll(async () => {
    // Setup logic omitted for brevity, assumes an initialized app instance 
    // and a seeded test quote ready to be converted into an order.
    mockWebhookPayload = {
      event: 'charge.success',
      data: {
        reference: `test-ref-${Date.now()}`,
        status: 'success',
        amount: 50000000 // 500k NGN in kobo
      }
    };
  });

  it('1. [Buyer] Approves a quote to initialize the Escrow Order', async () => {
    // Buyer accepts the quote
    const res = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .send({ quoteId: 'test-quote-id' })
      .expect(201);

    expect(res.body.status).toBe(OrderStatus.PENDING);
    testOrderId = res.body.id;
  });

  it('2. [Webhook] External Gateway funds the Escrow idempotently', async () => {
    // Paystack Webhook hits the integration controller
    const res = await request(app.getHttpServer())
      .post('/api/v1/integration/webhook/paystack')
      .send(mockWebhookPayload)
      .set('x-paystack-signature', 'mock-valid-signature') // Bypass signature in test env
      .expect(200);

    expect(res.body.status).toBe('success');
    
    // Verify database escrow state updated
    const order = await prisma.order.findUnique({ where: { id: testOrderId } });
    expect(order?.status).toBe(OrderStatus.PAID);
  });

  it('3. [Logistics/Vendor] Marks the Order as DELIVERED', async () => {
    // Vendor updates fulfillment status
    await request(app.getHttpServer())
      .patch(`/api/v1/orders/${testOrderId}/status`)
      .send({ status: OrderStatus.DELIVERED })
      .expect(200);
  });

  it('4. [Finance] Generates the Settlement Payload for Vendor Payout', async () => {
    // Finance team requests payout breakdown
    const res = await request(app.getHttpServer())
      .get(`/api/v1/finance/payouts/prepare/${testOrderId}`)
      .expect(200);

    // Validates F3 logic (Commission structure calculation)
    expect(res.body.status).toBe('READY_FOR_SETTLEMENT');
    expect(res.body.payoutBreakdown).toBeDefined();
    expect(res.body.payoutBreakdown.netVendorPayout).toBeGreaterThan(0);
    expect(res.body.payoutBreakdown.amanaFee).toBeGreaterThan(0);
    expect(res.body.vendorBankDetails.accountNo).toBeDefined();
  });

  it('5. [Finance] Triggers Audit Log on payout execution', async () => {
    // Verify audit trailing captured the financial events
    const logs = await prisma.auditLog.findMany({
      where: { resourceId: testOrderId }
    });
    
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.some(l => l.action === 'PAYMENT_RECEIVED')).toBeTruthy();
  });
});