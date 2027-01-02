import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DISPUTABLE_ORDER_STATUSES, keptAmount, OPEN_DISPUTE_STATUSES, REQUEST_STATUS_FOR_ORDER } from '@amana/core';
import {
  DisputeOutcome, DisputeSeverity, DisputeSide, DisputeStatus, OrderStatus, PaymentStatus, Prisma, RefundStatus, RequestStatus, UserRole,
} from '@prisma/client';

import { hideContacts } from '../../common/interceptors/hide-contacts.interceptor';
import { lockOrder, PrismaService } from '../../db/prisma.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { NotificationsService } from '../notifications/notifications.service';

import { disputesOf, ordersOf } from './disputes-of';
import type { CreateDisputeDto, DisputeReplyDto, ListDisputesDto, SettleDisputeDto } from './dto/dispute.dto';

const OPEN = { in: [...OPEN_DISPUTE_STATUSES] } satisfies Prisma.DisputeWhereInput['status'];
const ALREADY_SETTLED = 'This dispute is already settled';

const SIDE_OF_ROLE: Partial<Record<UserRole, DisputeSide>> = { BUYER: DisputeSide.BUYER, VENDOR: DisputeSide.VENDOR };

const ORDER_FOR_STAFF = {
  select: {
    id: true, number: true, status: true, totalAmount: true, requestId: true,
    buyer: { select: { name: true } },
    quote: { select: { vendor: { select: { legalName: true } } } },
  },
} satisfies Prisma.DisputeInclude['order'];

