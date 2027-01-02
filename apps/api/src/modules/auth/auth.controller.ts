import { Controller, Post, Get, Body, UseGuards, HttpCode, HttpStatus, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';

import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { InitiateMfaSetupLoginDto, VerifyMfaSetupDto, VerifyMfaLoginDto } from './dto/mfa-setup.dto';
import type { AuthUser } from './strategies/jwt.strategy';

@ApiTags('auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('signup')
  @ApiOperation({ summary: 'Register a new buyer account' })
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Login with email + password (+ optional MFA code)' })
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('login/mfa')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Complete MFA login with TOTP code and pending token' })
  completeMfaLogin(@Body() dto: VerifyMfaLoginDto, @Req() req: Request) {
    return this.authService.completeMfaLogin(dto.mfaToken, dto.code, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('login/mfa/setup')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Start required MFA setup using the setup token from login' })
  initiateMfaSetupLogin(@Body() dto: InitiateMfaSetupLoginDto) {
    return this.authService.initiateMfaSetupLogin(dto.mfaToken);
  }

  @Public()
  @Post('login/mfa/setup/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Confirm required MFA setup and complete login' })
  completeMfaSetupLogin(@Body() dto: VerifyMfaLoginDto, @Req() req: Request) {
    return this.authService.completeMfaSetupLogin(dto.mfaToken, dto.code, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange refresh token for new token pair' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Invalidate refresh token' })
  logout(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.logout(dto.refreshToken, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request a password reset email' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using token from email' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }

  // ─── MFA endpoints (authenticated) ───────────────────────────────────────

  @Get('mfa/setup')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Initiate MFA setup — returns QR code and secret' })
  initiateMfaSetup(@CurrentUser() user: AuthUser) {
    return this.authService.initiateMfaSetup(user.id);
  }

  @Post('mfa/setup/verify')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm MFA setup with first OTP code' })
  confirmMfaSetup(@CurrentUser() user: AuthUser, @Body() dto: VerifyMfaSetupDto) {
    return this.authService.confirmMfaSetup(user.id, dto.code);
  }

  @Post('mfa/disable')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disable MFA (requires valid OTP code to confirm)' })
  disableMfa(@CurrentUser() user: AuthUser, @Body() dto: VerifyMfaSetupDto) {
    return this.authService.disableMfa(user.id, dto.code);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  me(@CurrentUser() user: AuthUser) {
    return this.authService.getUserById(user.id);
  }
}
