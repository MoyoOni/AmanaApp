import { Controller, Get, Query } from '@nestjs/common';
import { ReportingService } from './reporting.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('reports')
export class ReportingController {
  constructor(private readonly reportingService: ReportingService) {}

  @Get('dashboard')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getDashboardStats() {
    return this.reportingService.getDashboardStats();
  }

  @Get('requests')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRequestsReport(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.reportingService.getRequestsReport(
      fromDate ? new Date(fromDate) : undefined,
      toDate ? new Date(toDate) : undefined,
    );
  }

  @Get('orders')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getOrdersReport(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.reportingService.getOrdersReport(
      fromDate ? new Date(fromDate) : undefined,
      toDate ? new Date(toDate) : undefined,
    );
  }

  @Get('revenue')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRevenueReport(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.reportingService.getRevenueReport(
      fromDate ? new Date(fromDate) : undefined,
      toDate ? new Date(toDate) : undefined,
    );
  }

  @Get('vendor-performance')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getVendorPerformanceReport(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.reportingService.getVendorPerformanceReport(
      fromDate ? new Date(fromDate) : undefined,
      toDate ? new Date(toDate) : undefined,
    );
  }

  @Get('disputes')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getDisputeReport(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.reportingService.getDisputeReport(
      fromDate ? new Date(fromDate) : undefined,
      toDate ? new Date(toDate) : undefined,
    );
  }

  @Get('top-categories')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getTopCategoriesReport(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.reportingService.getTopCategoriesReport(
      fromDate ? new Date(fromDate) : undefined,
      toDate ? new Date(toDate) : undefined,
    );
  }
}
