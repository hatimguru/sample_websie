/**
 * Permission keys and the default roles that bundle them (spec section 5).
 * Roles are fixed in phase 1; tenant-editable roles (ACC-08) arrive in phase 2 and
 * will store the same keys per tenant.
 */
export const PERMISSIONS = [
  'tenant.view',
  'tenant.edit',
  'subscription.manage',
  'users.view',
  'users.manage',
  'audit.view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = [
  'owner',
  'admin',
  'operations_manager',
  'dispatcher',
  'hub_staff',
  'accountant',
  'support',
  'fleet_manager',
  'driver',
  'merchant_admin',
  'merchant_staff',
] as const;

export type Role = (typeof ROLES)[number];

/** Roles that sign in to the operations console. */
export const STAFF_ROLES: readonly Role[] = [
  'owner',
  'admin',
  'operations_manager',
  'dispatcher',
  'hub_staff',
  'accountant',
  'support',
  'fleet_manager',
];

const ALL: readonly Permission[] = PERMISSIONS;

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ALL,
  admin: ALL.filter((p) => p !== 'subscription.manage'),
  operations_manager: ['tenant.view', 'users.view'],
  dispatcher: ['tenant.view'],
  hub_staff: ['tenant.view'],
  accountant: ['tenant.view', 'audit.view'],
  support: ['tenant.view'],
  fleet_manager: ['tenant.view'],
  driver: [],
  merchant_admin: [],
  merchant_staff: [],
};

export function permissionsFor(role: Role): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
