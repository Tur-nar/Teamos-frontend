"use client";

import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import {
  useSetActiveOrganization,
  useSignIn,
} from "@/features/auth/hooks/use-auth-actions";
import {
  getSession,
  getSessionRoutingState,
} from "@/features/auth/services/auth.service";
import { getSafeInternalDestination } from "@/features/auth/utils/safe-next";
import { useSession } from "@/features/auth/hooks/use-session";
import { fetchCurrentUserMemberships } from "@/features/workspace-access/services/workspace-access.service";

type SignInFlowInput = {
  email: string;
  password: string;
};

type SignInFlowOptions = {
  orgSlug?: string;
  nextDestination?: string | null;
  onCredentialsAuthenticated?: () => void;
};

export function useSignInFlow({
  orgSlug,
  nextDestination,
  onCredentialsAuthenticated,
}: SignInFlowOptions) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const signIn = useSignIn();
  const setActiveOrganization = useSetActiveOrganization();
  const { refetch: refetchSession } = useSession();
  const inFlight = useRef(false);

  const execute = useCallback(
    async ({ email, password }: SignInFlowInput) => {
      if (inFlight.current) {
        return;
      }

      inFlight.current = true;
      try {
        const signInResult = await signIn.mutateAsync({ email, password });
        if ("error" in signInResult && signInResult.error) {
          throw signInResult.error;
        }

        onCredentialsAuthenticated?.();

        const sessionResult = await getSession();
        const authenticatedSession =
          "data" in sessionResult ? sessionResult.data : null;

        await refetchSession();

        const sessionRouting = getSessionRoutingState(authenticatedSession);
        if (
          sessionRouting.status === "unauthenticated" ||
          sessionRouting.status === "invalid"
        ) {
          throw new Error(
            "Your session could not be confirmed. Please try again.",
          );
        }

        if (sessionRouting.status === "unverified") {
          router.replace("/verify-email");
          return;
        }

        if (sessionRouting.status === "onboarding") {
          router.replace("/onboarding");
          return;
        }

        const userId = sessionRouting.session.user.id;
        let memberships;
        try {
          const membershipResult = await fetchCurrentUserMemberships(
            queryClient,
            userId,
          );
          memberships = membershipResult.memberships;
        } catch {
          throw new Error(
            "Your sign-in succeeded, but workspace access could not be confirmed.",
          );
        }

        if (memberships.length === 0) {
          throw new Error(
            "Your sign-in succeeded, but no organization membership was found for this onboarded account.",
          );
        }

        let selectedMembership = memberships.find(
          (membership) =>
            membership.organizationId ===
            sessionRouting.session.session.activeOrganizationId,
        );

        if (orgSlug) {
          selectedMembership = memberships.find(
            (membership) => membership.organization.slug === orgSlug,
          );

          if (!selectedMembership) {
            throw new Error(
              "Your sign-in succeeded, but no membership was found for this organization.",
            );
          }
        } else if (!selectedMembership && memberships.length === 1) {
          selectedMembership = memberships[0];
        }

        if (!selectedMembership) {
          throw new Error(
            "Your sign-in succeeded, but an active organization could not be confirmed. Sign in from the organization's workspace link.",
          );
        }

        if (
          selectedMembership.organizationId !==
          sessionRouting.session.session.activeOrganizationId
        ) {
          try {
            await setActiveOrganization.mutateAsync(
              selectedMembership.organizationId,
            );

            const refreshedSession = await getSession();
            const refreshed =
              "data" in refreshedSession ? refreshedSession.data : null;
            if (
              refreshed?.session.activeOrganizationId !==
              selectedMembership.organizationId
            ) {
              throw new Error(
                "Your sign-in succeeded, but the organization context could not be confirmed.",
              );
            }
            await refetchSession();
          } catch (error) {
            await refetchSession();
            if (
              error instanceof Error &&
              error.message.includes("organization context")
            ) {
              throw error;
            }
            throw new Error(
              "Your sign-in succeeded, but the organization context could not be set.",
            );
          }
        }

        const safeDestination = getSafeInternalDestination(
          nextDestination ?? null,
          window.location.origin,
        );
        router.replace(safeDestination ?? "/dashboard");
      } finally {
        inFlight.current = false;
      }
    },
    [
      nextDestination,
      orgSlug,
      queryClient,
      router,
      onCredentialsAuthenticated,
      refetchSession,
      setActiveOrganization,
      signIn,
    ],
  );

  return { execute };
}
