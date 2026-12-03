import { Suspense, type ReactNode } from 'react';
import { LocaleSwitch } from '@/components/locale-switch';
import { Waybill } from '@/components/waybill';
import { getDictionary, isLocale } from '@/i18n';

export default async function AuthLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getDictionary(isLocale(locale) ? locale : 'ar');
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <main className="flex flex-col px-6 py-6 sm:px-12">
        <header className="flex items-center justify-between">
          <span className="text-2xl font-bold text-signal-deep">{t.brand}</span>
          <Suspense>
            <LocaleSwitch />
          </Suspense>
        </header>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <Suspense>{children}</Suspense>
        </div>
      </main>
      <aside className="hidden flex-col items-center justify-center gap-10 bg-signal-deep px-10 text-white lg:flex">
        <Waybill t={t} />
        <p className="max-w-sm text-center text-xl font-medium leading-relaxed">{t.tagline}</p>
      </aside>
    </div>
  );
}
