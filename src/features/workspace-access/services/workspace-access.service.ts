import { client } from "@/lib/api/client";
import type { QueryClient } from "@tanstack/react-query";

export type CurrentUserMembership = {
  id: string;
  role: string;
  organizationId: string;
  organization: {
    id: string;
    name: string;
    slug: string;
    logo: string | null;
  };
};

export type CurrentUserMembershipsResult = {
  memberships: CurrentUserMembership[];
  message: string;
};

export const workspaceMembershipKeys = {
  all: ["workspace-access", "current-user-memberships"] as const,
  currentUser: (userId: string) =>
    ["workspace-access", "current-user-memberships", userId] as const,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isMembership(value: unknown): value is CurrentUserMembership {
  if (!isRecord(value) || !isRecord(value.organization)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.role === "string" &&
    typeof value.organizationId === "string" &&
    typeof value.organization.id === "string" &&
    typeof value.organization.name === "string" &&
    typeof value.organization.slug === "string" &&
    isNullableString(value.organization.logo)
  );
}

function parseMemberships(response: unknown): CurrentUserMembershipsResult {
  if (!isRecord(response) || !isRecord(response.data)) {
    throw new Error(
      "The current user memberships response did not match the documented Phase 1 response.",
    );
  }

  const { data } = response;
  if (
    response.success !== true ||
    response.statusCode !== 200 ||
    typeof response.message !== "string" ||
    typeof data.id !== "string" ||
    typeof data.name !== "string" ||
    typeof data.email !== "string" ||
    !isNullableString(data.image) ||
    typeof data.emailVerified !== "boolean" ||
    !Array.isArray(data.members) ||
    !data.members.every(isMembership)
  ) {
    throw new Error(
      "The current user memberships response did not match the documented Phase 1 response.",
    );
  }

  return {
    memberships: data.members,
    message: response.message,
  };
}

export async function getCurrentUserMemberships(
  signal?: AbortSignal,
): Promise<CurrentUserMembershipsResult> {
  const response = await client.get<unknown>("/users", { signal });

  return parseMemberships(response.data);
}

export async function fetchCurrentUserMemberships(
  queryClient: QueryClient,
  userId: string,
): Promise<CurrentUserMembershipsResult> {
  return queryClient.fetchQuery({
    queryKey: workspaceMembershipKeys.currentUser(userId),
    queryFn: ({ signal }) => getCurrentUserMemberships(signal),
    staleTime: 0,
  });
}
