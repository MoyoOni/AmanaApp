import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UNPAID_ORDER_STATUSES } from '@amana/core';
import { BUYER_VENDOR_VIEW, PrismaService } from '../../db/prisma.service';
import { OrderStatus, ShipmentStatus, UserRole } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

const BUYER_EVENTS = {
  [ShipmentStatus.IN_TRANSIT]: 'ORDER_DISPATCHED',
  [ShipmentStatus.FAILED]: 'DELIVERY_ATTEMPTED',
  [ShipmentStatus.DELIVERED]: 'DELIVERY_COMPLETED',
  [ShipmentStatus.PENDING_PICKUP]: undefined,
  [ShipmentStatus.RESCHEDULED]: undefined,
} as const satisfies Record<ShipmentStatus, string | undefined>;

const isUnpaid = (status: OrderStatus) => UNPAID_ORDER_STATUSES.some((unpaid) => unpaid === status);

@Injectable()
export class LogisticsService {
  constructor(
    private prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async isOrderOfVendor(orderId: string, vendorId: string, userId: string) {
    const owned = await this.prisma.order.count({
      where: { id: orderId, quote: { vendorId, vendor: { userId } } },
    });
    return owned > 0;
  }

  async createShipment(data: {
    orderId: string;
    vendorId: string;
    pickupAddress?: string;
    deliveryAddress: string;
    carrierName?: string;
    carrierPhone?: string;
    trackingRef?: string;
    eta?: Date;
  }, actorId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: data.orderId }, select: { status: true } });
    if (!order) throw new NotFoundException('Order not found');
    if (isUnpaid(order.status)) throw new BadRequestException('The buyer has not paid for this order yet, so delivery cannot start');
    if (order.status === OrderStatus.CANCELLED) throw new BadRequestException('This order was cancelled');

    return this.prisma.shipment.create({
      data: {
        orderId: data.orderId,
        vendorId: data.vendorId,
        pickupAddress: data.pickupAddress,
        deliveryAddress: data.deliveryAddress,
        carrierName: data.carrierName,
        carrierPhone: data.carrierPhone,
        trackingRef: data.trackingRef,
        eta: data.eta,
        status: ShipmentStatus.PENDING_PICKUP,
        events: { create: { status: ShipmentStatus.PENDING_PICKUP, actorId } },
      },
      include: {
        order: true,
        vendor: true,
      },
    });
  }

  async findAllShipments(params?: {
    status?: ShipmentStatus;
    orderId?: string;
    vendorId?: string;
    vendorUserId?: string;
    buyerId?: string;
    trackingRef?: string;
  }) {
    const { status, orderId, vendorId, vendorUserId, buyerId, trackingRef } = params || {};
    
    return this.prisma.shipment.findMany({
      where: {
        status,
        orderId,
        vendorId,
        order: buyerId ? { buyerId } : undefined,
        vendor: vendorUserId ? { userId: vendorUserId } : undefined,
        trackingRef: trackingRef ? { contains: trackingRef, mode: 'insensitive' } : undefined,
      },
      omit: { pickupAddress: Boolean(buyerId) },
      include: {
        order: {
          include: {
            buyer: { select: { id: true, name: true, email: !vendorUserId } },
          },
        },
        vendor: buyerId ? BUYER_VENDOR_VIEW : true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findShipmentById(id: string, role: UserRole) {
    const isBuyer = role === UserRole.BUYER;
    return this.prisma.shipment.findUnique({
      where: { id },
      omit: { pickupAddress: isBuyer },
      include: {
        order: {
          include: {
            buyer: { select: { id: true, name: true, email: role !== UserRole.VENDOR } },
          },
        },
        vendor: isBuyer ? BUYER_VENDOR_VIEW : true,
        attachments: true,
      },
    });
  }

  async updateShipment(id: string, data: {
    status?: ShipmentStatus;
    carrierName?: string;
    carrierPhone?: string;
    trackingRef?: string;
    eta?: Date;
    deliveryAddress?: string;
    verifiedAt?: Date;
    verifiedBy?: string;
  }, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      if (data.status === ShipmentStatus.IN_TRANSIT || data.status === ShipmentStatus.DELIVERED) {
        const { order } = await tx.shipment.findUniqueOrThrow({ where: { id }, select: { order: { select: { status: true } } } });
        if (isUnpaid(order.status)) throw new BadRequestException('The buyer has not paid for this order yet, so it cannot be delivered');
      }
      if (data.status !== undefined) {
        const { count } = await tx.shipment.updateMany({
          where: { id, status: { not: data.status } },
          data: { status: data.status },
        });
        if (count > 0) {
          await tx.shipmentEvent.create({ data: { shipmentId: id, status: data.status, actorId } });
          const { orderId } = await tx.shipment.findUniqueOrThrow({ where: { id }, select: { orderId: true } });
          await this.notifications.tellAboutOrder(tx, orderId, { buyer: BUYER_EVENTS[data.status] });
        }
      }

      return tx.shipment.update({
        where: { id },
        data: {
          ...(data.carrierName !== undefined && { carrierName: data.carrierName }),
          ...(data.carrierPhone !== undefined && { carrierPhone: data.carrierPhone }),
          ...(data.trackingRef !== undefined && { trackingRef: data.trackingRef }),
          ...(data.eta !== undefined && { eta: data.eta }),
          ...(data.deliveryAddress !== undefined && { deliveryAddress: data.deliveryAddress }),
          ...(data.verifiedAt !== undefined && { verifiedAt: data.verifiedAt }),
          ...(data.verifiedBy !== undefined && { verifiedBy: data.verifiedBy }),
        },
        include: {
          order: true,
          vendor: true,
        },
      });
    });
  }

  async updateShipmentStatus(id: string, status: ShipmentStatus, actorId: string) {
    return this.updateShipment(id, { status }, actorId);
  }

  async deleteShipment(id: string) {
    return this.prisma.shipment.delete({ where: { id } });
  }

  async addShipmentAttachment(shipmentId: string, attachmentData: {
    fileUrl: string;
    fileType: string;
    fileName: string;
    sizeBytes: number;
    description?: string;
  }) {
    return this.prisma.attachment.create({
      data: {
        shipmentId,
        fileUrl: attachmentData.fileUrl,
        fileType: attachmentData.fileType,
        fileName: attachmentData.fileName,
        sizeBytes: attachmentData.sizeBytes,
        description: attachmentData.description,
        uploadedBy: 'system', // Will be replaced by actual user ID when implemented with auth
      },
    });
  }

  async getShipmentTrackingHistory(shipmentId: string, role: UserRole) {
    const isBuyer = role === UserRole.BUYER;
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      omit: { pickupAddress: isBuyer },
      include: {
        order: true,
        vendor: isBuyer ? BUYER_VENDOR_VIEW : true,
      },
    });
    const history = await this.prisma.shipmentEvent.findMany({
      where: { shipmentId },
      select: { status: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    return { shipment, history };
  }
}
