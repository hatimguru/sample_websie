import { redirect } from 'next/navigation';
import type { UserDto } from '@masar/shared';
import { TeamView } from '@/components/team-view';
import { serverGet } from '@/lib/server';

export default async function TeamPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const users = await serverGet<UserDto[]>('/v1/users');
  if (!users) redirect(`/${locale}`);
  return <TeamView initial={users} />;
}
