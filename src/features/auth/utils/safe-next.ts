export function getSafeInternalDestination(
  value: string | null,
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
    const normalizedPath =
      pathname.toLowerCase();
    if (
      normalizedPath === "/sign-in" ||
      normalizedPath === "/sign-up" ||
      normalizedPath === "/verify-email" ||
      normalizedPath.endsWith("/sign-in") ||
      normalizedPath.endsWith("/sign-up") ||
      normalizedPath.endsWith("/verify-email")
    ) {
      return null;
    }

    const isDashboardDestination =
      pathname === "/dashboard" || pathname.startsWith("/dashboard/");
    const isOnboardingDestination = pathname === "/onboarding";
    if (!isDashboardDestination && !isOnboardingDestination) {
      return null;
    }

    return `${pathname}${destination.search}${destination.hash}`;
  } catch {
    return null;
  }
}
