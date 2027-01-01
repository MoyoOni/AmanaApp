import { 
  Controller, 
  Get, 
  Post, 
  Put, 
  Body, 
  Param, 
  Query, 
  UseGuards,
  BadRequestException 
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { QuotesService } from './quotes.service';
import { QuoteStatus, UserRole } from '@prisma/client';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

interface CreateQuoteDto {
  requestId: string;
  totalAmount: number;
  validUntil: string; // ISO date string
  deliveryWindowStart?: string; // ISO date string
  deliveryWindowEnd?: string; // ISO date string
  paymentTerms?: string;
  lineItems: {
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    notes?: string;
  }[];
  buyerNotes?: string;
}

interface UpdateQuoteDto {
  totalAmount?: number;
  validUntil?: string; // ISO date string
  deliveryWindowStart?: string; // ISO date string
  deliveryWindowEnd?: string; // ISO date string
  paymentTerms?: string;
  lineItems?: {
    id?: string;
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    notes?: string;
  }[];
  buyerNotes?: string;
}

@Controller('quotes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.VENDOR)
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateQuoteDto
  ) {
    // Verify vendor role
    if (user.role !== UserRole.VENDOR) {
      throw new BadRequestException('Only vendors can create quotes');
    }

    // Validate dates
    const validUntil = new Date(dto.validUntil);
    if (isNaN(validUntil.getTime())) {
      throw new BadRequestException('Valid until date is invalid');
    }

    const deliveryWindowStart = dto.deliveryWindowStart ? new Date(dto.deliveryWindowStart) : undefined;
    const deliveryWindowEnd = dto.deliveryWindowEnd ? new Date(dto.deliveryWindowEnd) : undefined;

    if (deliveryWindowStart && isNaN(deliveryWindowStart.getTime())) {
      throw new BadRequestException('Delivery window start date is invalid');
    }

    if (deliveryWindowEnd && isNaN(deliveryWindowEnd.getTime())) {
      throw new BadRequestException('Delivery window end date is invalid');
    }

    // Validate line items
    if (!dto.lineItems || dto.lineItems.length === 0) {
      throw new BadRequestException('At least one line item is required');
    }

    for (const item of dto.lineItems) {
      if (item.quantity <= 0) {
        throw new BadRequestException('Quantity must be greater than 0');
      }
      if (item.unitPrice < 0) {
        throw new BadRequestException('Unit price cannot be negative');
      }
    }

    return this.quotesService.createForVendor(user.id, {
      ...dto,
      validUntil,
      deliveryWindowStart,
      deliveryWindowEnd,
    });
  }

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: QuoteStatus
  ) {
    // Verify vendor role
    if (user.role !== UserRole.VENDOR) {
      throw new BadRequestException('Only vendors can view their quotes');
    }

    return this.quotesService.findByVendor(user.id, status);
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string
  ) {
    // Verify vendor role
    if (user.role !== UserRole.VENDOR) {
      throw new BadRequestException('Only vendors can view their quotes');
    }

    return this.quotesService.findByIdAndVendor(id, user.id);
  }

  @Put(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateQuoteDto
  ) {
    // Verify vendor role
    if (user.role !== UserRole.VENDOR) {
      throw new BadRequestException('Only vendors can update their quotes');
    }

    // Validate dates if provided
    const updateData: Parameters<QuotesService['update']>[2] = {
      totalAmount: dto.totalAmount,
      paymentTerms: dto.paymentTerms,
      lineItems: dto.lineItems,
      buyerNotes: dto.buyerNotes,
    };
    
    if (dto.validUntil) {
      const validUntil = new Date(dto.validUntil);
      if (isNaN(validUntil.getTime())) {
        throw new BadRequestException('Valid until date is invalid');
      }
      updateData.validUntil = validUntil;
    }

    if (dto.deliveryWindowStart) {
      const deliveryWindowStart = new Date(dto.deliveryWindowStart);
      if (isNaN(deliveryWindowStart.getTime())) {
        throw new BadRequestException('Delivery window start date is invalid');
      }
      updateData.deliveryWindowStart = deliveryWindowStart;
    }

    if (dto.deliveryWindowEnd) {
      const deliveryWindowEnd = new Date(dto.deliveryWindowEnd);
      if (isNaN(deliveryWindowEnd.getTime())) {
        throw new BadRequestException('Delivery window end date is invalid');
      }
      updateData.deliveryWindowEnd = deliveryWindowEnd;
    }

    return this.quotesService.update(id, user.id, updateData);
  }

  @Post(':id/send')
  async send(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string
  ) {
    // Verify vendor role
    if (user.role !== UserRole.VENDOR) {
      throw new BadRequestException('Only vendors can send quotes');
    }

    return this.quotesService.send(id, user.id);
  }

  @Post(':id/cancel')
  async cancel(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string
  ) {
    // Verify vendor role
    if (user.role !== UserRole.VENDOR) {
      throw new BadRequestException('Only vendors can cancel quotes');
    }

    return this.quotesService.cancel(id, user.id);
  }
}