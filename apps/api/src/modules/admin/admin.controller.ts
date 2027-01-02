import { Body, Controller, Get, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { UserRole } from '@amana/core';
import { OrderStatus, QuoteStatus, RequestStatus, VendorStatus } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { AdminService } from './admin.service';
import { ApproveDeliveryDto } from './dto/approve-delivery.dto';
import { ListOrdersDto, ListQuotesDto, ListRequestsDto, ListVendorsDto } from './dto/list-query.dto';

// Finance can look at all of this, and changes nothing here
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
  getAllRequests(@Query() query: ListRequestsDto) {
    return this.adminService.getAllRequests(query);
  }

  @Patch('requests/:id/status')
  @Roles(UserRole.ADMIN)
  updateRequestStatus(
    @Param('id') id: string,
    @Body('status', new ParseEnumPipe(RequestStatus)) status: RequestStatus,
    @CurrentUser() user: AuthUser,
  ) {
    return this.adminService.updateRequestStatus(id, status, user.id);
  }

  @Get('quotes')
  getAllQuotes(@Query() query: ListQuotesDto) {
    return this.adminService.getAllQuotes(query);
  }

  @Patch('quotes/:id/status')
  @Roles(UserRole.ADMIN)
  updateQuoteStatus(
    @Param('id') id: string,
    @Body('status', new ParseEnumPipe(QuoteStatus)) status: QuoteStatus,
    @CurrentUser() user: AuthUser,
  ) {
    return this.adminService.updateQuoteStatus(id, status, user.id);
  }

  @Get('vendors')
  getAllVendors(@Query() query: ListVendorsDto) {
    return this.adminService.getAllVendors(query);
  }

  @Patch('vendors/:id/status')
  @Roles(UserRole.ADMIN)
  updateVendorStatus(
    @Param('id') id: string,
    @Body('status', new ParseEnumPipe(VendorStatus)) status: VendorStatus,
    @CurrentUser() user: AuthUser,
  ) {
    return this.adminService.updateVendorStatus(id, status, user.id);
  }

  // The linked user can change the bank details used for payouts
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
  getAllOrders(@Query() query: ListOrdersDto) {
    return this.adminService.getAllOrders(query);
  }

  @Patch('orders/:id/status')
  @Roles(UserRole.ADMIN)
  updateOrderStatus(
    @Param('id') id: string,
    @Body('status', new ParseEnumPipe(OrderStatus)) status: OrderStatus,
    @CurrentUser() user: AuthUser,
  ) {
    return this.adminService.updateOrderStatus(id, status, user.id);
  }

  @Post('orders/:id/delivery-approval')
  @Roles(UserRole.ADMIN)
  approveDelivery(@Param('id') id: string, @Body() { fileIds }: ApproveDeliveryDto, @CurrentUser() user: AuthUser) {
    return this.adminService.approveDelivery(id, fileIds, user.id);
  }

  @Get('reports/overview')
  getReportsOverview() {
    return this.adminService.getReportsOverview();
  }
}