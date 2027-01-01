import { Injectable } from '@nestjs/common';
import { BUYER_VENDOR_VIEW, PrismaService } from '../../db/prisma.service';
import { ShipmentStatus, UserRole } from '@prisma/client';

@Injectable()
export class LogisticsService {
  constructor(private prisma: PrismaService) {}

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
  }) {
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
  }) {
    return this.prisma.shipment.update({
      where: { id },
      data: {
        ...(data.status !== undefined && { status: data.status }),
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
  }

  async updateShipmentStatus(id: string, status: ShipmentStatus) {
    return this.prisma.shipment.update({
      where: { id },
      data: { status },
      include: {
        order: true,
        vendor: true,
      },
    });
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
    // This would typically involve getting status change history
    // For now, we'll return the shipment itself with its status history
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      omit: { pickupAddress: isBuyer },
      include: {
        order: true,
        vendor: isBuyer ? BUYER_VENDOR_VIEW : true,
      },
    });

    // In a real implementation, we'd track each status change with timestamps
    // For now, we'll return the current state
    return {
      shipment,
      history: [
        {
          status: shipment?.status,
          timestamp: shipment?.updatedAt,
          location: shipment?.deliveryAddress,
          details: `Shipment is ${shipment?.status}`,
        },
      ],
    };
  }
}