@Injectable()
export class DisputesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // Holds the order, and with it the vendor's money, until staff settle the dispute
  async create(user: AuthUser, { orderId, type, description }: CreateDisputeDto) {
    return this.prisma.$transaction(async (tx) => {
      await lockOrder(tx, orderId);
      const order = await tx.order.findFirst({
        where: { id: orderId, ...ordersOf(user) },
        select: {
          status: true,
          requestId: true,
          disputes: { where: { status: OPEN }, select: { id: true } },
          payments: { where: { refunds: { some: { status: RefundStatus.PENDING } } }, select: { id: true } },
        },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (order.disputes.length > 0) throw new BadRequestException('We are already looking into a problem on this order. Add a reply there.');
      if (order.status === OrderStatus.CLOSED) {
        throw new BadRequestException('This order is complete and the vendor has been paid. Please send Amana a message instead.');
      }
      // Older orders could be marked Disputed by hand, always after delivery
      const heldStatus = order.status === OrderStatus.DISPUTED ? OrderStatus.DELIVERED : order.status;
      if (!DISPUTABLE_ORDER_STATUSES.some((status) => status === heldStatus)) {
        throw new BadRequestException('A problem can be reported from the moment an order is paid until it is complete');
      }
      if (order.payments.length > 0) {
        throw new BadRequestException('A refund on this order is on its way. You can report a problem once it is finished.');
      }

      // Conditional, because staff may move the order at the same moment
      const held = await tx.order.updateMany({ where: { id: orderId, status: order.status }, data: { status: OrderStatus.DISPUTED } });
      if (held.count === 0) throw new BadRequestException('This order has just changed. Please try again.');
      await tx.request.update({ where: { id: order.requestId }, data: { status: RequestStatus.DISPUTED } });
      const dispute = await tx.dispute.create({ data: { orderId, raisedById: user.id, type, description, heldStatus } });
      await tx.orderEvent.create({
        data: {
          orderId,
          actorId: user.id,
          event: `ORDER_STATUS_CHANGED_TO_${OrderStatus.DISPUTED}`,
          metadata: { previousStatus: order.status, newStatus: OrderStatus.DISPUTED, disputeId: dispute.id },
        },
      });
      await this.notifications.tellAboutOrder(tx, orderId, { buyer: 'DISPUTE_OPENED', vendor: 'DISPUTE_OPENED', staff: 'DISPUTE_OPENED' });
      return { id: dispute.id };
    });
  }

  async findAll({ page, limit, status, type, severity, orderId }: ListDisputesDto) {
    const where: Prisma.DisputeWhereInput = { status, type, severity, orderId };
    const [data, total] = await Promise.all([
      this.prisma.dispute.findMany({
        where,
        include: { order: ORDER_FOR_STAFF, raisedBy: { select: { name: true, role: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.dispute.count({ where }),
    ]);
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(id: string) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
      include: {
        order: ORDER_FOR_STAFF,
        raisedBy: { select: { name: true, role: true } },
        attachments: { orderBy: { createdAt: 'asc' } },
        replies: { orderBy: { createdAt: 'asc' }, include: { author: { select: { name: true, role: true } } } },
      },
    });
    if (!dispute) throw new NotFoundException('Dispute not found');
    return dispute;
  }

  // What the buyer or the vendor sees. What the other side wrote has no contact details,
  // and the other side's conversation with Amana and unshared files are left out.
  async findForOrder(user: AuthUser, orderId: string) {
    const side = SIDE_OF_ROLE[user.role];
    const disputes = await this.prisma.dispute.findMany({
      where: { orderId, ...disputesOf(user) },
      include: {
        raisedBy: { select: { role: true } },
        attachments: {
          where: { OR: [{ uploadedBy: user.id }, ...(side === DisputeSide.VENDOR ? [{ sharedWithVendors: true }] : [])] },
          select: { id: true, fileName: true, sizeBytes: true, createdAt: true, uploadedBy: true },
          orderBy: { createdAt: 'asc' },
        },
        replies: { where: { side }, orderBy: { createdAt: 'asc' }, include: { author: { select: { role: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return disputes.map(({ id, type, status, description, outcome, refundAmount, resolution, createdAt, resolvedAt, ...rest }) => {
      const isYours = rest.raisedById === user.id;
      return {
        id, type, status, outcome, refundAmount, resolution, createdAt, resolvedAt, isYours,
        raisedByRole: rest.raisedBy.role,
        description: isYours ? description : hideContacts(description),
        files: rest.attachments.map(({ uploadedBy, fileName, ...file }) => ({
          ...file,
          isYours: uploadedBy === user.id,
          fileName: uploadedBy === user.id ? fileName : hideContacts(fileName),
        })),
        replies: rest.replies.map((reply) => ({
          id: reply.id, body: reply.body, createdAt: reply.createdAt, isFromAmana: reply.author.role !== user.role,
        })),
      };
    });
  }

  async setSeverity(id: string, severity: DisputeSeverity) {
    const { count } = await this.prisma.dispute.updateMany({ where: { id, status: OPEN }, data: { severity } });
    if (count === 0) await this.refuse(id);
    return { id };
  }

  async reply(user: AuthUser, id: string, { body, side: chosenSide }: DisputeReplyDto) {
    const ownSide = SIDE_OF_ROLE[user.role];
    const side = ownSide ?? chosenSide;
    if (!side) throw new BadRequestException('Choose whether to write to the buyer or the vendor');

    return this.prisma.$transaction(async (tx) => {
      const dispute = await tx.dispute.findFirst({ where: { id, ...disputesOf(user) }, select: { orderId: true, status: true } });
      if (!dispute) throw new NotFoundException('Dispute not found');
      if (!OPEN_DISPUTE_STATUSES.some((open) => open === dispute.status)) throw new BadRequestException(ALREADY_SETTLED);
      const reply = await tx.disputeReply.create({ data: { disputeId: id, side, authorId: user.id, body } });
      await this.notifications.tellAboutOrder(tx, dispute.orderId, {
        buyer: !ownSide && side === DisputeSide.BUYER ? 'DISPUTE_REPLY' : undefined,
        vendor: !ownSide && side === DisputeSide.VENDOR ? 'DISPUTE_REPLY' : undefined,
        staff: ownSide && 'DISPUTE_REPLY',
      });
      return { id: reply.id };
    });
  }

  async investigate(id: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.dispute.updateMany({
        where: { id, status: DisputeStatus.OPEN },
        data: { status: DisputeStatus.UNDER_INVESTIGATION },
      });
      if (count === 0) throw new BadRequestException('Only a new dispute can be taken up');
      const { orderId } = await tx.dispute.findUniqueOrThrow({ where: { id }, select: { orderId: true } });
      await this.record(tx, id, actorId, 'DISPUTE_INVESTIGATION_STARTED', {});
      await this.notifications.tellAboutOrder(tx, orderId, { buyer: 'DISPUTE_UPDATED', vendor: 'DISPUTE_UPDATED' });
      return { id };
    });
  }

  // Lets the order go on from where it was. Only Finance moves money, so a refund is agreed here and made there.
  async settle(id: string, actorId: string, { outcome, refundAmount, resolution }: SettleDisputeDto) {
    const found = await this.prisma.dispute.findUnique({ where: { id }, select: { orderId: true } });
    if (!found) throw new NotFoundException('Dispute not found');

    return this.prisma.$transaction(async (tx) => {
      const { orderId } = found;
      await lockOrder(tx, orderId);
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        select: {
          status: true,
          requestId: true,
          payments: {
            where: { type: 'ESCROW', status: { in: [PaymentStatus.PAID, PaymentStatus.IN_ESCROW] } },
            select: { amount: true, refunds: { select: { amount: true, status: true } } },
          },
          disputes: { select: { id: true, heldStatus: true, refundTotal: true } },
        },
      });
      const agreed = this.agreeRefund(order, outcome, refundAmount);

      const { count } = await tx.dispute.updateMany({
        where: { id, status: OPEN },
        data: { status: DisputeStatus.RESOLVED, outcome, resolution, ...agreed, resolvedById: actorId, resolvedAt: new Date() },
      });
      if (count === 0) throw new BadRequestException(ALREADY_SETTLED);

      if (order.status === OrderStatus.DISPUTED) {
        // Before the earlier status was saved, only a delivered order could be disputed
        const status = order.disputes.find((dispute) => dispute.id === id)?.heldStatus ?? OrderStatus.DELIVERED;
        await tx.order.update({ where: { id: orderId }, data: { status } });
        await tx.request.update({
          where: { id: order.requestId },
          data: { status: REQUEST_STATUS_FOR_ORDER[status] ?? RequestStatus.APPROVED },
        });
        await tx.orderEvent.create({
          data: { orderId, actorId, event: 'DISPUTE_SETTLED', metadata: { previousStatus: order.status, newStatus: status, disputeId: id, outcome } },
        });
      }
      await this.record(tx, id, actorId, 'DISPUTE_RESOLVED', { outcome, resolution, ...agreed });
      await this.notifications.tellAboutOrder(tx, orderId, {
        buyer: 'DISPUTE_RESOLVED',
        vendor: 'DISPUTE_RESOLVED',
        staff: agreed.refundTotal ? 'REFUND_AGREED' : undefined,
      });
      return { id };
    });
  }

  private agreeRefund(
    { payments, disputes }: { payments: Parameters<typeof keptAmount>[0][]; disputes: { refundTotal: number | null }[] },
    outcome: DisputeOutcome,
    refundAmount?: number,
  ): { refundAmount: number | null; refundTotal: number | null } {
    if (outcome !== DisputeOutcome.PARTIAL_REFUND && outcome !== DisputeOutcome.FULL_REFUND) return { refundAmount: null, refundTotal: null };

    const paid = payments.reduce((sum, { amount }) => sum + amount, 0);
    const refunded = paid - payments.reduce((sum, payment) => sum + keptAmount(payment), 0);
    // An earlier dispute may have agreed a refund that Finance has not made yet
    const spokenFor = Math.max(refunded, ...disputes.map(({ refundTotal }) => refundTotal ?? 0));
    const left = paid - spokenFor;
    if (left <= 0) throw new BadRequestException('There is no money left on this order to refund');
    if (outcome === DisputeOutcome.FULL_REFUND) return { refundAmount: left, refundTotal: paid };
    if (!refundAmount || refundAmount >= left) {
      throw new BadRequestException(`A partial refund must be less than the ${left} naira that is left. Choose a full refund instead.`);
    }
    return { refundAmount, refundTotal: spokenFor + refundAmount };
  }

  private async record(
    tx: Pick<Prisma.TransactionClient, 'auditLog'>,
    id: string,
    actorId: string,
    action: string,
    metadata: Prisma.InputJsonObject,
  ) {
    await tx.auditLog.create({ data: { actorId, action, resource: 'DISPUTE', resourceId: id, metadata } });
  }

  private async refuse(id: string): Promise<never> {
    await this.findOne(id);
    throw new BadRequestException(ALREADY_SETTLED);
  }

  async getDisputeStats() {
    const [open, underInvestigation, resolved, closed] = await Promise.all([
      this.prisma.dispute.count({ where: { status: DisputeStatus.OPEN } }),
      this.prisma.dispute.count({ where: { status: DisputeStatus.UNDER_INVESTIGATION } }),
      this.prisma.dispute.count({ where: { status: DisputeStatus.RESOLVED } }),
      this.prisma.dispute.count({ where: { status: DisputeStatus.CLOSED } }),
    ]);

    return {
      open,
      underInvestigation,
      resolved,
      closed,
      total: open + underInvestigation + resolved + closed,
    };
  }

  async getDisputeAnalytics() {
    const [disputeTypes, disputeSeverities, resolutionTimeResult] = await Promise.all([
      this.prisma.dispute.groupBy({ by: ['type'], _count: true }),
      this.prisma.dispute.groupBy({ by: ['severity'], _count: true }),
      this.prisma.$queryRaw<{ avg_resolution_time: number }[]>`
        SELECT AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt"))) / 3600 AS avg_resolution_time
        FROM "disputes"
        WHERE status IN ('RESOLVED', 'CLOSED') AND "resolvedAt" IS NOT NULL
      `,
    ]);

    const avgResolutionTime = resolutionTimeResult[0]?.avg_resolution_time ?? 0;

    return {
      byType: disputeTypes,
      bySeverity: disputeSeverities,
      avgResolutionTimeHours: Math.round(avgResolutionTime),
    };
  }
}
