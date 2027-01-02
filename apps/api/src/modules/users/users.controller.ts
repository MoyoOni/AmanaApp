import { Controller, Get, Patch, Post, Param, Body, Ip, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

import { InviteStaffDto, ResetAuthenticatorDto } from './dto/staff.dto';
import { StaffService } from './staff.service';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

class UpdateRoleDto {
  @ApiProperty({ enum: UserRole })
  @IsEnum(UserRole)
  role: UserRole;
}

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly staffService: StaffService,
  ) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'List all users (Admin/Finance only)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAll(@Query('page') page = 1, @Query('limit') limit = 20) {
    return this.usersService.findAll(+page, +limit);
  }

  // Must stay above ':id', which would otherwise match it
  @Get('staff')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List staff accounts (Admin only)' })
  listStaff() {
    return this.staffService.list();
  }

  @Post('staff')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Add a staff account and email its first sign-in link (Admin only)' })
  inviteStaff(@Body() dto: InviteStaffDto, @CurrentUser() actor: AuthUser, @Ip() ip: string) {
    return this.staffService.invite(dto, actor, ip);
  }

  @Post('staff/:id/invitation')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Email the sign-in link again (Admin only)' })
  inviteStaffAgain(@Param('id') id: string) {
    return this.staffService.inviteAgain(id);
  }

  @Post('staff/:id/reset-authenticator')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Let a staff member with a lost phone set up a new authenticator (Admin only)' })
  resetAuthenticator(
    @Param('id') id: string,
    @Body() { reason }: ResetAuthenticatorDto,
    @CurrentUser() actor: AuthUser,
    @Ip() ip: string,
  ) {
    return this.staffService.resetAuthenticator(id, reason, actor, ip);
  }

  @Patch('staff/:id/activate')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Switch a staff account on again (Admin only)' })
  activateStaff(@Param('id') id: string, @CurrentUser() actor: AuthUser, @Ip() ip: string) {
    return this.staffService.activate(id, actor, ip);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get user by ID (Admin only)' })
  findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Patch(':id/role')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update user role (Admin only)' })
  updateRole(
    @Param('id') targetId: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() actor: AuthUser,
    @Ip() ip: string,
  ) {
    return this.usersService.updateRole(actor.id, targetId, dto.role, actor, ip);
  }

  @Patch(':id/deactivate')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Deactivate a user account (Admin only)' })
  deactivate(@Param('id') targetId: string, @CurrentUser() actor: AuthUser, @Ip() ip: string) {
    return this.usersService.deactivate(targetId, actor, ip);
  }
}
