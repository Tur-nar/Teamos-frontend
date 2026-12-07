import { client } from "@/lib/api/client";

const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024;
const allowedLogoTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getOrganizationLogoValidationError(file: File): string | null {
  if (!allowedLogoTypes.has(file.type)) {
    return "Choose a JPEG, PNG, GIF, or WEBP image.";
  }

  if (file.size === 0 || file.size > MAX_LOGO_SIZE_BYTES) {
    return "Choose an image no larger than 5 MB.";
  }

  return null;
}

export async function uploadOrganizationLogo(file: File): Promise<string> {
  const validationError = getOrganizationLogoValidationError(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const formData = new FormData();
  formData.append("logo", file);

  const response = await client.post<unknown>("/upload/org-logo", formData);
  const envelope = response.data;

  if (
    !isRecord(envelope) ||
    envelope.success !== true ||
    envelope.statusCode !== 200 ||
    !isRecord(envelope.data) ||
    typeof envelope.data.url !== "string" ||
    !envelope.data.url.trim()
  ) {
    throw new Error(
      "The organization logo upload response did not match the documented Phase 1 response.",
    );
  }

  return envelope.data.url;
}

export async function updateOrganizationBrandColor(
  organizationId: string,
  brandColor: string,
): Promise<void> {
  const response = await client.patch<unknown>("/users/organization-branding", {
    brandColor,
  });
  const envelope = response.data;

  if (
    !isRecord(envelope) ||
    envelope.success !== true ||
    envelope.statusCode !== 200 ||
    typeof envelope.message !== "string" ||
    !isRecord(envelope.data) ||
    envelope.data.id !== organizationId ||
    typeof envelope.data.name !== "string" ||
    typeof envelope.data.slug !== "string" ||
    (envelope.data.logo !== null && typeof envelope.data.logo !== "string") ||
    envelope.data.brandColor !== brandColor
  ) {
    throw new Error(
      "The organisation brand colour update response did not match the documented Phase 1 response.",
    );
  }
}

export async function completeUserOnboarding(): Promise<void> {
  const response = await client.patch<unknown>("/users/me/complete-onboarding");
  const envelope = response.data;

  if (
    !isRecord(envelope) ||
    envelope.success !== true ||
    envelope.statusCode !== 200 ||
    !isRecord(envelope.data) ||
    envelope.data.onboarded !== true
  ) {
    throw new Error(
      "The onboarding completion response did not confirm onboarded status.",
    );
  }
}
