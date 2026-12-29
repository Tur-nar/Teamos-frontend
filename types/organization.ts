import { z } from "zod";

export const organizationInviteRoleSchema = z.enum([
  "admin",
  "supervisor",
  "member",
]);

export type OrganizationInviteRole = z.infer<
  typeof organizationInviteRoleSchema
>;

export const workspaceSetupSchema = z.object({
  name: z.string().trim().min(1, "Enter an organisation name."),
  slug: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "The organisation name must include letters or numbers to generate its URL.",
    ),
  brandColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Choose a valid six-digit hex color."),
});

export type WorkspaceSetupValues = z.infer<typeof workspaceSetupSchema>;

export type OrganizationSummary = {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
  brandColor?: string | null;
};

export type CreateOrganizationValues = {
  name: string;
  slug: string;
  logo?: string;
  brandColor: string;
};

export type SetActiveOrganizationValues = {
  organizationId: string;
};

export type InviteMemberValues = {
  email: string;
  role: OrganizationInviteRole;
  organizationId?: string;
};

export type UpdateOrgBrandingValues = {
  brandColor: string;
};

export type UserInvitation = {
  id: string;
  organizationId: string;
  organizationName: string | null;
  organizationSlug: string | null;
  email: string;
  role: string;
  status: string;
  expiresAt: Date | string | null;
};
