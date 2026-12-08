"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { authKeys, organizationKeys } from "@/constants/query-keys";
import {
  AcceptInvitationApi,
  CreateOrganizationApi,
  InviteMemberApi,
  ListOrganizationsApi,
  ListUserInvitationsApi,
  SetActiveOrganizationApi,
  UpdateOrgBrandingApi,
} from "@/lib/api/organization.api";
import type {
  CreateOrganizationValues,
  InviteMemberValues,
  SetActiveOrganizationValues,
  UpdateOrgBrandingValues,
} from "@/types/organization";

export function useListOrganizations() {
  return useQuery({
    queryKey: organizationKeys.list(),
    queryFn: ListOrganizationsApi,
    staleTime: 15 * 60 * 1000,
  });
}

export function useListUserInvitations() {
  return useQuery({
    queryKey: organizationKeys.invitations(),
    queryFn: ListUserInvitationsApi,
  });
}

export function useCreateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateOrganizationValues) =>
      CreateOrganizationApi(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: organizationKeys.list() }),
        queryClient.invalidateQueries({ queryKey: authKeys.session() }),
      ]);
    },
  });
}

export function useAcceptInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invitationId: string) => AcceptInvitationApi(invitationId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: organizationKeys.all }),
        queryClient.invalidateQueries({ queryKey: authKeys.session() }),
      ]);
    },
  });
}

export function useSetActiveOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SetActiveOrganizationValues) =>
      SetActiveOrganizationApi(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: authKeys.session() }),
        queryClient.invalidateQueries({ queryKey: organizationKeys.all }),
      ]);
    },
  });
}

export function useInviteMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: InviteMemberValues) => InviteMemberApi(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: organizationKeys.invitations(),
      });
    },
  });
}

export function useUpdateOrgBranding() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: UpdateOrgBrandingValues) => UpdateOrgBrandingApi(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authKeys.session() });
      queryClient.invalidateQueries({ queryKey: organizationKeys.all });
    },
  });
}
