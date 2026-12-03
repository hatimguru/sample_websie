import { Controller, Get } from '@nestjs/common';
import { sql } from 'kysely';
import { Public } from './auth/auth.types';
import { SystemDb } from './db/database';

@Controller('health')
export class HealthController {
  constructor(private readonly system: SystemDb) {}

  @Public()
  @Get()
  async check() {
    await sql`select 1`.execute(this.system.db);
    return { status: 'ok' };
  }
}
