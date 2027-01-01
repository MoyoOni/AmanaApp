import { Test } from '@nestjs/testing';
import { OrderStatus } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';

import { AdminService } from './admin.service';

describe('AdminService', () => {
  const tx = {
    order: { findUniqueOrThrow: jest.fn(), update: jest.fn() },
    orderEvent: { create: jest.fn() },
  };
  let service: AdminService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminService,
        {
          provide: PrismaService,
          useValue: { $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx) },
        },
      ],
    }).compile();
    service = moduleRef.get(AdminService);
  });

  describe('updateOrderStatus', () => {
    it('should record the status change in the order history', async () => {
      tx.order.findUniqueOrThrow.mockResolvedValue({ id: 'ord-1', status: OrderStatus.DELIVERED });
      tx.order.update.mockResolvedValue({ id: 'ord-1', status: OrderStatus.DISPUTED });

      const result = await service.updateOrderStatus('ord-1', 'DISPUTED', 'admin-1');

      expect(result.status).toBe(OrderStatus.DISPUTED);
      expect(tx.orderEvent.create).toHaveBeenCalledWith({
        data: {
          orderId: 'ord-1',
          actorId: 'admin-1',
          event: 'ORDER_STATUS_CHANGED_TO_DISPUTED',
          metadata: { previousStatus: 'DELIVERED', newStatus: 'DISPUTED' },
        },
      });
    });

    it('should not record history when the update fails', async () => {
      tx.order.findUniqueOrThrow.mockResolvedValue({ id: 'ord-1', status: OrderStatus.DELIVERED });
      tx.order.update.mockRejectedValue(new Error('invalid status'));

      await expect(service.updateOrderStatus('ord-1', 'NOPE', 'admin-1')).rejects.toThrow('invalid status');
      expect(tx.orderEvent.create).not.toHaveBeenCalled();
    });
  });
});
