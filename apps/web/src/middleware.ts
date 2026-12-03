import { NextRequest, NextResponse } from 'next/server';

const LOCALES = ['ar', 'en'];

/** Every page lives under /ar or /en. Arabic is the default. */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) return;
  const preferred = request.cookies.get('locale')?.value;
  const locale = preferred && LOCALES.includes(preferred) ? preferred : 'ar';
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/((?!api|_next|.*\\..*).*)'] };
