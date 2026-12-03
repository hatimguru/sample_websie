import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import type { z } from 'zod';
import { inviteUserSchema, updateUserSchema, UserDto } from '@masar/shared';
import type { RequestMeta } from '../audit/audit.service';
import { AuthContext, CurrentAuth, Meta, RequirePermission } from '../auth/auth.types';
import { ZodPipe } from '../common/zod.pipe';
import { UsersService } from './users.service';

@Controller('v1/users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermission('users.view')
  list(@CurrentAuth() auth: AuthContext): Promise<UserDto[]> {
    return this.users.list(auth);
  }

  @Post()
  @RequirePermission('users.manage')
  invite(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodPipe(inviteUserSchema)) body: z.output<typeof inviteUserSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<UserDto> {
    return this.users.invite(auth, body, meta);
  }

  @Patch(':id')
  @RequirePermission('users.manage')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodPipe(updateUserSchema)) body: z.output<typeof updateUserSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<UserDto> {
    return this.users.update(auth, id, body, meta);
  }

  @Post(':id/resend-invite')
  @HttpCode(204)
  @RequirePermission('users.manage')
  resendInvite(@CurrentAuth() auth: AuthContext, @Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    return this.users.resendInvite(auth, id);
  }
}
