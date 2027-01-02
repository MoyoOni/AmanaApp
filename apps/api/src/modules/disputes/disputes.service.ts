import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../db/prisma.service';
import { DisputeStatus, DisputeType, DisputeSeverity, Prisma, UserRole } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class DisputesService {
  constructor(
    private prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async tellBothSides(orderId: string, from: DisputeStatus, to: DisputeStatus) {
    const isSettled = (status: DisputeStatus) => status === DisputeStatus.RESOLVED || status === DisputeStatus.CLOSED;
    // Closing a dispute that was already resolved is not news
    if (from === to || (isSettled(from) && isSettled(to))) return;
    const event = isSettled(to) ? 'DISPUTE_RESOLVED' : 'DISPUTE_UPDATED';
    await this.prisma.$transaction((tx) => this.notifications.tellAboutOrder(tx, orderId, { buyer: event, vendor: event }));
  }

  // The other party may have raised the dispute, so their contact details stay with staff
  private raisedByFields(role: UserRole) {
    const isStaff = role === UserRole.ADMIN || role === UserRole.FINANCE;
    return { id: true, name: role !== UserRole.BUYER, email: isStaff };
  }

  async createDispute(data: {
    orderId: string;
    raisedById: string;
    type: DisputeType;
    severity: DisputeSeverity;
    description: string;
    evidenceUrls?: string[];
  }, role: UserRole) {
    const dispute = await this.prisma.dispute.create({
      data: {
        orderId: data.orderId,
        raisedById: data.raisedById,
        type: data.type,
        severity: data.severity,
        description: data.description,
        status: DisputeStatus.OPEN,
      },
      include: {
        order: {
          include: { buyer: { select: { id: true, name: true, email: role !== UserRole.VENDOR } } },
        },
        raisedBy: { select: this.raisedByFields(role) },
      },
    });
    await this.prisma.$transaction((tx) =>
      this.notifications.tellAboutOrder(tx, data.orderId, { buyer: 'DISPUTE_OPENED', vendor: 'DISPUTE_OPENED', staff: 'DISPUTE_OPENED' }),
    );
    return dispute;
  }

  async findAllDisputes(params: {
    status?: DisputeStatus;
    type?: DisputeType;
    severity?: DisputeSeverity;
    orderId?: string;
    order?: Prisma.OrderWhereInput;
    page?: number;
    limit?: number;
  }, role: UserRole) {
    const { status, type, severity, orderId, order, page = 1, limit = 10 } = params;

    const skip = (page - 1) * limit;

    const disputes = await this.prisma.dispute.findMany({
      where: { status, type, severity, orderId, order },
      include: {
        order: {
          include: { buyer: { select: { id: true, name: true, email: role !== UserRole.VENDOR } } },
        },
        raisedBy: { select: this.raisedByFields(role) },
      },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    const total = await this.prisma.dispute.count({
      where: { status, type, severity, orderId, order },
    });

    return {
      data: disputes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findDisputeById(id: string, role: UserRole) {
    return this.prisma.dispute.findUnique({
      where: { id },
      include: {
        order: {
          include: { buyer: { select: { id: true, name: true, email: role !== UserRole.VENDOR } } },
        },
        raisedBy: { select: this.raisedByFields(role) },
        attachments: true,
      },
    });
  }

  async updateDispute(id: string, data: {
    status?: DisputeStatus;
    resolution?: string;
    resolvedById?: string;
    evidenceUrls?: string[];
  }) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
    });

    if (!dispute) {
      throw new Error(`Dispute ${id} not found`);
    }

    const updateData: {
      status?: DisputeStatus;
      resolution?: string;
      resolvedById?: string;
      resolvedAt?: Date;
    } = {};

    if (data.status !== undefined) updateData.status = data.status;
    if (data.resolution !== undefined) updateData.resolution = data.resolution;
    if (data.resolvedById !== undefined) updateData.resolvedById = data.resolvedById;

    if (
      data.status !== undefined &&
      ([DisputeStatus.RESOLVED, DisputeStatus.CLOSED] as DisputeStatus[]).includes(data.status)
    ) {
      updateData.resolvedAt = new Date();
    }

    const updatedDispute = await this.prisma.dispute.update({
      where: { id },
      data: updateData,
      include: {
        order: true,
        raisedBy: { select: { id: true, name: true, email: true } },
      },
    });

    // E31: Audit log for dispute update
    if (data.status) {
      await this.prisma.auditLog.create({
        data: {
          actorId: data.resolvedById || null, // ID of the person updating the dispute
          action: 'DISPUTE_STATUS_UPDATED',
          resource: 'DISPUTE',
          resourceId: id,
          metadata: {
            previousStatus: dispute.status,
            newStatus: data.status,
            updatedBy: data.resolvedById || 'UNKNOWN',
            resolution: data.resolution,
          },
        },
      });
    }

    await this.tellBothSides(dispute.orderId, dispute.status, updatedDispute.status);
    return updatedDispute;
  }

  async investigateDispute(id: string, investigatorId: string) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
    });

    if (!dispute) {
      throw new Error(`Dispute ${id} not found`);
    }

    const updatedDispute = await this.prisma.dispute.update({
      where: { id },
      data: {
        status: DisputeStatus.UNDER_INVESTIGATION,
        resolvedById: investigatorId,
      },
      include: {
        order: true,
        raisedBy: { select: { id: true, name: true, email: true } },
      },
    });

    // E31: Audit log for dispute investigation
    await this.prisma.auditLog.create({
      data: {
        actorId: investigatorId,
        action: 'DISPUTE_INVESTIGATION_STARTED',
        resource: 'DISPUTE',
        resourceId: id,
        metadata: {
          previousStatus: dispute.status,
          newStatus: DisputeStatus.UNDER_INVESTIGATION,
          investigatedBy: investigatorId,
        },
      },
    });

    await this.tellBothSides(dispute.orderId, dispute.status, updatedDispute.status);
    return updatedDispute;
  }

  async resolveDispute(id: string, resolverId: string, resolution: string) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
    });

    if (!dispute) {
      throw new Error(`Dispute ${id} not found`);
    }

    const updatedDispute = await this.prisma.dispute.update({
      where: { id },
      data: {
        status: DisputeStatus.RESOLVED,
        resolution,
        resolvedById: resolverId,
        resolvedAt: new Date(),
      },
      include: {
        order: true,
        raisedBy: { select: { id: true, name: true, email: true } },
      },
    });

    // E31: Audit log for dispute resolution
    await this.prisma.auditLog.create({
      data: {
        actorId: resolverId,
        action: 'DISPUTE_RESOLVED',
        resource: 'DISPUTE',
        resourceId: id,
        metadata: {
          previousStatus: dispute.status,
          newStatus: DisputeStatus.RESOLVED,
          resolvedBy: resolverId,
          resolution,
        },
      },
    });

    await this.tellBothSides(dispute.orderId, dispute.status, updatedDispute.status);
    return updatedDispute;
  }

  async closeDispute(id: string, closerId: string, resolution: string) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
    });

    if (!dispute) {
      throw new Error(`Dispute ${id} not found`);
    }

    const updatedDispute = await this.prisma.dispute.update({
      where: { id },
      data: {
        status: DisputeStatus.CLOSED,
        resolution,
        resolvedById: closerId,
        resolvedAt: new Date(),
      },
      include: {
        order: true,
        raisedBy: { select: { id: true, name: true, email: true } },
      },
    });

    // E31: Audit log for dispute closing
    await this.prisma.auditLog.create({
      data: {
        actorId: closerId,
        action: 'DISPUTE_CLOSED',
        resource: 'DISPUTE',
        resourceId: id,
        metadata: {
          previousStatus: dispute.status,
          newStatus: DisputeStatus.CLOSED,
          closedBy: closerId,
          resolution,
        },
      },
    });

    await this.tellBothSides(dispute.orderId, dispute.status, updatedDispute.status);
    return updatedDispute;
  }

  async addDisputeAttachment(disputeId: string, attachmentData: {
    fileUrl: string;
    fileType: string;
    fileName: string;
    sizeBytes: number;
    description?: string;
  }) {
    return this.prisma.attachment.create({
      data: {
        disputeId,
        fileUrl: attachmentData.fileUrl,
        fileType: attachmentData.fileType,
        fileName: attachmentData.fileName,
        sizeBytes: attachmentData.sizeBytes,
        description: attachmentData.description,
        uploadedBy: 'system',
      },
    });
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
