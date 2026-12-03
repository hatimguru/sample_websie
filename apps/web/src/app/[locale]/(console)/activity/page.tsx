import { redirect } from 'next/navigation';
import { ActivityView, type AuditPage } from '@/components/activity-view';
import { serverGet } from '@/lib/server';

export default async function ActivityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const page = await serverGet<AuditPage>('/v1/audit-log?limit=50');
  if (!page) redirect(`/${locale}`);
  return <ActivityView initial={page} />;
}

