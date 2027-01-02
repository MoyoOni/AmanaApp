import { BadRequestException, ValidationPipe, type Type } from '@nestjs/common';

import { CreateDisputeDto, DisputeReplyDto, SettleDisputeDto } from './dispute.dto';

describe('dispute input', () => {
  const pipe = new ValidationPipe({
    whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true },
  });
  const check = (metatype: Type, body: object) => pipe.transform(body, { type: 'body', metatype });
  const report = { orderId: '7c9e6679-7425-40de-944b-e07fc1f90ae7', type: 'DAMAGED_GOODS', description: '  Two panels are cracked ' };
  const decision = { outcome: 'NO_FAULT', resolution: 'The photos show no damage' };

  it('should accept complete input', async () => {
    await expect(check(CreateDisputeDto, report)).resolves.toMatchObject({ description: 'Two panels are cracked' });
    await expect(check(SettleDisputeDto, decision)).resolves.toMatchObject(decision);
    await expect(check(SettleDisputeDto, { ...decision, outcome: 'PARTIAL_REFUND', refundAmount: 5000 })).resolves.toMatchObject({ refundAmount: 5000 });
    await expect(check(DisputeReplyDto, { body: 'Hello', side: 'VENDOR' })).resolves.toMatchObject({ side: 'VENDOR' });
  });

  it.each([
    ['no order', CreateDisputeDto, { ...report, orderId: undefined }],
    ['an unknown type', CreateDisputeDto, { ...report, type: 'BAD' }],
    ['too little text', CreateDisputeDto, { ...report, description: '  broken  ' }],
    ['a severity, which staff choose', CreateDisputeDto, { ...report, severity: 'CRITICAL' }],
    ['a file address', CreateDisputeDto, { ...report, evidenceUrls: ['https://example.com'] }],
    ['a partial refund without an amount', SettleDisputeDto, { ...decision, outcome: 'PARTIAL_REFUND' }],
    ['a partial refund of half a naira', SettleDisputeDto, { ...decision, outcome: 'PARTIAL_REFUND', refundAmount: 0.5 }],
    ['no explanation', SettleDisputeDto, { outcome: 'REPLACED', resolution: '' }],
    ['an empty reply', DisputeReplyDto, { body: '   ' }],
  ])('should refuse %s', async (_case, metatype, body) => {
    await expect(check(metatype, body)).rejects.toThrow(BadRequestException);
  });
});
