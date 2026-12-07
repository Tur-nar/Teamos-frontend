"use client";

import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getCurrentUserMemberships,
  type CurrentUserMembershipsResult,
  workspaceMembershipKeys,
} from "@/features/workspace-access/services/workspace-access.service";

type MembershipState =
  | { status: "idle" }
  | { status: "loading" }
  | ({ status: "success" } & CurrentUserMembershipsResult)
  | { status: "error"; error: unknown };

export const membershipKeys = {
  all: workspaceMembershipKeys.all,
  currentUser: workspaceMembershipKeys.currentUser,
};

export function removeMembershipCachesForUser(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string,
) {
  queryClient.removeQueries({ queryKey: membershipKeys.currentUser(userId) });
}

export function removeMembershipCachesForOtherUsers(
  queryClient: ReturnType<typeof useQueryClient>,
  currentUserId: string | null,
) {
  queryClient.removeQueries({
    predicate: (query) => {
      const [scope, resource, userId] = query.queryKey;
      return (
        scope === membershipKeys.all[0] &&
        resource === membershipKeys.all[1] &&
        typeof userId === "string" &&
        userId !== currentUserId
      );
    },
  });
}

export function useCurrentUserMemberships(
  userId: string | null,
  enabled = Boolean(userId),
) {
  const queryClient = useQueryClient();
  const previousUserId = useRef<string | null>(null);
  const query = useQuery({
    queryKey: userId ? membershipKeys.currentUser(userId) : membershipKeys.all,
    queryFn: ({ signal }) => getCurrentUserMemberships(signal),
    enabled: enabled && Boolean(userId),
    staleTime: 0,
    gcTime: 5 * 60_000,
  });

  useEffect(() => {
    if (previousUserId.current !== userId) {
      if (previousUserId.current) {
        removeMembershipCachesForUser(
          queryClient,
          previousUserId.current,
        );
      }
      removeMembershipCachesForOtherUsers(queryClient, userId);
      previousUserId.current = userId;
    }
  }, [queryClient, userId]);

  let state: MembershipState;
  if (!enabled || !userId) {
    state = { status: "idle" };
  } else if (query.isPending || query.isFetching) {
    state = { status: "loading" };
  } else if (query.isError) {
    state = { status: "error", error: query.error };
  } else if (query.data !== undefined) {
    state = {
      status: "success",
      ...query.data,
    };
  } else {
    state = { status: "loading" };
  }

  return {
    state,
    memberships: query.data?.memberships ?? [],
    dataUpdatedAt: query.dataUpdatedAt,
    errorUpdatedAt: query.errorUpdatedAt,
    refetch: query.refetch,
    retry: () => query.refetch(),
  };
}
