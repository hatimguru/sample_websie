'use client';
import Link from 'next/link';
import { useI18n } from './i18n';
import { useSession } from './session';

export function HomeView({ teamSize }: { teamSize: number | null }) {
  const { locale, t } = useI18n();
  const { user, tenant, can } = useSession();
  const base = `/${locale}`;

  const daysLeft = tenant.trialEndsAt ? Math.max(0, Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / 86_400_000)) : null;

  const steps = [
    { ...t.home.steps.verify, href: `${base}/verify`, done: user.mobileVerified, show: true },
    { ...t.home.steps.profile, href: `${base}/company`, done: Boolean(tenant.crNumber && tenant.vatNumber), show: can('tenant.edit') },
    { ...t.home.steps.team, href: `${base}/team`, done: (teamSize ?? 0) > 1, show: can('users.manage') },
  ].filter((s) => s.show);

  return (
    <>
      <h1 className="text-3xl font-bold">
        {t.home.greeting} <bdi>{user.name}</bdi>
      </h1>
      {tenant.status === 'trial' && daysLeft !== null && <p className="mt-1 text-ink-soft">{t.home.trial(daysLeft)}</p>}

      <section className="mt-8 max-w-2xl">
        <h2 className="mb-3 text-lg font-semibold">{t.home.setupTitle}</h2>
        <ol className="divide-y divide-line rounded-md border border-line bg-surface">
          {steps.map((step) => (
            <li key={step.href} className="flex items-center gap-3 px-4 py-3">
              <span
                aria-hidden="true"
                className={`grid size-6 shrink-0 place-items-center rounded-full text-sm font-bold ${step.done ? 'bg-signal text-white' : 'border-2 border-line'}`}
              >
                {step.done ? '✓' : ''}
              </span>
              <span className={`flex-1 ${step.done ? 'text-ink-soft line-through' : 'font-medium'}`}>{step.title}</span>
              {step.done ? (
                <span className="text-sm text-signal-deep">{t.home.done}</span>
              ) : (
                <Link href={step.href} className="font-medium text-signal-deep underline underline-offset-4">
                  {step.action}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="mb-1 text-lg font-semibold">{t.home.nextTitle}</h2>
        <p className="text-ink-soft">{t.home.nextBody}</p>
      </section>
    </>
  );
}
