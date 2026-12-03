'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { MeDto, Permission } from '@masar/shared';

const Context = createContext<MeDto | null>(null);

export function SessionProvider({ me, children }: { me: MeDto; children: ReactNode }) {
  return <Context.Provider value={me}>{children}</Context.Provider>;
}

export function useSession() {
  const me = useContext(Context);
  if (!me) throw new Error('useSession must be used inside the console');
  return { ...me, can: (permission: Permission) => me.permissions.includes(permission) };
}
