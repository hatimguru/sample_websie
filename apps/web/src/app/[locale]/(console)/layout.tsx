import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { ConsoleShell } from '@/components/console-shell';
import { SessionProvider } from '@/components/session';
import { getMe } from '@/lib/server';

export default async function ConsoleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await getMe();
  if (!me) redirect(`/${locale}/login`);
  return (
    <SessionProvider me={me}>
      <ConsoleShell>{children}</ConsoleShell>
    </SessionProvider>
  );
}
