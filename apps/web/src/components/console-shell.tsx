'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import type { Permission } from '@masar/shared';
import { api } from '@/lib/api';
import { useI18n } from './i18n';
import { LocaleSwitch } from './locale-switch';
import { useSession } from './session';
import { Notice } from './ui';

export function ConsoleShell({ children }: { children: ReactNode }) {
  const { locale, t } = useI18n();
  const { user, tenant, can } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const base = `/${locale}`;

  const items: { href: string; label: string; needs?: Permission }[] = [
    { href: base, label: t.nav.home },
    { href: `${base}/company`, label: t.nav.company, needs: 'tenant.view' },
    { href: `${base}/team`, label: t.nav.team, needs: 'users.view' },
    { href: `${base}/activity`, label: t.nav.activity, needs: 'audit.view' },
  ];

  async function signOut() {
    await api('POST', '/v1/auth/logout').catch(() => undefined);
    router.replace(`${base}/login`);
    router.refresh();
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex flex-col bg-ink text-white md:min-h-dvh">
        <div className="px-5 pb-3 pt-5">
          <div className="text-2xl font-bold">{t.brand}</div>
          <div className="mt-1 truncate text-white/70">{tenant.name}</div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
          {items
            .filter((item) => !item.needs || can(item.needs))
            .map((item) => {
              const current = item.href === base ? pathname === base : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current ? 'page' : undefined}
                  className={`whitespace-nowrap rounded-md px-3 py-2 font-medium focus-visible:outline-white ${current ? 'bg-white text-ink' : 'text-white/85 hover:bg-white/10'}`}
                >
                  {item.label}
                </Link>
              );
            })}
        </nav>
        <div className="mt-auto hidden border-t border-white/15 px-5 py-4 md:block">
          <div className="truncate font-medium">{user.name}</div>
          <div className="text-sm text-white/70">{t.roles[user.role]}</div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-end gap-2 border-b border-line bg-surface px-6 py-2">
          <Suspense>
            <LocaleSwitch />
          </Suspense>
          <button onClick={signOut} className="rounded-md px-2 py-1 font-medium text-ink-soft hover:text-ink hover:underline hover:underline-offset-4">
            {t.common.signOut}
          </button>
        </header>
        {!user.mobileVerified && !pathname.endsWith('/verify') && (
          <div className="px-6 pt-4">
            <Notice tone="attention">
              {t.verify.banner}{' '}
              <Link href={`${base}/verify`} className="font-semibold underline underline-offset-4">
                {t.verify.bannerAction}
              </Link>
            </Notice>
          </div>
        )}
        <main className="w-full max-w-5xl flex-1 px-6 py-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeading({ title, lead, action }: { title: string; lead?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {lead && <p className="mt-1 max-w-prose text-ink-soft">{lead}</p>}
      </div>
      {action}
    </div>
  );
}
