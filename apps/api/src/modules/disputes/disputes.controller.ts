import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { DisputesService } from './disputes.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, DisputeStatus, DisputeType, DisputeSeverity } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@Controller('disputes')
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Post()
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async createDispute(
    @CurrentUser() user: AuthUser,
    @Body() createDisputeDto: {
      orderId: string;
      type: DisputeType;
      severity: DisputeSeverity;
      description: string;
      evidenceUrls?: string[];
    },
  ) {
    const order = await this.disputesService['prisma'].order.findUnique({
      where: { id: createDisputeDto.orderId },
    });

    if (!order) {
      throw new BadRequestException('Order not found');
    }

    if (user.role !== UserRole.ADMIN && user.role !== UserRole.FINANCE) {
      if (user.role === UserRole.BUYER && order.buyerId !== user.id) {
        throw new BadRequestException('Unauthorized to create dispute for this order');
      }
      if (user.role === UserRole.VENDOR) {
        const quote = await this.disputesService['prisma'].quote.findUnique({
          where: { id: order.quoteId },
        });
        if (!quote || quote.vendorId !== user.id) {
          throw new BadRequestException('Unauthorized to create dispute for this order');
        }
      }
    }

    return this.disputesService.createDispute({
      ...createDisputeDto,
      raisedById: user.id,
    });
  }

  @Get()
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async findAllDisputes(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: DisputeStatus,
    @Query('type') type?: DisputeType,
    @Query('severity') severity?: DisputeSeverity,
    @Query('orderId') orderId?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 10,
  ) {
    const params: Parameters<DisputesService['findAllDisputes']>[0] = {
      status,
      type,
      severity,
      orderId,
      page: Number(page),
      limit: Number(limit),
    };

    if (user.role !== UserRole.ADMIN && user.role !== UserRole.FINANCE) {
      if (user.role === UserRole.BUYER) {
        const userOrders = await this.disputesService['prisma'].order.findMany({
          where: { buyerId: user.id },
          select: { id: true },
        });
        params.orderId = userOrders.map(o => o.id).join(',');
      } else if (user.role === UserRole.VENDOR) {
        const userOrders = await this.disputesService['prisma'].order.findMany({
          where: { quote: { vendorId: user.id } },
          select: { id: true },
        });
        params.orderId = userOrders.map(o => o.id).join(',');
      }
    }

    return this.disputesService.findAllDisputes(params);
  }

  @Get(':id')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async findOneDispute(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    const dispute = await this.disputesService.findDisputeById(id);

    if (!dispute) {
      throw new NotFoundException('Dispute not found');
    }

    if (user.role !== UserRole.ADMIN && user.role !== UserRole.FINANCE) {
      const isRaiser = dispute.raisedById === user.id;
      const isBuyerOfOrder = user.role === UserRole.BUYER && dispute.order.buyerId === user.id;
      if (!isRaiser && !isBuyerOfOrder) {
        throw new NotFoundException('Dispute not found');
      }
    }

    return dispute;
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async updateDispute(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() updateDisputeDto: {
      status?: DisputeStatus;
      resolution?: string;
      resolvedById?: string;
      evidenceUrls?: string[];
    },
  ) {
    return this.disputesService.updateDispute(id, {
      ...updateDisputeDto,
      resolvedById: updateDisputeDto.resolvedById || user.id,
    });
  }

  @Post(':id/investigate')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async investigateDispute(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.disputesService.investigateDispute(id, user.id);
  }

  @Post(':id/resolve')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async resolveDispute(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body('resolution') resolution: string,
  ) {
    if (!resolution) {
      throw new BadRequestException('Resolution description is required');
    }
    return this.disputesService.resolveDispute(id, user.id, resolution);
  }

  @Post(':id/close')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async closeDispute(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body('resolution') resolution: string,
  ) {
    if (!resolution) {
      throw new BadRequestException('Resolution description is required');
    }
    return this.disputesService.closeDispute(id, user.id, resolution);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getDisputeStats() {
    return this.disputesService.getDisputeStats();
  }

  @Get('analytics')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getDisputeAnalytics() {
    return this.disputesService.getDisputeAnalytics();
  }
}
