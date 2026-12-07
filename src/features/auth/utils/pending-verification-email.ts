const PENDING_VERIFICATION_EMAIL_KEY =
  "teamos-pending-verification-email";

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function savePendingVerificationEmail(email: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  const normalizedEmail = email.trim();
  if (!isValidEmail(normalizedEmail)) {
    return false;
  }

  try {
    window.sessionStorage.setItem(
      PENDING_VERIFICATION_EMAIL_KEY,
      normalizedEmail,
    );
    return true;
  } catch {
    return false;
  }
}

export function getPendingVerificationEmail(): string {
  if (typeof window === "undefined") {
    return "";
  }

  try {
    const email = window.sessionStorage
      .getItem(PENDING_VERIFICATION_EMAIL_KEY)
      ?.trim();
    return email && isValidEmail(email) ? email : "";
  } catch {
    return "";
  }
}

export function clearPendingVerificationEmail(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.removeItem(PENDING_VERIFICATION_EMAIL_KEY);
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
}
