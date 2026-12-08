import { NextResponse, type NextRequest } from "next/server";

import { APP_ROUTES, AUTH_ROUTES } from "@/constants/routes";
import { getPublicApiUrl } from "@/lib/env";

const SESSION_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
  "better-auth-session_token",
  "__Secure-better-auth-session_token",
] as const;

const ALWAYS_PASS = ["/_next", "/api", "/favicon.ico"];

const PUBLIC_ROUTES = [
  APP_ROUTES.HOME,
  AUTH_ROUTES.SIGN_IN,
  AUTH_ROUTES.SIGN_UP,
  AUTH_ROUTES.VERIFY_EMAIL,
] as const;

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) =>
    Boolean(request.cookies.get(name)?.value),
  );
}

function isStaticPath(pathname: string): boolean {
  return ALWAYS_PASS.some((prefix) => pathname.startsWith(prefix));
}

function isInviteRoute(pathname: string): boolean {
  return pathname.startsWith("/invite/");
}

function isOrgSignInRoute(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  return segments.length === 2 && segments[1] === "sign-in";
}

function isPublicAuthRoute(pathname: string): boolean {
  if (
    pathname === AUTH_ROUTES.SIGN_IN ||
    pathname === AUTH_ROUTES.SIGN_UP ||
    pathname === AUTH_ROUTES.VERIFY_EMAIL
  ) {
    return true;
  }

  return isOrgSignInRoute(pathname);
}

function isPublicRoute(pathname: string): boolean {
  return (
    PUBLIC_ROUTES.some((route) => pathname === route) ||
    isOrgSignInRoute(pathname) ||
    isInviteRoute(pathname)
  );
}

function buildSignInRedirect(request: NextRequest): NextResponse {
  const signInUrl = new URL(AUTH_ROUTES.SIGN_IN, request.url);
  const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (requestedPath && requestedPath !== APP_ROUTES.HOME) {
    signInUrl.searchParams.set("next", requestedPath);
  }
  return NextResponse.redirect(signInUrl);
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (isStaticPath(pathname)) {
    return NextResponse.next();
  }

  // Better Auth session cookies belong to the API host. When the frontend runs
  // on a different hostname (e.g. localhost -> Render), edge proxy cannot read
  // the API cookie, so client-side SessionGuard handles route protection.
  const apiUrl = new URL(getPublicApiUrl());
  if (apiUrl.hostname !== request.nextUrl.hostname) {
    return NextResponse.next();
  }

  if (!hasSessionCookie(request)) {
    if (isPublicRoute(pathname)) {
      return NextResponse.next();
    }
    return buildSignInRedirect(request);
  }

  let res: Response;
  try {
    res = await fetch(`${getPublicApiUrl()}/api/auth/get-session`, {
      headers: { cookie: request.headers.get("cookie") ?? "" },
    });
  } catch {
    return NextResponse.next();
  }

  if (!res.ok) {
    return NextResponse.next();
  }

  const session = (await res.json()) as {
    user?: { emailVerified?: boolean; onboarded?: boolean };
  } | null;

  if (!session?.user) {
    if (isPublicRoute(pathname)) {
      return NextResponse.next();
    }
    return buildSignInRedirect(request);
  }

  const emailVerified = Boolean(session.user.emailVerified);
  const onboarded = Boolean(session.user.onboarded);

  if (!emailVerified) {
    if (
      pathname === AUTH_ROUTES.VERIFY_EMAIL ||
      isPublicRoute(pathname)
    ) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL(AUTH_ROUTES.VERIFY_EMAIL, request.url));
  }

  if (!onboarded) {
    if (
      pathname === APP_ROUTES.ONBOARDING ||
      isPublicRoute(pathname)
    ) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL(APP_ROUTES.ONBOARDING, request.url));
  }

  if (
    onboarded &&
    (isPublicAuthRoute(pathname) || pathname === APP_ROUTES.ONBOARDING)
  ) {
    return NextResponse.redirect(new URL(APP_ROUTES.DASHBOARD, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
