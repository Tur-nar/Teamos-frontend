import { z } from "zod";

import { client } from "@/lib/api/client";
import { authClient } from "@/lib/auth/auth-client";
import type {
  CreateOrganizationValues,
  InviteMemberValues,
  OrganizationSummary,
  SetActiveOrganizationValues,
  UpdateOrgBrandingValues,
  UserInvitation,
} from "@/types/organization";

const updateBrandingEnvelopeSchema = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    logo: z.string().nullable(),
    brandColor: z.string().nullable(),
  }),
});

export async function ListOrganizationsApi(): Promise<OrganizationSummary[]> {
  const { data, error } = await authClient.organization.list();

  if (error) {
    throw new Error(error.message ?? "Failed to fetch organizations.");
  }

  return (data ?? []).map((org) => ({
    id: org.id,
    name: org.name,
    slug: org.slug,
    logo: org.logo ?? null,
    brandColor:
      "brandColor" in org && typeof org.brandColor === "string"
        ? org.brandColor
        : null,
  }));
}

export async function ListUserInvitationsApi(): Promise<UserInvitation[]> {
  const { data, error } = await authClient.organization.listUserInvitations();

  if (error) {
    throw new Error(error.message ?? "Failed to fetch invitations.");
  }

  return (data ?? []).map((inv) => ({
    id: inv.id,
    organizationId: inv.organizationId,
    organizationName:
      "organizationName" in inv && typeof inv.organizationName === "string"
        ? inv.organizationName
        : null,
    organizationSlug:
      "organizationSlug" in inv && typeof inv.organizationSlug === "string"
        ? inv.organizationSlug
        : null,
    email: inv.email,
    role: inv.role,
    status: inv.status,
    expiresAt: inv.expiresAt ?? null,
  }));
}

export async function CreateOrganizationApi(
  form: CreateOrganizationValues,
): Promise<OrganizationSummary> {
  const { data, error } = await authClient.organization.create({
    name: form.name,
    slug: form.slug,
    ...(form.logo ? { logo: form.logo } : {}),
    brandColor: form.brandColor,
  });

  if (error) {
    throw new Error(error.message ?? "Failed to create organization.");
  }

  if (!data) {
    throw new Error("No organization data returned from creation.");
  }

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    logo: data.logo ?? null,
    brandColor: form.brandColor,
  };
}

export async function AcceptInvitationApi(invitationId: string) {
  const { data, error } = await authClient.organization.acceptInvitation({
    invitationId,
  });

  if (error) {
    throw new Error(error.message ?? "Failed to accept invitation.");
  }

  return data;
}

export async function SetActiveOrganizationApi(
  form: SetActiveOrganizationValues,
) {
  const { data, error } = await authClient.organization.setActive({
    organizationId: form.organizationId,
  });

  if (error) {
    throw new Error(error.message ?? "Failed to set active organization.");
  }

  return data;
}

export async function InviteMemberApi(form: InviteMemberValues) {
  const { data, error } = await authClient.organization.inviteMember({
    email: form.email,
    role: form.role,
    ...(form.organizationId ? { organizationId: form.organizationId } : {}),
  });

  if (error) {
    throw new Error(error.message ?? "Failed to send invitation.");
  }

  return data;
}

export async function UpdateOrgBrandingApi(
  dto: UpdateOrgBrandingValues,
): Promise<OrganizationSummary> {
  const raw = await client.patch<unknown>("/users/organization-branding", dto);
  const parsed = updateBrandingEnvelopeSchema.safeParse(raw);

  if (!parsed.success) {
    throw new Error(
      "The organisation brand colour update response did not match the expected shape.",
    );
  }

  return parsed.data.data;
}
