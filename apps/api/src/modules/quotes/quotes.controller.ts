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
import { CreateQuoteDto, UpdateQuoteDto } from './dto/quote.dto';
import { QuotesService } from './quotes.service';
import { QuoteStatus, UserRole } from '@prisma/client';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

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

    return this.quotesService.createForVendor(user.id, dto);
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

  @Get('invitations')
  findInvitations(@CurrentUser() user: AuthUser) {
    return this.quotesService.findInvitations(user.id);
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

    return this.quotesService.update(id, user.id, dto);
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