import { NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'auth_token';

export function middleware(request: NextRequest) {
  const sitePassword = process.env.SITE_PASSWORD;

  // Skip if no password configured
  if (!sitePassword) return NextResponse.next();

  // Always allow login page and its form submission
  if (request.nextUrl.pathname.startsWith('/login')) return NextResponse.next();

  // Check auth cookie
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (token === sitePassword) return NextResponse.next();

  // Redirect to login
  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('from', request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
