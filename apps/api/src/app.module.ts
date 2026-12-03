import { DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AuditController } from './audit/audit.controller';
import { AuditService } from './audit/audit.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { CodeService } from './auth/code.service';
import { PermissionGuard, SessionGuard } from './auth/guards';
import { SessionService } from './auth/session.service';
import { ErrorFilter } from './common/errors';
import { LogNotifier, Notifier } from './common/notifier';
import { RateLimiter } from './common/rate-limiter';
import { CONFIG, Config } from './config';
import { SystemDb, TenantDb } from './db/database';
import { HealthController } from './health.controller';
import { TenantController } from './tenants/tenant.controller';
import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

@Module({})
export class AppModule {
  static forRoot(config: Config): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, AuthController, TenantController, UsersController, AuditController],
      providers: [
        { provide: CONFIG, useValue: config },
        SystemDb,
        TenantDb,
        RateLimiter,
        LogNotifier,
        { provide: Notifier, useExisting: LogNotifier },
        AuditService,
        SessionService,
        CodeService,
        AuthService,
        UsersService,
        // Order matters: the session is resolved before permissions are checked.
        { provide: APP_GUARD, useClass: SessionGuard },
        { provide: APP_GUARD, useClass: PermissionGuard },
        { provide: APP_FILTER, useClass: ErrorFilter },
      ],
    };
  }
}
