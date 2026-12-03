import type { TenantDto, UserDto } from '@masar/shared';
import type { TenantRow, UserRow } from '../db/types';

export function toUserDto(u: UserRow): UserDto {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    mobile: u.mobile,
    role: u.role,
    status: u.status,
    locale: u.locale,
    mobileVerified: u.mobile_verified_at !== null,
    lastLoginAt: u.last_login_at?.toISOString() ?? null,
    createdAt: u.created_at.toISOString(),
  };
}

export function toTenantDto(t: TenantRow): TenantDto {
  return {
    id: t.id,
    name: t.name,
    legalName: t.legal_name,
    crNumber: t.cr_number,
    vatNumber: t.vat_number,
    address: t.address,
    country: t.country,
    currency: t.currency,
    timezone: t.timezone,
    defaultLocale: t.default_locale,
    mode: t.mode,
    status: t.status,
    trialEndsAt: t.trial_ends_at?.toISOString() ?? null,
    brandColor: t.brand_color,
  };
}
