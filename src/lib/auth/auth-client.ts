import { createAuthClient } from "better-auth/react";
import { organizationClient } from "better-auth/client/plugins";
import { defaultRoles } from "better-auth/plugins/organization/access";

import { getPublicApiUrl } from "@/lib/config/public-env";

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
