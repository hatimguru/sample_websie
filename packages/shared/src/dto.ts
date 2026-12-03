import type { Permission, Role } from './permissions';
import type { Locale, TenantMode } from './schemas';

/** Shapes returned by the API. Dates are ISO 8601 strings. */
export interface UserDto {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  role: Role;
  status: 'invited' | 'active' | 'disabled';
  locale: Locale;
  mobileVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface TenantDto {
  id: string;
  name: string;
  legalName: string | null;
  crNumber: string | null;
  vatNumber: string | null;
  address: string | null;
  country: string;
  currency: string;
  timezone: string;
  defaultLocale: Locale;
  mode: TenantMode;
  status: 'trial' | 'active' | 'past_due' | 'suspended' | 'closed';
  trialEndsAt: string | null;
  brandColor: string | null;
}

export interface MeDto {
  user: UserDto;
  tenant: TenantDto;
  permissions: Permission[];
}

export interface AuditEntryDto {
  id: number;
  action: string;
  entityType: string | null;
  entityId: string | null;
  actor: { id: string; name: string } | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  createdAt: string;
}
