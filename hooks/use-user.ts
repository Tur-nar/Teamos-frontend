"use client";

import { useQuery } from "@tanstack/react-query";

import { userKeys } from "@/constants/query-keys";
import { GetAllProfilesApi } from "@/lib/api/user.api";

export function useAllProfiles() {
  return useQuery({
    queryKey: userKeys.allProfiles(),
    queryFn: ({ signal }) => GetAllProfilesApi(signal),
  });
}
