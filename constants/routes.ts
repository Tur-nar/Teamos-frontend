export const AUTH_ROUTES = {
  SIGN_IN: "/sign-in",
  SIGN_UP: "/sign-up",
  VERIFY_EMAIL: "/verify-email",
  ORG_SIGN_IN: (slug: string) => `/${slug}/sign-in`,
  ACCEPT_INVITE: (invitationId: string) => `/invite/${invitationId}`,
} as const;

export const APP_ROUTES = {
  HOME: "/",
  DASHBOARD: "/dashboard",
  ONBOARDING: "/onboarding",
} as const;
