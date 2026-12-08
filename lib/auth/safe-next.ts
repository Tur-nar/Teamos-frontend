import { AUTH_ROUTES, APP_ROUTES } from "@/constants/routes";

export function getSafeInternalDestination(
  value: string | null | undefined,
  origin: string,
): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return null;
  }
  if (value.includes("\\") || /[\u0000-\u001F\u007F]/.test(value)) {
    return null;
  }

  try {
    const destination = new URL(value, origin);
    if (destination.origin !== origin) {
      return null;
    }

    const pathname =
      destination.pathname === "/"
        ? "/"
        : destination.pathname.replace(/\/+$/, "");
    const normalizedPath = pathname.toLowerCase();

    if (
      normalizedPath === AUTH_ROUTES.SIGN_IN ||
      normalizedPath === AUTH_ROUTES.SIGN_UP ||
      normalizedPath === AUTH_ROUTES.VERIFY_EMAIL ||
      normalizedPath.endsWith(AUTH_ROUTES.SIGN_IN) ||
      normalizedPath.endsWith(AUTH_ROUTES.SIGN_UP) ||
      normalizedPath.endsWith(AUTH_ROUTES.VERIFY_EMAIL)
    ) {
      return null;
    }

    const isDashboardDestination =
      pathname === APP_ROUTES.DASHBOARD ||
      pathname.startsWith(`${APP_ROUTES.DASHBOARD}/`);
    const isOnboardingDestination = pathname === APP_ROUTES.ONBOARDING;

    if (!isDashboardDestination && !isOnboardingDestination) {
      return null;
    }

    return `${pathname}${destination.search}${destination.hash}`;
  } catch {
    return null;
  }
}
