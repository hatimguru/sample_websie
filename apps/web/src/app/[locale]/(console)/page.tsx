import { HomeView } from '@/components/home-view';
import { serverGet } from '@/lib/server';
import type { UserDto } from '@masar/shared';

export default async function HomePage() {
  // Null when the signed-in role may not list users; the team step is hidden then.
  const users = await serverGet<UserDto[]>('/v1/users');
  return <HomeView teamSize={users?.length ?? null} />;
}
