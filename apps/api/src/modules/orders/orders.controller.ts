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
  ForbiddenException,
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, OrderStatus } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('from-quote/:quoteId')
  @Roles(UserRole.BUYER)
  async createFromQuote(
    @CurrentUser() user: AuthUser,
    @Param('quoteId') quoteId: string,
  ) {
    try {
      return await this.ordersService.createFromQuote(quoteId, user.id);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new BadRequestException(message);
    }
  }

  @Get()
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async findAllOrders(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: OrderStatus,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 10,
  ) {
    const filters: {
      buyerId?: string;
      vendorUserId?: string;
      status?: OrderStatus;
      startDate?: Date;
      endDate?: Date;
    } = {};

    if (user.role === UserRole.BUYER) {
      filters.buyerId = user.id;
    } else if (user.role === UserRole.VENDOR) {
      filters.vendorUserId = user.id;
    }

    if (status) filters.status = status;
    if (startDate) filters.startDate = new Date(startDate);
    if (endDate) filters.endDate = new Date(endDate);

    const orders = await this.ordersService.findAll(filters);

    return {
      data: orders,
      pagination: {
        page: parseInt(String(page), 10),
        limit: parseInt(String(limit), 10),
        total: orders.length,
        totalPages: Math.ceil(orders.length / parseInt(String(limit), 10)),
      },
    };
  }

  @Get(':id')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async findOneOrder(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    try {
      const order = await this.ordersService.findOne(id, user.id, user.role);
      return order;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      if (message.includes('not found')) {
        throw new NotFoundException(message);
      } else if (message.includes('Access denied')) {
        throw new ForbiddenException(message);
      } else {
        throw new BadRequestException(message);
      }
    }
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.VENDOR)
  async updateOrderStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body('status') newStatus: OrderStatus,
  ) {
    if (!newStatus) {
      throw new BadRequestException('Status is required');
    }

    if (user.role === UserRole.VENDOR) {
      await this.ordersService.assertVendorOwnsOrder(id, user.id);
      // Delivery makes an order eligible for payout, so Amana confirms it rather than the vendor
      if (newStatus !== OrderStatus.IN_FULFILMENT) {
        throw new ForbiddenException('Vendors can only move an order to IN_FULFILMENT');
      }
    }

    try {
      return await this.ordersService.updateStatus(id, newStatus, user.id, user.role === UserRole.VENDOR);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      if (message.includes('not found')) {
        throw new NotFoundException(message);
      } else if (message.includes('Invalid status transition')) {
        throw new BadRequestException(message);
      } else {
        throw new BadRequestException(message);
      }
    }
  }

  @Post(':id/fulfillment-track')
  @Roles(UserRole.VENDOR)
  async trackFulfillmentProgress(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() progressData: {
      stage: string;
      status: string;
      notes?: string;
      completedAt?: Date;
    },
  ) {
    await this.ordersService.assertVendorOwnsOrder(id, user.id);

    try {
      return await this.ordersService.trackFulfillment(id, {
        ...progressData,
        completedAt: progressData.completedAt || new Date(),
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      if (message.includes('not found')) {
        throw new NotFoundException(message);
      } else {
        throw new BadRequestException(message);
      }
    }
  }

  @Get(':id/tracking')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async getOrderTracking(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    try {
      const order = await this.ordersService.findOne(id, user.id, user.role);
      const events = await this.ordersService['prisma'].orderEvent.findMany({
        where: { orderId: id },
        orderBy: { createdAt: 'desc' },
      });
      
      return {
        order,
        trackingHistory: events,
      };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      if (message.includes('not found')) {
        throw new NotFoundException(message);
      } else if (message.includes('Access denied')) {
        throw new ForbiddenException(message);
      } else {
        throw new BadRequestException(message);
      }
    }
  }
}