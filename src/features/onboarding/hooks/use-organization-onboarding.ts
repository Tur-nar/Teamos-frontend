"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import {
  createOrganization,
  getSession,
  getSessionRoutingState,
  inviteOrganizationMember,
  setActiveOrganization,
  type CreateOrganizationInput,
  type OrganizationInviteRole,
} from "@/features/auth/services/auth.service";
import { useSession } from "@/features/auth/hooks/use-session";
import {
  fetchCurrentUserMemberships,
  type CurrentUserMembership,
} from "@/features/workspace-access/services/workspace-access.service";
import {
  completeUserOnboarding,
  updateOrganizationBrandColor as updateOrganizationBrandColorRequest,
  uploadOrganizationLogo,
} from "@/features/onboarding/services/onboarding.service";
import { notifications } from "@/lib/notifications";

export type OnboardingOrganization = {
  id: string;
  name: string;
  slug: string;
  brandColor: string;
};

export type OrganizationSetupResult = {
  organization: OnboardingOrganization;
  contextConfirmed: boolean;
};

function formatOnboardingError(message: string): string {
  if (
    message === "Organization already exists" ||
    message === "Organization slug already taken"
  ) {
    return "That organisation URL is already in use. Choose a different organisation name.";
  }

  return message;
}

function isOrganizationSlugConflict(error: unknown): boolean {
  return getOnboardingErrorMessage(error, "")
    .toLowerCase()
    .includes("organisation url is already in use");
}

