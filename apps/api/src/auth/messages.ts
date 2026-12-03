import type { Locale } from '@masar/shared';

/** Texts of messages sent to users, in the recipient's language. */
export const MESSAGES = {
  verifyMobile: {
    ar: (code: string) => `رمز التحقق الخاص بك في مسار: ${code}. صالح لمدة 10 دقائق.`,
    en: (code: string) => `Your Masar verification code is ${code}. It expires in 10 minutes.`,
  },
  invite: {
    ar: (company: string, link: string) => `تمت دعوتك للانضمام إلى ${company} على مسار. فعّل حسابك: ${link}`,
    en: (company: string, link: string) => `You have been invited to join ${company} on Masar. Activate your account: ${link}`,
  },
  inviteSubject: { ar: 'دعوة للانضمام إلى مسار', en: 'Your invitation to Masar' },
  reset: {
    ar: (link: string) => `لإعادة تعيين كلمة المرور في مسار افتح الرابط: ${link} — صالح لمدة ساعة واحدة.`,
    en: (link: string) => `Reset your Masar password: ${link} — the link expires in one hour.`,
  },
  resetSubject: { ar: 'إعادة تعيين كلمة المرور', en: 'Reset your password' },
} satisfies Record<string, Record<Locale, unknown>>;
