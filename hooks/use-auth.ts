"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { authKeys } from "@/constants/query-keys";
import {
  CompleteOnboardingApi,
  GetSessionApi,
  SendVerificationEmailApi,
  SignInApi,
  SignOutApi,
  SignUpApi,
  UploadOrgLogoApi,
  VerifyEmailApi,
} from "@/lib/api/auth.api";
import { clearPendingVerificationEmail } from "@/lib/auth/pending-verification-email";
import type { SignInValues, SignUpValues } from "@/types/auth";

export function useSession() {
  return useQuery({
    queryKey: authKeys.session(),
    queryFn: GetSessionApi,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SignInValues) => SignInApi(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: authKeys.session() }),
        queryClient.invalidateQueries({ queryKey: authKeys.user() }),
      ]);
    },
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SignUpValues) => SignUpApi(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: authKeys.session() }),
        queryClient.invalidateQueries({ queryKey: authKeys.user() }),
      ]);
    },
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => SignOutApi(),
    onSuccess: () => {
      queryClient.removeQueries();
      clearPendingVerificationEmail();
    },
  });
}

export function useVerifyEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (token: string) => VerifyEmailApi(token),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.session() });
    },
  });
}

export function useSendVerificationEmail() {
  return useMutation({
    mutationFn: (email: string) => SendVerificationEmailApi(email),
  });
}

export function useUploadOrgLogo() {
  return useMutation({
    mutationFn: (file: File) => UploadOrgLogoApi(file),
  });
}

export function useCompleteOnboarding() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => CompleteOnboardingApi(),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: authKeys.session() }),
        queryClient.invalidateQueries({ queryKey: authKeys.user() }),
      ]);
    },
  });
}
