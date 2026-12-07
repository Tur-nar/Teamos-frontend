import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
  "better-auth-session_token",
  "__Secure-better-auth-session_token",
] as const;

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) => {
    const cookie = request.cookies.get(name);
    return Boolean(cookie?.value);
  });
}

function isAuthenticationRoute(pathname: string): boolean {
  if (pathname === "/sign-in" || pathname === "/sign-up") {
    return true;
  }

  const segments = pathname.split("/").filter(Boolean);
  return segments.length === 2 && segments[1] === "sign-in";
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hasSession = hasSessionCookie(request);

  if (isAuthenticationRoute(pathname)) {
    if (hasSession) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/sign-in",
    "/sign-up",
    "/verify-email",
    "/onboarding",
    "/dashboard/:path*",
    "/invite/:path*",
    "/:orgSlug/sign-in",
  ],
};
