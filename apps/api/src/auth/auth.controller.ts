import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import {
  forgotPasswordSchema,
  loginSchema,
  MeDto,
  setPasswordWithTokenSchema,
  signupSchema,
  verifyMobileSchema,
} from '@masar/shared';
import type { RequestMeta } from '../audit/audit.service';
import { RateLimiter } from '../common/rate-limiter';
import { ZodPipe } from '../common/zod.pipe';
import { CONFIG, Config } from '../config';
import { AuthService, toMe } from './auth.service';
import { AuthContext, CurrentAuth, Meta, Public, SESSION_COOKIE } from './auth.types';
import { SESSION_TTL_MS } from './session.service';

@Controller('v1/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly limiter: RateLimiter,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private limit(req: Request, route: string) {
    this.limiter.hit(`${route}:${req.ip}`, this.config.AUTH_RATE_LIMIT);
  }

  private setCookie(res: Response, token: string) {
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.COOKIE_SECURE,
      maxAge: SESSION_TTL_MS,
      path: '/',
    });
  }

  @Public()
  @Post('signup')
  async signup(
    @Body(new ZodPipe(signupSchema)) body: z.output<typeof signupSchema>,
    @Meta() meta: RequestMeta,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDto> {
    this.limit(req, 'signup');
    const { me, token } = await this.auth.signup(body, meta);
    this.setCookie(res, token);
    return me;
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(loginSchema)) body: z.output<typeof loginSchema>,
    @Meta() meta: RequestMeta,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDto & { token?: string }> {
    this.limit(req, 'login');
    // A second, slower limit per account defeats guessing spread over many addresses.
    this.limiter.hit(`login-id:${body.identifier.toLowerCase()}`, 10, 15 * 60_000);
    const { me, token } = await this.auth.login(body, meta);
    if (body.transport === 'token') return { ...me, token };
    this.setCookie(res, token);
    return me;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@CurrentAuth() auth: AuthContext, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(auth);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }

  @Get('me')
  me(@CurrentAuth() auth: AuthContext): MeDto {
    return toMe(auth.user, auth.tenant);
  }

  @Post('verify-mobile')
  @HttpCode(200)
  verifyMobile(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodPipe(verifyMobileSchema)) body: z.output<typeof verifyMobileSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<MeDto> {
    return this.auth.verifyMobile(auth, body.code, meta);
  }

  @Post('resend-code')
  @HttpCode(204)
  async resendCode(@CurrentAuth() auth: AuthContext): Promise<void> {
    this.limiter.hit(`resend:${auth.user.id}`, 3, 10 * 60_000);
    await this.auth.resendMobileCode(auth);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(204)
  async forgotPassword(
    @Body(new ZodPipe(forgotPasswordSchema)) body: z.output<typeof forgotPasswordSchema>,
    @Req() req: Request,
  ): Promise<void> {
    this.limit(req, 'forgot');
    await this.auth.forgotPassword(body.identifier);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(
    @Body(new ZodPipe(setPasswordWithTokenSchema)) body: z.output<typeof setPasswordWithTokenSchema>,
    @Meta() meta: RequestMeta,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDto> {
    this.limit(req, 'reset');
    const { me, token } = await this.auth.setPasswordWithToken('reset_password', body, meta);
    this.setCookie(res, token);
    return me;
  }

  @Public()
  @Post('accept-invite')
  @HttpCode(200)
  async acceptInvite(
    @Body(new ZodPipe(setPasswordWithTokenSchema)) body: z.output<typeof setPasswordWithTokenSchema>,
    @Meta() meta: RequestMeta,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDto> {
    this.limit(req, 'invite');
    const { me, token } = await this.auth.setPasswordWithToken('invite', body, meta);
    this.setCookie(res, token);
    return me;
  }
}