function makeUniqueOrganizationSlug(slug: string): string {
  return `${slug}-${crypto.randomUUID().slice(0, 8)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getPayloadMessage(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  if (!isRecord(value)) {
    return null;
  }

  if (typeof value.message === "string" && value.message.trim()) {
    return value.message;
  }

  if (
    Array.isArray(value.message) &&
    value.message.every((item) => typeof item === "string")
  ) {
    const message = value.message.join(" ");
    return message.trim() ? message : null;
  }

  return null;
}

export function getOnboardingErrorMessage(
  error: unknown,
  fallback: string,
): string {
  const responseData =
    isRecord(error) && isRecord(error.response)
      ? error.response.data
      : undefined;
  const message =
    getPayloadMessage(responseData) ??
    (isRecord(error) ? getPayloadMessage(error.body) : null) ??
    (isRecord(error) ? getPayloadMessage(error.error) : null) ??
    (isRecord(error) ? getPayloadMessage(error.cause) : null) ??
    getPayloadMessage(error) ??
    (isRecord(error) && typeof error.statusText === "string"
      ? error.statusText
      : null);

  if (message) {
    return formatOnboardingError(message);
  }

  if (error instanceof Error && error.message.trim()) {
    return formatOnboardingError(error.message);
  }

  return fallback;
}

function throwOnAuthError(result: { error?: unknown }) {
  if (result.error) {
    throw result.error;
  }
}

export function useOrganizationOnboarding() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { refetch: refetchSession } = useSession();
  const setupInFlight = useRef(false);
  const completionInFlight = useRef(false);
  const brandColorUpdateInFlight = useRef(false);
  const [organization, setOrganization] =
    useState<OnboardingOrganization | null>(null);
  const [isOrganizationContextConfirmed, setIsOrganizationContextConfirmed] =
    useState(false);
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [isUpdatingBrandColor, setIsUpdatingBrandColor] = useState(false);
  const [brandColorUpdateError, setBrandColorUpdateError] = useState<
    string | null
  >(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  async function setupWorkspace(
    input: CreateOrganizationInput,
    logoFile: File | null,
  ): Promise<OrganizationSetupResult | null> {
    if (setupInFlight.current) {
      return null;
    }

    setupInFlight.current = true;
    setIsSettingUp(true);
    setSetupError(null);
    let setupStage = "organisation creation";
    let confirmedOrganization = organization;

    try {
      if (!confirmedOrganization) {
        let logo: string | undefined;
        if (logoFile) {
          setupStage = "logo upload";
          logo = await uploadOrganizationLogo(logoFile);
        }

        setupStage = "organisation creation";
        let createInput: CreateOrganizationInput = {
          ...input,
          ...(logo ? { logo } : {}),
        };
        let createResult = await createOrganization(createInput);
        if (createResult.error && isOrganizationSlugConflict(createResult.error)) {
          createInput = {
            ...createInput,
            slug: makeUniqueOrganizationSlug(input.slug),
          };
          notifications.info("Organisation URL adjusted", {
            description:
              "That URL was already in use, so a unique URL was generated.",
          });
          createResult = await createOrganization(createInput);
        }
        throwOnAuthError(createResult);

        const created = createResult.data;
        if (
          !created ||
          typeof created.id !== "string" ||
          !created.id ||
          typeof created.name !== "string" ||
          typeof created.slug !== "string"
        ) {
          throw new Error(
            "The organisation creation response did not confirm its ID, name, and URL.",
          );
        }

        confirmedOrganization = {
          id: created.id,
          name: created.name,
          slug: created.slug,
          brandColor: input.brandColor,
        };
        setOrganization(confirmedOrganization);
        notifications.success("Organisation created");
      }

      const organizationToConfirm = confirmedOrganization;
      if (!organizationToConfirm) {
        throw new Error("The organisation could not be created.");
      }

      setupStage = "active organisation activation";
      const activationResult = await setActiveOrganization(
        organizationToConfirm.id,
      );
      throwOnAuthError(activationResult);

      setupStage = "session verification";
      const sessionResult = await getSession();
      if (sessionResult.error) {
        throw sessionResult.error;
      }

      const sessionState = getSessionRoutingState(sessionResult.data);
      if (
        sessionState.status !== "onboarding" ||
        sessionState.session.session.activeOrganizationId !==
          organizationToConfirm.id
      ) {
        throw new Error(
          "The active organisation could not be confirmed. Retry the organisation check.",
        );
      }

      await refetchSession();

      setupStage = "membership verification";
      const membershipResult = await fetchCurrentUserMemberships(
        queryClient,
        sessionState.session.user.id,
      );
      const membership: CurrentUserMembership | undefined =
        membershipResult.memberships.find(
          (item) => item.organizationId === organizationToConfirm.id,
        );

      if (!membership) {
        throw new Error(
          "The new organisation is not present in your confirmed memberships. Retry the organisation check.",
        );
      }

      setIsOrganizationContextConfirmed(true);
      notifications.success("Organisation setup confirmed");
      return { organization: organizationToConfirm, contextConfirmed: true };
    } catch (error) {
      const message = `${setupStage}: ${getOnboardingErrorMessage(error, "organisation setup could not be completed.")}`;
      setSetupError(message);
      notifications.error("Organisation setup failed", {
        description: message,
      });
      return confirmedOrganization
        ? { organization: confirmedOrganization, contextConfirmed: false }
        : null;
    } finally {
      setupInFlight.current = false;
      setIsSettingUp(false);
    }
  }

  async function saveOrganizationBrandColor(brandColor: string): Promise<void> {
    if (!organization) {
      const message = "Create the organisation before saving its colour.";
      setBrandColorUpdateError(message);
      notifications.error("Organisation colour not saved", {
        description: message,
      });
      return;
    }

    if (!isOrganizationContextConfirmed) {
      const message =
        "Confirm the active organisation before updating its colour.";
      setBrandColorUpdateError(message);
      notifications.error("Organisation colour not saved", {
        description: message,
      });
      return;
    }

    if (brandColorUpdateInFlight.current) {
      return;
    }

    brandColorUpdateInFlight.current = true;
    setIsUpdatingBrandColor(true);
    setBrandColorUpdateError(null);

    try {
      await updateOrganizationBrandColorRequest(organization.id, brandColor);
      setOrganization((current) =>
        current ? { ...current, brandColor } : current,
      );
      notifications.success("Organisation colour saved");
    } catch (error) {
      const message = getOnboardingErrorMessage(
        error,
        "The organisation colour could not be saved. Try again.",
      );
      setBrandColorUpdateError(message);
      notifications.error("Organisation colour could not be saved", {
        description: message,
      });
    } finally {
      brandColorUpdateInFlight.current = false;
      setIsUpdatingBrandColor(false);
    }
  }

  async function sendInvitation(input: {
    email: string;
    role: OrganizationInviteRole;
  }): Promise<void> {
    try {
      const result = await inviteOrganizationMember(input);
      throwOnAuthError(result);
      notifications.success("Invitation sent", {
        description: input.email,
      });
    } catch (error) {
      const message = getOnboardingErrorMessage(
        error,
        "This invitation could not be sent.",
      );
      notifications.error("Invitation failed", {
        description: `${input.email}: ${message}`,
      });
      throw new Error(message);
    }
  }

  async function finishOnboarding(): Promise<void> {
    if (completionInFlight.current) {
      return;
    }

    if (!organization || !isOrganizationContextConfirmed) {
      const message = organization
        ? "Confirm the active organisation before finishing onboarding."
        : "Create and confirm an organisation before finishing onboarding.";
      setCompletionError(message);
      notifications.error("Onboarding cannot be completed", {
        description: message,
      });
      return;
    }

    completionInFlight.current = true;
    setIsCompleting(true);
    setCompletionError(null);

    try {
      await completeUserOnboarding();

      const sessionResult = await getSession();
      if (sessionResult.error) {
        throw sessionResult.error;
      }

      const sessionState = getSessionRoutingState(sessionResult.data);
      if (
        sessionState.status !== "onboarded" ||
        sessionState.session.session.activeOrganizationId !== organization.id
      ) {
        throw new Error(
          "Onboarding completed, but the refreshed session could not confirm your organisation.",
        );
      }

      await refetchSession();
      notifications.success("Onboarding complete", {
        description: "Your organisation is ready.",
      });
      router.replace("/dashboard");
    } catch (error) {
      const message = getOnboardingErrorMessage(
        error,
        "Onboarding could not be confirmed. Retry to finish setup.",
      );
      setCompletionError(message);
      notifications.error("Onboarding could not be completed", {
        description: message,
      });
    } finally {
      completionInFlight.current = false;
      setIsCompleting(false);
    }
  }

  return {
    organization,
    isOrganizationContextConfirmed,
    isSettingUp,
    setupError,
    setupWorkspace,
    isUpdatingBrandColor,
    brandColorUpdateError,
    saveOrganizationBrandColor,
    isCompleting,
    completionError,
    finishOnboarding,
    sendInvitation,
  };
}
