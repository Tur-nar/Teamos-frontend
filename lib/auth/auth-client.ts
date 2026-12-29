import { createAuthClient } from "better-auth/react";
import { organizationClient } from "better-auth/client/plugins";
import { defaultRoles } from "better-auth/plugins/organization/access";

import { getPublicApiUrl } from "@/lib/env";

const organizationRoles = {
  ...defaultRoles,
  supervisor: defaultRoles.member,
};

export const authClient = createAuthClient({
  baseURL: getPublicApiUrl(),
  basePath: "/api/auth",
  plugins: [
    organizationClient({
      roles: organizationRoles,
      schema: {
        organization: {
          additionalFields: {
            brandColor: {
              type: "string",
              required: false,
              input: true,
            },
          },
        },
      },
    }),
  ],
  fetchOptions: {
    credentials: "include",
  },
});

export type TeamOSSession = typeof authClient.$Infer.Session;
export type SessionUser = TeamOSSession["user"] & {
  onboarded: boolean;
  emailVerified: boolean;
};

export function asSessionUser(
  user: TeamOSSession["user"] | null | undefined,
): SessionUser | null {
  if (!user) {
    return null;
  }

  return user as SessionUser;
}

export function getActiveOrganizationId(
  session: TeamOSSession | null | undefined,
): string | null {
  const activeOrgId = (
    session?.session as { activeOrganizationId?: string | null } | undefined
  )?.activeOrganizationId;

  return typeof activeOrgId === "string" && activeOrgId ? activeOrgId : null;
}
