"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { APP_ROUTES, AUTH_ROUTES } from "@/constants/routes";
import { useSession } from "@/hooks/use-auth";
import { asSessionUser } from "@/lib/auth/auth-client";
import { getSafeInternalDestination } from "@/lib/auth/safe-next";
import { SessionLoader } from "@/components/common/session-loader";

type SessionGuardProps = {
  mode: "auth" | "dashboard";
  children: ReactNode;
};

export function SessionGuard({ mode, children }: SessionGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: session, isPending } = useSession();
  const user = asSessionUser(session?.user);

  const isAuthEntryPage =
    pathname === AUTH_ROUTES.SIGN_IN ||
    pathname === AUTH_ROUTES.SIGN_UP ||
    pathname.endsWith(AUTH_ROUTES.SIGN_IN);

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (mode === "dashboard") {
      if (!user) {
        const nextUrl =
          pathname && pathname !== APP_ROUTES.HOME
            ? `${AUTH_ROUTES.SIGN_IN}?next=${encodeURIComponent(pathname)}`
            : AUTH_ROUTES.SIGN_IN;
        router.replace(nextUrl);
        return;
      }

      if (!user.emailVerified) {
        router.replace(AUTH_ROUTES.VERIFY_EMAIL);
        return;
      }

      if (!user.onboarded) {
        router.replace(APP_ROUTES.ONBOARDING);
      }
      return;
    }

    // mode === "auth" (sign-in, sign-up, verify-email, onboarding)
    if (!user) {
      if (pathname === APP_ROUTES.ONBOARDING) {
        router.replace(AUTH_ROUTES.SIGN_IN);
      }
      return;
    }

    if (!user.emailVerified) {
      if (pathname !== AUTH_ROUTES.VERIFY_EMAIL) {
        router.replace(AUTH_ROUTES.VERIFY_EMAIL);
      }
      return;
    }

    if (!user.onboarded) {
      if (pathname !== APP_ROUTES.ONBOARDING) {
        router.replace(APP_ROUTES.ONBOARDING);
      }
      return;
    }

    const nextParam = searchParams.get("next");
    const safeNext =
      typeof window !== "undefined"
        ? getSafeInternalDestination(nextParam, window.location.origin)
        : null;
    router.replace(safeNext ?? APP_ROUTES.DASHBOARD);
  }, [isPending, mode, pathname, router, searchParams, user]);

  if (mode === "dashboard") {
    if (isPending || !user || !user.emailVerified || !user.onboarded) {
      return <SessionLoader label="Loading your workspace..." />;
    }

    return <>{children}</>;
  }

  // On sign-in / sign-up, render immediately while unauthenticated; block
  // protected auth steps (onboarding/verify-email) until session resolves.
  if (!isAuthEntryPage && isPending) {
    return <SessionLoader />;
  }

  if (pathname === APP_ROUTES.ONBOARDING && (!user || !user.emailVerified || user.onboarded)) {
    return <SessionLoader />;
  }

  return <>{children}</>;
}
