import { authClient } from "@/lib/auth/auth-client";
import type { TeamOSSession } from "@/lib/auth/auth-client";

export type ConfirmedAuthSession = {
  user: Pick<TeamOSSession["user"], "id" | "emailVerified"> & {
    onboarded: boolean;
  };
  session: Pick<TeamOSSession["session"], "id" | "userId"> & {
    activeOrganizationId: string | null;
  };
};

export type SessionRoutingState =
  | { status: "unauthenticated" }
  | { status: "invalid" }
  | { status: "unverified" }
  | { status: "onboarding"; session: ConfirmedAuthSession }
  | { status: "onboarded"; session: ConfirmedAuthSession };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getSessionRoutingState(
  value: unknown,
): SessionRoutingState {
  if (value === null) {
    return { status: "unauthenticated" };
  }

  if (!isRecord(value) || !isRecord(value.user) || !isRecord(value.session)) {
    return { status: "invalid" };
  }

  const { user, session } = value;
  const activeOrganizationId = session.activeOrganizationId;
  if (
    typeof user.id !== "string" ||
    !user.id ||
    typeof user.emailVerified !== "boolean" ||
    typeof session.id !== "string" ||
    !session.id ||
    session.userId !== user.id ||
    (activeOrganizationId !== undefined &&
      activeOrganizationId !== null &&
      typeof activeOrganizationId !== "string")
  ) {
    return { status: "invalid" };
  }

  if (!user.emailVerified) {
    return { status: "unverified" };
  }

  if (typeof user.onboarded !== "boolean") {
    return { status: "invalid" };
  }

  const confirmedSession: ConfirmedAuthSession = {
    user: {
      id: user.id,
      emailVerified: user.emailVerified,
      onboarded: user.onboarded,
    },
    session: {
      id: session.id,
      userId: session.userId,
      activeOrganizationId:
        typeof activeOrganizationId === "string"
          ? activeOrganizationId
          : null,
    },
  };

  return user.onboarded
    ? { status: "onboarded", session: confirmedSession }
    : { status: "onboarding", session: confirmedSession };
}

export type SignUpInput = {
  name: string;
  email: string;
  password: string;
};

export type SignInInput = {
  email: string;
  password: string;
};

export type CreateOrganizationInput = {
  name: string;
  slug: string;
  logo?: string;
  brandColor: string;
};

export type OrganizationInviteRole = "admin" | "supervisor" | "member";

export async function signUpEmail(input: SignUpInput) {
  return authClient.signUp.email({
    name: input.name,
    email: input.email,
    password: input.password,
  });
}

export async function signInEmail(input: SignInInput) {
  return authClient.signIn.email({
    email: input.email,
    password: input.password,
  });
}

export async function signOut() {
  return authClient.signOut();
}

export async function getSession() {
  return authClient.getSession();
}

export async function verifyEmail(token: string) {
  return authClient.verifyEmail({
    query: {
      token,
    },
  });
}

export async function sendVerificationEmail(email: string) {
  return authClient.sendVerificationEmail({
    email,
  });
}

export async function setActiveOrganization(organizationId: string) {
  return authClient.organization.setActive({
    organizationId,
  });
}

export async function createOrganization(input: CreateOrganizationInput) {
  return authClient.organization.create(input);
}

export async function inviteOrganizationMember(input: {
  email: string;
  role: OrganizationInviteRole;
}) {
  return authClient.$fetch("/organization/invite", {
    method: "POST",
    body: input,
  });
}
