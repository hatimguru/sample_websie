/**
 * Mobile numbers are stored in E.164 form (+9665XXXXXXXX). Saudi numbers get strict
 * validation; other countries are accepted when already written in international form.
 */
const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EASTERN_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

export function toWesternDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (d) => {
    const i = ARABIC_INDIC.indexOf(d);
    return String(i >= 0 ? i : EASTERN_ARABIC_INDIC.indexOf(d));
  });
}

export function normalizeMobile(input: string, country = 'SA'): string | null {
  let s = toWesternDigits(input).replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);

  if (country === 'SA') {
    if (/^05\d{8}$/.test(s)) return '+966' + s.slice(1);
    if (/^5\d{8}$/.test(s)) return '+966' + s;
    if (/^9665\d{8}$/.test(s)) return '+' + s;
    if (/^\+9665\d{8}$/.test(s)) return s;
    if (/^\+?966/.test(s)) return null;
  }
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
