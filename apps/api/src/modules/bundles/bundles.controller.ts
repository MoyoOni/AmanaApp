import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { BundlesService } from './bundles.service';
import { CreateBundleDto, UpdateBundleDto, Bundle } from '@amana/core';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@amana/core';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@Controller('bundles')
export class BundlesController {
  constructor(private readonly bundlesService: BundlesService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  create(@Body() createBundleDto: CreateBundleDto, @CurrentUser() user: AuthUser) {
    return this.bundlesService.create(createBundleDto);
  }

  @Get()
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  findAll(
    @Query('category') category?: string,
    @Query('tier') tier?: string,
    @Query('isActive') isActive?: string,
  ) {
    return this.bundlesService.findAll(
      category,
      tier,
      isActive ? isActive === 'true' : true,
    );
  }

  @Get(':id')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  findOne(@Param('id') id: string) {
    return this.bundlesService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  update(@Param('id') id: string, @Body() updateBundleDto: UpdateBundleDto) {
    return this.bundlesService.update(id, updateBundleDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  remove(@Param('id') id: string) {
    return this.bundlesService.remove(id);
  }

  @Get('category/:category')
  @Roles(UserRole.BUYER, UserRole.VENDOR, UserRole.ADMIN, UserRole.FINANCE)
  getBundlesForCategory(@Param('category') category: string) {
    return this.bundlesService.getBundlesForCategory(category);
  }
}