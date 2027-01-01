import { Test } from '@nestjs/testing';
import { OrdersService } from './orders.service';
import { PrismaService } from '../../db/prisma.service';
import { Order, OrderStatus, Quote } from '@prisma/client';

describe('OrdersService', () => {
  let ordersService: OrdersService;
  let prismaService: PrismaService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: PrismaService,
          useValue: {
            order: {
              create: jest.fn(),
              findMany: jest.fn(),
              findUnique: jest.fn(),
              update: jest.fn(),
            },
            quote: {
              findUnique: jest.fn(),
            },
            orderEvent: {
              create: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    ordersService = moduleRef.get(OrdersService);
    prismaService = moduleRef.get(PrismaService);
  });

  describe('createFromQuote', () => {
    it('should create an order from a quote', async () => {
      const mockQuote = {
        id: 'quote-id',
        requestId: 'request-id',
        vendorId: 'vendor-id',
        totalAmount: 1000,
        currency: 'NGN',
        request: { id: 'request-id' },
        vendor: { id: 'vendor-id' },
      };

      const mockOrder = {
        id: 'order-id',
        requestId: 'request-id',
        quoteId: 'quote-id',
        buyerId: 'buyer-id',
        totalAmount: 1000,
        currency: 'NGN',
        status: OrderStatus.CONFIRMED,
        request: { id: 'request-id' },
        quote: {
          vendor: { id: 'vendor-id' },
          lineItems: [],
        },
        buyer: { id: 'buyer-id' },
      };

      jest.spyOn(prismaService.quote, 'findUnique').mockResolvedValue(mockQuote as unknown as Quote);
      jest.spyOn(prismaService.order, 'create').mockResolvedValue(mockOrder as unknown as Order);

      const result = await ordersService.createFromQuote('quote-id', 'buyer-id');

      expect(result).toEqual(mockOrder);
      expect(prismaService.quote.findUnique).toHaveBeenCalledWith({
        where: { id: 'quote-id' },
        include: {
          request: true,
          vendor: true,
        },
      });
      expect(prismaService.order.create).toHaveBeenCalledWith({
        data: {
          requestId: 'request-id',
          quoteId: 'quote-id',
          buyerId: 'buyer-id',
          totalAmount: 1000,
          currency: 'NGN',
          status: OrderStatus.CONFIRMED,
        },
        include: {
          request: true,
          quote: {
            include: {
              vendor: { select: { id: true, legalName: true } },
              lineItems: true,
            },
          },
          buyer: { select: { id: true, name: true, email: true } },
        },
      });
    });
  });

  describe('getValidStatusTransitions', () => {
    it('should return valid status transitions', () => {
      const transitions = ordersService['getValidStatusTransitions']('CONFIRMED');
      expect(transitions).toContain('PENDING_PAYMENT');
      expect(transitions).toContain('CANCELLED');
    });
  });
});