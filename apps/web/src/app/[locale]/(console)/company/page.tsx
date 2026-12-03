'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { TenantDto } from '@masar/shared';
import { PageHeading } from '@/components/console-shell';
import { useI18n } from '@/components/i18n';
import { useSession } from '@/components/session';
import { Button, Field, Input, Notice, Select } from '@/components/ui';
import { api, errorMessage, fieldMessages } from '@/lib/api';

export default function CompanyPage() {
  const { t } = useI18n();
  const { tenant, can } = useSession();
  const router = useRouter();
  const editable = can('tenant.edit');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setSaved(false);
    setError(null);
    setFields({});
    try {
      await api<TenantDto>('PATCH', '/v1/tenant', data);
      setSaved(true);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e, t));
      setFields(fieldMessages(e, t));
    }
    setBusy(false);
  }

  const facts = [
    [t.company.mode, t.modes[tenant.mode].title],
    [t.company.country, tenant.country],
    [t.company.currency, tenant.currency],
  ];

  return (
    <div className="max-w-2xl">
      <PageHeading title={t.company.title} lead={t.company.lead} />
      <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-2 border-y border-line py-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <form onSubmit={submit} noValidate className="space-y-4">
        {!editable && <Notice tone="attention">{t.company.readOnly}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        {saved && <Notice tone="success">{t.common.saved}</Notice>}
        <Field label={t.fields.companyName} error={fields.name}>
          {(p) => <Input {...p} name="name" defaultValue={tenant.name} required disabled={!editable} />}
        </Field>
        <Field label={t.fields.legalName} error={fields.legalName} optional={t.common.optional}>
          {(p) => <Input {...p} name="legalName" defaultValue={tenant.legalName ?? ''} disabled={!editable} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.fields.crNumber} error={fields.crNumber} optional={t.common.optional}>
            {(p) => <Input {...p} name="crNumber" defaultValue={tenant.crNumber ?? ''} dir="ltr" className="tabular" disabled={!editable} />}
          </Field>
          <Field label={t.fields.vatNumber} error={fields.vatNumber} optional={t.common.optional}>
            {(p) => <Input {...p} name="vatNumber" defaultValue={tenant.vatNumber ?? ''} dir="ltr" className="tabular" disabled={!editable} />}
          </Field>
        </div>
        <Field label={t.fields.address} error={fields.address} optional={t.common.optional}>
          {(p) => <Input {...p} name="address" defaultValue={tenant.address ?? ''} disabled={!editable} />}
        </Field>
        <Field label={t.fields.defaultLocale}>
          {(p) => (
            <Select {...p} name="defaultLocale" defaultValue={tenant.defaultLocale} disabled={!editable} className="sm:w-56">
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </Select>
          )}
        </Field>
        {editable && (
          <Button type="submit" busy={busy}>
            {t.common.save}
          </Button>
        )}
      </form>
    </div>
  );
}
