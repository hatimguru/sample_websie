'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useI18n } from './i18n';

/** Reloads the same page in the other language and remembers the choice. */
export function LocaleSwitch({ className = '' }: { className?: string }) {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const other = locale === 'ar' ? 'en' : 'ar';
  const href = pathname.replace(/^\/(ar|en)/, `/${other}`) + (query ? `?${query}` : '');
  return (
    <a
      href={href}
      lang={other}
      onClick={() => (document.cookie = `locale=${other}; path=/; max-age=31536000; samesite=lax`)}
      className={`rounded-md px-2 py-1 font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline ${className}`}
    >
      {t.language.switchTo}
    </a>
  );
}
