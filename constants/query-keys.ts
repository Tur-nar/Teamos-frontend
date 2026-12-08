export const authKeys = {
  all: ["auth"] as const,
  session: () => [...authKeys.all, "session"] as const,
  user: () => [...authKeys.all, "user"] as const,
};

export const organizationKeys = {
  all: ["organization"] as const,
  list: () => [...organizationKeys.all, "list"] as const,
  invitations: () => [...organizationKeys.all, "invitations"] as const,
  detail: (id: string) => [...organizationKeys.all, "detail", id] as const,
};

export const userKeys = {
  all: ["user"] as const,
  allProfiles: () => [...userKeys.all, "all-profiles"] as const,
  me: (orgId: string) => [...userKeys.all, "me", orgId] as const,
};
