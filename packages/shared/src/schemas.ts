import { z } from 'zod';
import { ROLES } from './permissions';
import { normalizeMobile } from './phone';

export const LOCALES = ['ar', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const TENANT_MODES = ['delivery_company', 'own_fleet'] as const;
export type TenantMode = (typeof TENANT_MODES)[number];

/** Countries open for sign-up. Saudi Arabia first; the rest of the GCC shares the model. */
export const COUNTRIES = {
  SA: { currency: 'SAR', timezone: 'Asia/Riyadh' },
  AE: { currency: 'AED', timezone: 'Asia/Dubai' },
  KW: { currency: 'KWD', timezone: 'Asia/Kuwait' },
  BH: { currency: 'BHD', timezone: 'Asia/Bahrain' },
  QA: { currency: 'QAR', timezone: 'Asia/Qatar' },
  OM: { currency: 'OMR', timezone: 'Asia/Muscat' },
} as const;
export type Country = keyof typeof COUNTRIES;
const countryCodes = Object.keys(COUNTRIES) as [Country, ...Country[]];

const name = z.string().trim().min(2).max(120);
const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(10).max(200);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

function mobileFor(country: string) {
  return z.string().transform((value, ctx) => {
    const normalized = normalizeMobile(value, country);
    if (!normalized) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'invalid_mobile' });
      return z.NEVER;
    }
    return normalized;
  });
}

export const signupSchema = z
  .object({
    companyName: name,
    mode: z.enum(TENANT_MODES),
    country: z.enum(countryCodes).default('SA'),
    ownerName: name,
    email,
    mobile: z.string().min(5).max(25),
    password,
    locale: z.enum(LOCALES).default('ar'),
  })
  .transform((data, ctx) => {
    const mobile = normalizeMobile(data.mobile, data.country);
    if (!mobile) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'invalid_mobile', path: ['mobile'] });
      return z.NEVER;
    }
    return { ...data, mobile };
  });
export type SignupInput = z.input<typeof signupSchema>;

export const loginSchema = z.object({
  /** Email address or mobile number. */
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(200),
  /** "token" returns the session token in the body (mobile apps) instead of a cookie. */
  transport: z.enum(['cookie', 'token']).default('cookie'),
});
export type LoginInput = z.input<typeof loginSchema>;

export const verifyMobileSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/) });

export const forgotPasswordSchema = z.object({ identifier: z.string().trim().min(3).max(254) });

export const setPasswordWithTokenSchema = z.object({
  token: z.string().min(20).max(200),
  password,
});

export const updateTenantSchema = z
  .object({
    name,
    legalName: optionalText(200),
    crNumber: optionalText(40),
    vatNumber: optionalText(40),
    address: optionalText(500),
    defaultLocale: z.enum(LOCALES),
    brandColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .nullable(),
  })
  .partial();
export type UpdateTenantInput = z.input<typeof updateTenantSchema>;

export const inviteUserSchema = z
  .object({
    name,
    email: email.optional(),
    mobile: mobileFor('SA').optional(),
    role: z.enum(ROLES),
    locale: z.enum(LOCALES).default('ar'),
  })
  .refine((v) => v.email || v.mobile, { message: 'email_or_mobile_required', path: ['email'] });
export type InviteUserInput = z.input<typeof inviteUserSchema>;

export const updateUserSchema = z
  .object({
    name,
    role: z.enum(ROLES),
    status: z.enum(['active', 'disabled']),
  })
  .partial();
export type UpdateUserInput = z.input<typeof updateUserSchema>;

export const auditQuerySchema = z.object({
  action: z.string().max(80).optional(),
  actorUserId: z.string().uuid().optional(),
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
