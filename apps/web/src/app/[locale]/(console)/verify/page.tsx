'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { PageHeading } from '@/components/console-shell';
import { useI18n } from '@/components/i18n';
import { useSession } from '@/components/session';
import { Button, Field, Input, Notice } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';

export default function VerifyPage() {
  const { locale, t } = useI18n();
  const { user } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e, t));
    }
    setBusy(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code') ?? '').trim();
    if (!/^\d{6}$/.test(code)) return setError(t.fieldErrors['code.invalid']!);
    void run(async () => {
      await api('POST', '/v1/auth/verify-mobile', { code });
      router.replace(`/${locale}`);
      router.refresh();
    });
  }

  if (user.mobileVerified) return <Notice tone="success">{t.verify.done}</Notice>;

  return (
    <div className="max-w-md">
      <PageHeading title={t.verify.title} />
      <p className="mb-4 text-ink-soft">
        {t.verify.lead}{' '}
        <span dir="ltr" className="tabular font-medium text-ink">
          {user.mobile}
        </span>
      </p>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        {info && <Notice tone="success">{info}</Notice>}
        <Field label={t.fields.code}>
          {(p) => (
            <Input {...p} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" className="tabular text-center text-2xl tracking-[0.4em]" />
          )}
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={busy}>
            {t.verify.submit}
          </Button>
          <Button
            type="button"
            variant="quiet"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api('POST', '/v1/auth/resend-code');
                setInfo(t.verify.resent);
              })
            }
          >
            {t.verify.resend}
          </Button>
        </div>
      </form>
    </div>
  );
}
