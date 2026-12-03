import type { Locale } from '@masar/shared';
import { ar } from './ar';
import { en, type Dictionary } from './en';

export type { Dictionary };
export const LOCALES: readonly Locale[] = ['ar', 'en'];
export const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);
export const getDictionary = (locale: Locale): Dictionary => (locale === 'ar' ? ar : en);
export const dirOf = (locale: Locale) => (locale === 'ar' ? 'rtl' : 'ltr');

/** Dates use the Gregorian calendar and Western digits in both languages, as operations staff expect. */
export function formatDateTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}
