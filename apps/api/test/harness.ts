import 'reflect-metadata';
import type { AddressInfo } from 'node:net';
import { Client } from 'pg';
import { LogNotifier } from '../src/common/notifier';
import { loadConfig } from '../src/config';
import { migrate } from '../src/db/migrate';
import { createApp } from '../src/main';

export const ADMIN_URL = process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://masar:masar@localhost:5432/masar_test';
export const APP_URL = process.env.TEST_DATABASE_URL ?? 'postgres://masar_app:masar_app@localhost:5432/masar_test';
export const WEB_ORIGIN = 'http://localhost:3000';

export interface Reply<T = any> {
  status: number;
  body: T;
}

/** A browser-like client: keeps the session cookie between calls. */
export class Session {
  cookie: string | null = null;
  constructor(private readonly baseUrl: string) {}

  async request<T = any>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply<T>> {
    const res = await fetch(this.baseUrl + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const pair = setCookie.split(';')[0]!;
      this.cookie = pair.endsWith('=') ? null : pair;
    }
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }
  get = <T = any>(path: string) => this.request<T>('GET', path);
  post = <T = any>(path: string, body: unknown = {}) => this.request<T>('POST', path, body);
  patch = <T = any>(path: string, body: unknown) => this.request<T>('PATCH', path, body);
}

export async function startApp() {
  await migrate(ADMIN_URL, () => undefined);
  const admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  // audit_log refuses TRUNCATE by design; tests reset it with the trigger disabled.
  await admin.query('alter table audit_log disable trigger audit_log_no_truncate');
  await admin.query('truncate audit_log, one_time_codes, sessions, users, tenants cascade');
  await admin.query('alter table audit_log enable trigger audit_log_no_truncate');

  const config = loadConfig({
    DATABASE_URL: APP_URL,
    DATABASE_ADMIN_URL: ADMIN_URL,
    WEB_ORIGINS: WEB_ORIGIN,
    AUTH_RATE_LIMIT: '1000',
  });
  const app = await createApp(config, { logger: false });
  await app.listen(0);
  const baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  const outbox = app.get(LogNotifier).outbox;

  return {
    baseUrl,
    admin,
    outbox,
    session: () => new Session(baseUrl),
    lastMessageTo: (to: string) => [...outbox].reverse().find((m) => m.to === to),
    stop: async () => {
      await admin.end();
      await app.close();
    },
  };
}

let counter = 0;
export function company(overrides: Record<string, unknown> = {}) {
  const n = ++counter;
  return {
    companyName: `Test Courier ${n}`,
    mode: 'delivery_company',
    country: 'SA',
    ownerName: `Owner ${n}`,
    email: `owner${n}@example.com`,
    mobile: `05${String(10000000 + n)}`,
    password: 'correct horse battery',
    locale: 'en',
    ...overrides,
  };
}

export const tokenFrom = (text: string) => text.match(/token=([\w-]+)/)![1]!;
export const codeFrom = (text: string) => text.match(/\b(\d{6})\b/)![1]!;
