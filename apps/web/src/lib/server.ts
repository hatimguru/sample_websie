import 'server-only';
import { cookies } from 'next/headers';
import type { MeDto } from '@masar/shared';

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

/** Server-side call to the API on behalf of the signed-in visitor. Returns null when not signed in. */
export async function serverGet<T>(path: string): Promise<T | null> {
  const cookie = (await cookies()).toString();
  const res = await fetch(`${API}${path}`, { headers: { cookie }, cache: 'no-store' });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`API ${path} responded ${res.status}`);
  return (await res.json()) as T;
}

export const getMe = () => serverGet<MeDto>('/v1/auth/me');
