import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ShipmentStatus, UserRole } from '@prisma/client';
import { LogisticsService } from './logistics.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@Controller('logistics')
export class LogisticsController {
  constructor(private readonly logisticsService: LogisticsService) {}

  @Post('shipments')
  @Roles(UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async createShipment(
    @Body() createShipmentDto: {
      orderId: string;
      vendorId: string;
      pickupAddress?: string;
      deliveryAddress: string;
      carrierName?: string;
      carrierPhone?: string;
      trackingRef?: string;
      eta?: Date;
    },
    @CurrentUser() user: AuthUser,
  ) {
    if (user.role === UserRole.VENDOR) {
      const { orderId, vendorId } = createShipmentDto;
      if (!(await this.logisticsService.isOrderOfVendor(orderId, vendorId, user.id))) {
        throw new ForbiddenException('You can only create shipments for your own orders');
      }
    }

    return this.logisticsService.createShipment(createShipmentDto);
  }

  @Get('shipments')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async findAllShipments(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: ShipmentStatus,
    @Query('orderId') orderId?: string,
    @Query('vendorId') vendorId?: string,
    @Query('trackingRef') trackingRef?: string,
  ) {
    // Apply additional filtering based on user role
    const filters: {
      status?: ShipmentStatus;
      orderId?: string;
      vendorId?: string;
      vendorUserId?: string;
      buyerId?: string;
      trackingRef?: string;
    } = {};

    if (status) filters.status = status;
    if (orderId) filters.orderId = orderId;
    if (vendorId) filters.vendorId = vendorId;
    if (trackingRef) filters.trackingRef = trackingRef;
    
    // Buyers and vendors only have access to their own shipments
    if (user.role === UserRole.VENDOR) {
      filters.vendorUserId = user.id;
    } else if (user.role === UserRole.BUYER) {
      filters.buyerId = user.id;
    }
    
    return this.logisticsService.findAllShipments(filters);
  }

  @Get('shipments/:id')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async findOneShipment(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const shipment = await this.logisticsService.findShipmentById(id, user.role === UserRole.VENDOR);
    
    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }
    
    // Check permissions based on user role
    if (
      user.role === UserRole.VENDOR && shipment.vendor.userId !== user.id ||
      user.role === UserRole.BUYER && shipment.order.buyerId !== user.id
    ) {
      throw new NotFoundException('Shipment not found');
    }
    
    return shipment;
  }

  @Patch('shipments/:id')
  @Roles(UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async updateShipment(
    @Param('id') id: string,
    @Body() updateShipmentDto: {
      status?: ShipmentStatus;
      carrierName?: string;
      carrierPhone?: string;
      trackingRef?: string;
      eta?: Date;
      deliveryAddress?: string;
      verifiedAt?: Date;
      verifiedBy?: string;
    },
    @CurrentUser() user: AuthUser,
  ) {
    // Verify permissions
    if (user.role === UserRole.VENDOR) {
      const shipment = await this.logisticsService.findShipmentById(id, user.role === UserRole.VENDOR);
      if (!shipment || shipment.vendor.userId !== user.id) {
        throw new NotFoundException('Shipment not found or unauthorized');
      }
      if (updateShipmentDto.verifiedAt !== undefined || updateShipmentDto.verifiedBy !== undefined) {
        throw new ForbiddenException('Delivery must be verified by Amana');
      }
    }
    
    return this.logisticsService.updateShipment(id, updateShipmentDto);
  }

  @Patch('shipments/:id/status')
  @Roles(UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async updateShipmentStatus(
    @Param('id') id: string,
    @Body('status') status: ShipmentStatus,
    @CurrentUser() user: AuthUser,
  ) {
    // Verify permissions
    if (user.role === UserRole.VENDOR) {
      const shipment = await this.logisticsService.findShipmentById(id, user.role === UserRole.VENDOR);
      if (!shipment || shipment.vendor.userId !== user.id) {
        throw new NotFoundException('Shipment not found or unauthorized');
      }
    }
    
    return this.logisticsService.updateShipmentStatus(id, status);
  }

  @Delete('shipments/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async removeShipment(@Param('id') id: string) {
    return this.logisticsService.deleteShipment(id);
  }

  @Get('shipments/:id/tracking')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  async getShipmentTracking(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const shipment = await this.logisticsService.findShipmentById(id, user.role === UserRole.VENDOR);
    
    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }
    
    // Check permissions based on user role
    if (
      user.role === UserRole.VENDOR && shipment.vendor.userId !== user.id ||
      user.role === UserRole.BUYER && shipment.order.buyerId !== user.id
    ) {
      throw new NotFoundException('Shipment not found');
    }
    
    return this.logisticsService.getShipmentTrackingHistory(id);
  }
}