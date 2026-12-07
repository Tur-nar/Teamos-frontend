"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  sendVerificationEmail,
  signInEmail,
  signUpEmail,
  setActiveOrganization,
  signOut,
  verifyEmail,
  type SignInInput,
  type SignUpInput,
} from "@/features/auth/services/auth.service";
import { clearPendingVerificationEmail } from "@/features/auth/utils/pending-verification-email";
import { useSession } from "@/features/auth/hooks/use-session";

export function useSignIn() {
  return useMutation({
    mutationFn: (input: SignInInput) => signInEmail(input),
  });
}

export function useSignUp() {
  return useMutation({
    mutationFn: (input: SignUpInput) => signUpEmail(input),
  });
}

export function useVerifyEmail() {
  return useMutation({
    mutationFn: (token: string) => verifyEmail(token),
  });
}

export function useSendVerificationEmail() {
  return useMutation({
    mutationFn: (email: string) => sendVerificationEmail(email),
  });
}

export function useSetActiveOrganization() {
  return useMutation({
    mutationFn: (organizationId: string) =>
      setActiveOrganization(organizationId),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const { refetch: refetchSession } = useSession();

  return useMutation({
    mutationFn: async () => {
      const result = await signOut();
      if ("error" in result && result.error) {
        throw result.error;
      }

      return result;
    },
    onSuccess: async () => {
      queryClient.removeQueries();
      clearPendingVerificationEmail();
      await refetchSession();
    },
  });
}
