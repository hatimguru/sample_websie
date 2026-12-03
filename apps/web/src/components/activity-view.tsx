'use client';
import { useState } from 'react';
import type { AuditEntryDto } from '@masar/shared';
import { formatDateTime } from '@/i18n';
import { api, errorMessage } from '@/lib/api';
import { PageHeading } from './console-shell';
import { useI18n } from './i18n';
import { Button, Notice } from './ui';

export interface AuditPage {
  items: AuditEntryDto[];
  nextBefore: number | null;
}

export function ActivityView({ initial }: { initial: AuditPage }) {
  const { locale, t } = useI18n();
  const [items, setItems] = useState(initial.items);
  const [nextBefore, setNextBefore] = useState(initial.nextBefore);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadMore() {
    setBusy(true);
    setError(null);
    try {
      const page = await api<AuditPage>('GET', `/v1/audit-log?limit=50&before=${nextBefore}`);
      setItems((list) => [...list, ...page.items]);
      setNextBefore(page.nextBefore);
    } catch (e) {
      setError(errorMessage(e, t));
    }
    setBusy(false);
  }

  return (
    <>
      <PageHeading title={t.activity.title} lead={t.activity.lead} />
      {error && (
        <div className="mb-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
      {items.length === 0 ? (
        <p className="text-ink-soft">{t.activity.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full">
            <thead className="border-b border-line bg-paper text-sm text-ink-soft">
              <tr>
                <th className="px-4 py-2 text-start font-medium">{t.activity.columns.when}</th>
                <th className="px-4 py-2 text-start font-medium">{t.activity.columns.who}</th>
                <th className="px-4 py-2 text-start font-medium">{t.activity.columns.what}</th>
                <th className="px-4 py-2 text-start font-medium">{t.activity.columns.ip}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((entry) => (
                <tr key={entry.id}>
                  <td className="tabular whitespace-nowrap px-4 py-2.5 text-ink-soft">{formatDateTime(entry.createdAt, locale)}</td>
                  <td className="px-4 py-2.5 font-medium">{entry.actor?.name ?? t.activity.system}</td>
                  <td className={`px-4 py-2.5 ${entry.action === 'auth.login_failed' ? 'text-danger' : ''}`}>{t.activity.actions[entry.action] ?? entry.action}</td>
                  <td dir="ltr" className="tabular px-4 py-2.5 text-start text-ink-soft">
                    {entry.ip ?? ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {nextBefore !== null && (
        <div className="mt-4">
          <Button variant="quiet" busy={busy} onClick={loadMore}>
            {t.common.loadMore}
          </Button>
        </div>
      )}
    </>
  );
}
