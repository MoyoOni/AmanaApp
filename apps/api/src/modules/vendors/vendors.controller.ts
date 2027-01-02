import { Controller, Get, Post, Patch, Put, Param, Body, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { ProcurementCategory } from '@prisma/client';
import { IsString, IsOptional, IsArray, ArrayNotEmpty, IsIn } from 'class-validator';
import { Transform } from 'class-transformer';

import { BankDetailsService } from './bank-details.service';
import { BankDetailsDto } from './dto/bank-details.dto';
import { VendorsService } from './vendors.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole, VendorStatus } from '@prisma/client';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

// Define DTOs directly in this file since they don't exist elsewhere
export class RegisterVendorDto {
  @IsString()
  legalName: string;

  @IsString()
  @IsOptional()
  cacNumber?: string;

  @IsString()
  @IsOptional()
  tin?: string;

  @IsString()
  contactName: string;

  @IsString()
  contactEmail: string;

  @IsString()
  contactPhone: string;

  @IsArray()
  @ArrayNotEmpty()
  @Transform(({ value }) => (Array.isArray(value) ? value : [value]).map((v: string) => v.trim()))
  @IsIn(Object.values(ProcurementCategory), { each: true })
  categories: string[];

  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => (Array.isArray(value) ? value : [value]).map((v: string) => v.trim()))
  regions: string[];

  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateVendorProfileDto {
  @IsString()
  @IsOptional()
  legalName?: string;

  @IsString()
  @IsOptional()
  cacNumber?: string;

  @IsString()
  @IsOptional()
  tin?: string;

  @IsString()
  @IsOptional()
  contactName?: string;

  @IsString()
  @IsOptional()
  contactEmail?: string;

  @IsString()
  @IsOptional()
  contactPhone?: string;

  @IsArray()
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : [value]).map((v: string) => v.trim()))
  @IsIn(Object.values(ProcurementCategory), { each: true })
  categories?: ProcurementCategory[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : [value]).map((v: string) => v.trim()))
  regions?: string[];

  @IsString()
  @IsOptional()
  description?: string;
}

@ApiTags('vendors')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'vendors', version: '1' })
export class VendorsController {
  constructor(
    private readonly vendorsService: VendorsService,
    private readonly bankDetailsService: BankDetailsService,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Register as a vendor' })
  async register(@Body() registerDto: RegisterVendorDto, @CurrentUser() user: AuthUser) {
    // Convert string categories to enum values
    const categories = registerDto.categories.map((cat: string) => cat as ProcurementCategory);
    
    // Staff register vendors on someone else's behalf, so the profile must not belong to them
    const isStaff = user.role === UserRole.ADMIN || user.role === UserRole.FINANCE;

    return await this.vendorsService.registerVendor({
      ...registerDto,
      categories,
    }, isStaff ? undefined : user.id);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'List vendors (Admin/Finance only)' })
  @ApiQuery({ name: 'status', required: false, enum: VendorStatus })
  @ApiQuery({ name: 'category', required: false, enum: ProcurementCategory })
  @ApiQuery({ name: 'region', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAll(
    @Query('status') status?: VendorStatus,
    @Query('category') category?: string,
    @Query('region') region?: string,
    @Query('search') search?: string,
  ) {
    // Convert category string to enum if present
    const categoryEnum = category ? category as ProcurementCategory : undefined;
    
    const filters = {
      status,
      category: categoryEnum,
      region,
      search,
    };
    
    const vendors = await this.vendorsService.findAll(filters);
    return vendors;
  }

  @Get('me/bank-details')
  @Roles(UserRole.VENDOR)
  @ApiOperation({ summary: "The vendor's own bank details" })
  getBankDetails(@CurrentUser() user: AuthUser) {
    return this.bankDetailsService.getOwn(user.id);
  }

  // Limited, because it checks a password
  @Put('me/bank-details')
  @Roles(UserRole.VENDOR)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: "Save the vendor's own bank details" })
  saveBankDetails(@Body() dto: BankDetailsDto, @CurrentUser() user: AuthUser) {
    return this.bankDetailsService.save(user.id, dto);
  }

  @Get(':id')
  @Roles(UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Get vendor by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (user.role === UserRole.VENDOR) await this.vendorsService.assertOwnedBy(id, user.id);
    return await this.vendorsService.findOne(id, user.role === UserRole.VENDOR);
  }

  @Patch(':id')
  @Roles(UserRole.VENDOR)
  @ApiOperation({ summary: 'Update vendor profile (Vendor only)' })
  async updateProfile(
    @Param('id') id: string,
    @Body() updateDto: UpdateVendorProfileDto,
    @CurrentUser() user: AuthUser,
  ) {
    await this.vendorsService.assertOwnedBy(id, user.id);

    // Convert string categories to enum values if provided
    if (updateDto.categories && updateDto.categories.length > 0) {
      const categories = updateDto.categories.map((cat: string) => cat as ProcurementCategory);
      return await this.vendorsService.updateProfile(id, {
        ...updateDto,
        categories,
      });
    }
    
    return await this.vendorsService.updateProfile(id, updateDto);
  }
}
