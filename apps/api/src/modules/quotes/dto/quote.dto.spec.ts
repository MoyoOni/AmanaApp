import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CreateQuoteDto, UpdateQuoteDto } from './quote.dto';

// The same options as the global pipe in main.ts
const check = (type: typeof CreateQuoteDto | typeof UpdateQuoteDto, body: object) => {
  const dto = plainToInstance<object, object>(type, body, { enableImplicitConversion: true });
  return { dto, errors: validateSync(dto, { whitelist: true, forbidNonWhitelisted: true }).map((e) => e.property) };
};

describe('quote input', () => {
  const item = { description: 'Cement', quantity: 2.5, unit: 'bag', unitPrice: 500 };
  const quote = {
    requestId: '0b1f2f2e-7a3b-4f0e-9d53-2f6b0b7f3a11',
    validUntil: '2027-01-09T00:00:00.000Z',
    lineItems: [item],
  };

  it('should accept a quote and read its dates', () => {
    const { dto, errors } = check(CreateQuoteDto, quote);

    expect(errors).toEqual([]);
    expect(dto).toHaveProperty('validUntil', new Date(quote.validUntil));
  });

  it.each([
    ['lineItems', { lineItems: [] }],
    ['lineItems', { lineItems: [{ ...item, unitPrice: 1.5 }] }],
    ['lineItems', { lineItems: [{ ...item, quantity: 'many' }] }],
    ['lineItems', { lineItems: [{ ...item, description: '' }] }],
    ['validUntil', { validUntil: 'soon' }],
    ['requestId', { requestId: 'x' }],
    // Totals come from the items, and status changes have their own routes
    ['totalAmount', { totalAmount: 1 }],
    ['status', { status: 'APPROVED' }],
  ])('should refuse a wrong %s', (property, change) => {
    expect(check(CreateQuoteDto, { ...quote, ...change }).errors).toEqual([property]);
  });

  it('should let a draft clear its delivery dates', () => {
    const { dto, errors } = check(UpdateQuoteDto, { deliveryWindowEnd: null });

    expect(errors).toEqual([]);
    expect(dto).toHaveProperty('deliveryWindowEnd', null);
  });
});
