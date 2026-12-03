'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { TENANT_MODES, type TenantMode } from '@masar/shared';
import { api, errorMessage, fieldMessages } from '@/lib/api';
import { useI18n } from './i18n';
import { Button, Field, Input, Notice } from './ui';

/** Shared submit handling: busy state, top-level error, per-field errors. */
function useSubmit(action: (data: Record<string, string>) => Promise<void>) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await action(data);
    } catch (e) {
      setError(errorMessage(e, t));
      setFields(fieldMessages(e, t));
      setBusy(false);
    }
  }
  return { busy, error, fields, onSubmit };
}

function Heading({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold leading-tight">{title}</h1>
      {lead && <p className="mt-2 text-ink-soft">{lead}</p>}
    </div>
  );
}

function Form({ children, onSubmit, error }: { children: ReactNode; onSubmit: (e: FormEvent<HTMLFormElement>) => void; error: string | null }) {
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}
      {children}
    </form>
  );
}

export function SignupForm() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [mode, setMode] = useState<TenantMode>('delivery_company');
  const { busy, error, fields, onSubmit } = useSubmit(async (data) => {
    await api('POST', '/v1/auth/signup', { ...data, mode, country: 'SA', locale });
    router.replace(`/${locale}/verify`);
    router.refresh();
  });

  return (
    <>
      <Heading title={t.auth.signupTitle} lead={t.auth.signupLead} />
      <Form onSubmit={onSubmit} error={error}>
        <fieldset>
          <legend className="mb-1 font-medium">{t.fields.mode}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {TENANT_MODES.map((value) => (
              <label
                key={value}
                className={`cursor-pointer rounded-md border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-signal ${mode === value ? 'border-signal bg-signal-tint' : 'border-line bg-surface'}`}
              >
                <input type="radio" name="modeChoice" value={value} checked={mode === value} onChange={() => setMode(value)} className="sr-only" />
                <span className="block font-medium">{t.modes[value].title}</span>
                <span className="block text-sm text-ink-soft">{t.modes[value].hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={t.fields.companyName} error={fields.companyName}>
          {(p) => <Input {...p} name="companyName" required autoComplete="organization" />}
        </Field>
        <Field label={t.fields.ownerName} error={fields.ownerName}>
          {(p) => <Input {...p} name="ownerName" required autoComplete="name" />}
        </Field>
        <Field label={t.fields.email} error={fields.email}>
          {(p) => <Input {...p} name="email" type="email" required autoComplete="email" dir="ltr" />}
        </Field>
        <Field label={t.fields.mobile} hint={t.fields.mobileHint} error={fields.mobile}>
          {(p) => <Input {...p} name="mobile" type="tel" required autoComplete="tel" dir="ltr" />}
        </Field>
        <Field label={t.fields.password} hint={t.fields.passwordHint} error={fields.password}>
          {(p) => <Input {...p} name="password" type="password" required autoComplete="new-password" dir="ltr" />}
        </Field>
        <Button type="submit" busy={busy} className="w-full">
          {t.auth.signupSubmit}
        </Button>
      </Form>
      <p className="mt-6 text-ink-soft">
        {t.auth.haveAccount}{' '}
        <Link href={`/${locale}/login`} className="font-medium text-signal-deep underline underline-offset-4">
          {t.auth.signIn}
        </Link>
      </p>
    </>
  );
}

export function LoginForm() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const { busy, error, onSubmit } = useSubmit(async (data) => {
    await api('POST', '/v1/auth/login', data);
    router.replace(`/${locale}`);
    router.refresh();
  });

  return (
    <>
      <Heading title={t.auth.loginTitle} />
      <Form onSubmit={onSubmit} error={error}>
        <Field label={t.fields.identifier}>{(p) => <Input {...p} name="identifier" required autoComplete="username" dir="ltr" />}</Field>
        <Field label={t.fields.password}>{(p) => <Input {...p} name="password" type="password" required autoComplete="current-password" dir="ltr" />}</Field>
        <Button type="submit" busy={busy} className="w-full">
          {t.auth.loginSubmit}
        </Button>
      </Form>
      <p className="mt-4">
        <Link href={`/${locale}/forgot-password`} className="text-signal-deep underline underline-offset-4">
          {t.auth.forgot}
        </Link>
      </p>
      <p className="mt-6 text-ink-soft">
        {t.auth.noAccount}{' '}
        <Link href={`/${locale}/signup`} className="font-medium text-signal-deep underline underline-offset-4">
          {t.auth.createAccount}
        </Link>
      </p>
    </>
  );
}

export function ForgotPasswordForm() {
  const { locale, t } = useI18n();
  const [sent, setSent] = useState(false);
  const { busy, error, onSubmit } = useSubmit(async (data) => {
    await api('POST', '/v1/auth/forgot-password', data);
    setSent(true);
  });

  return (
    <>
      <Heading title={t.auth.forgotTitle} lead={t.auth.forgotLead} />
      {sent ? (
        <Notice tone="success">{t.auth.forgotSent}</Notice>
      ) : (
        <Form onSubmit={onSubmit} error={error}>
          <Field label={t.fields.identifier}>{(p) => <Input {...p} name="identifier" required autoComplete="username" dir="ltr" />}</Field>
          <Button type="submit" busy={busy} className="w-full">
            {t.auth.forgotSubmit}
          </Button>
        </Form>
      )}
      <p className="mt-6">
        <Link href={`/${locale}/login`} className="text-signal-deep underline underline-offset-4">
          {t.auth.backToLogin}
        </Link>
      </p>
    </>
  );
}

/** Used for both password reset and invitation acceptance; they differ only in endpoint and wording. */
export function SetPasswordForm({ kind }: { kind: 'reset' | 'invite' }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const token = useSearchParams().get('token');
  const { busy, error, fields, onSubmit } = useSubmit(async (data) => {
    await api('POST', kind === 'reset' ? '/v1/auth/reset-password' : '/v1/auth/accept-invite', { token, password: data.password });
    router.replace(`/${locale}`);
    router.refresh();
  });
  const title = kind === 'reset' ? t.auth.resetTitle : t.auth.inviteTitle;

  if (!token) {
    return (
      <>
        <Heading title={title} />
        <Notice tone="error">{t.auth.missingToken}</Notice>
      </>
    );
  }
  return (
    <>
      <Heading title={title} lead={kind === 'invite' ? t.auth.inviteLead : undefined} />
      <Form onSubmit={onSubmit} error={error}>
        <Field label={t.fields.newPassword} hint={t.fields.passwordHint} error={fields.password}>
          {(p) => <Input {...p} name="password" type="password" required autoComplete="new-password" dir="ltr" />}
        </Field>
        <Button type="submit" busy={busy} className="w-full">
          {kind === 'reset' ? t.auth.resetSubmit : t.auth.inviteSubmit}
        </Button>
      </Form>
    </>
  );
}
