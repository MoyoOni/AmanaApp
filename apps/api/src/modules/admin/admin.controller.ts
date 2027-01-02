import { Body, Controller, Get, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { UserRole } from '@amana/core';
import { OrderStatus, QuoteStatus, RequestStatus, VendorStatus } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { AdminService } from './admin.service';

@Controller('admin')
@Roles(UserRole.ADMIN, UserRole.FINANCE)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard/stats')
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('dashboard/recent-requests')
  getRecentRequests(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 5;
    return this.adminService.getRecentRequests(limitNum);
  }

  @Get('requests')
  getAllRequests(
    @Query('status') status?: string,
    @Query('category') category?: string,
  ) {
    return this.adminService.getAllRequests({ status, category });
  }

  @Patch('requests/:id/status')
  updateRequestStatus(
    @Param('id') id: string,
    @Body('status', new ParseEnumPipe(RequestStatus)) status: RequestStatus,
  ) {
    return this.adminService.updateRequestStatus(id, status);
  }

  @Get('quotes')
  getAllQuotes(
    @Query('status') status?: string,
    @Query('vendor') vendor?: string,
  ) {
    return this.adminService.getAllQuotes({ status, vendor });
  }

  @Patch('quotes/:id/status')
  updateQuoteStatus(
    @Param('id') id: string,
    @Body('status', new ParseEnumPipe(QuoteStatus)) status: QuoteStatus,
  ) {
    return this.adminService.updateQuoteStatus(id, status);
  }

  @Get('vendors')
  getAllVendors(
    @Query('status') status?: string,
    @Query('tier') tier?: string,
    @Query('category') category?: string,
  ) {
    return this.adminService.getAllVendors({ status, tier, category });
  }

  @Patch('vendors/:id/status')
  updateVendorStatus(
    @Param('id') id: string,
    @Body('status', new ParseEnumPipe(VendorStatus)) status: VendorStatus,
    @CurrentUser() user: AuthUser,
  ) {
    return this.adminService.updateVendorStatus(id, status, user.id);
  }

  // Admin only: the linked user can change the bank details used for payouts
  @Patch('vendors/:id/user')
  @Roles(UserRole.ADMIN)
  linkVendorUser(
    @Param('id') id: string,
    @Body('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.adminService.linkVendorUser(id, userId, user.id);
  }

  @Get('orders')
  getAllOrders(@Query('status') status?: string) {
    return this.adminService.getAllOrders({ status });
  }

  @Patch('orders/:id/status')
  updateOrderStatus(
    @Param('id') id: string,
    @Body('status', new ParseEnumPipe(OrderStatus)) status: OrderStatus,
    @CurrentUser() user: AuthUser,
  ) {
    return this.adminService.updateOrderStatus(id, status, user.id);
  }

  @Get('reports/overview')
  getReportsOverview() {
    return this.adminService.getReportsOverview();
  }
}