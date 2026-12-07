"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";

import Spinner08 from "@/components/shadcn-studio/spinner/spinner-08";
import { getSessionRoutingState } from "@/features/auth/services/auth.service";
import { useSession } from "@/features/auth/hooks/use-session";
import { useCurrentUserMemberships } from "@/features/workspace-access/hooks/use-current-user-memberships";
import { notifications } from "@/lib/notifications";

type AccessGuardProps = {
  children: ReactNode;
  mode: "workspace" | "onboarding";
};

const sessionErrorNotificationIds = new WeakMap<Error, number>();
let nextSessionErrorNotificationId = 0;

function getSessionErrorMessage(error: unknown): string | null {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return null;
}

function getMembershipErrorMessage(error: unknown): string | null {
  if (!isAxiosError(error)) {
    return null;
  }

  const data: unknown = error.response?.data;
  if (
    typeof data !== "object" ||
    data === null ||
    !("message" in data) ||
    typeof data.message !== "string" ||
    !data.message.trim()
  ) {
    return null;
  }

  return data.message;
}

function getSessionErrorNotificationId(error: Error): string {
  let notificationId = sessionErrorNotificationIds.get(error);
  if (notificationId === undefined) {
    notificationId = ++nextSessionErrorNotificationId;
    sessionErrorNotificationIds.set(error, notificationId);
  }

  return `access-session-error-${notificationId}`;
}

function AccessRetry({
  label,
  message,
  onClick,
}: {
  label: string;
  message?: string;
  onClick: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center text-foreground">
      {message ? (
        <p className="max-w-md text-sm text-foreground/70" role="status">
          {message}
        </p>
      ) : null}
      <button
        className="rounded-lg px-4 py-2 text-sm font-medium text-foreground/80 outline-none transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2"
        type="button"
        onClick={onClick}
      >
        {label}
      </button>
    </main>
  );
}

function WorkspaceMembershipGate({
  children,
  userId,
  activeOrganizationId,
  onRetryAccess,
}: {
  children: ReactNode;
  userId: string;
  activeOrganizationId: string | null;
  onRetryAccess: () => void;
}) {
  const {
    state,
    retry,
    dataUpdatedAt,
    errorUpdatedAt,
  } = useCurrentUserMemberships(userId, Boolean(userId));
  const membershipSuccessMessage =
    state.status === "success" ? state.message : null;
  const membershipError =
    state.status === "error" ? state.error : null;
  const membershipErrorMessage =
    getMembershipErrorMessage(membershipError);
  const retryWorkspaceAccess = () => {
    retry();
    onRetryAccess();
  };

  useEffect(() => {
    if (!membershipSuccessMessage?.trim()) {
      return;
    }

    notifications.success(membershipSuccessMessage, {
      id: `workspace-membership-success-${userId}-${dataUpdatedAt}`,
    });
  }, [dataUpdatedAt, membershipSuccessMessage, userId]);

  useEffect(() => {
    if (!membershipErrorMessage) {
      return;
    }

    notifications.error(membershipErrorMessage, {
      id: `workspace-membership-error-${userId}-${errorUpdatedAt}`,
    });
  }, [errorUpdatedAt, membershipErrorMessage, userId]);

  if (state.status === "idle" || state.status === "loading") {
    return <Spinner08 />;
  }

  if (state.status === "error") {
    return (
      <AccessRetry label="Retry membership check" onClick={retry} />
    );
  }

  if (state.memberships.length === 0) {
    return (
      <AccessRetry
        label="Retry membership check"
        message="This account is marked onboarded, but no organization membership was found."
        onClick={retry}
      />
    );
  }

  if (
    !activeOrganizationId ||
    !state.memberships.some(
      (membership) => membership.organizationId === activeOrganizationId,
    )
  ) {
    return (
      <AccessRetry
        label="Retry workspace check"
        message="An active organization could not be confirmed for this account. Workspace access remains blocked."
        onClick={retryWorkspaceAccess}
      />
    );
  }

  return children;
}

export function AccessGuard({ children, mode }: AccessGuardProps) {
  const router = useRouter();
  const {
    data: session,
    isPending,
    isRefetching,
    error,
    refetch,
  } = useSession();
  const sessionRouting = getSessionRoutingState(session);
  const [isForegroundRevalidating, setIsForegroundRevalidating] =
    useState(false);
  const [foregroundRevalidationFailed, setForegroundRevalidationFailed] =
    useState(false);
  const [foregroundRevalidationError, setForegroundRevalidationError] =
    useState<unknown>(null);
  const revalidationInFlight = useRef(false);
  const isMounted = useRef(false);

  const revalidateSession = useCallback(() => {
    if (revalidationInFlight.current) {
      return;
    }

    revalidationInFlight.current = true;
    setIsForegroundRevalidating(true);
    setForegroundRevalidationFailed(false);
    setForegroundRevalidationError(null);

    void Promise.resolve()
      .then(() => refetch())
      .then(
        () => {
          if (isMounted.current) {
            setForegroundRevalidationFailed(false);
            setForegroundRevalidationError(null);
          }
        },
        (revalidationError: unknown) => {
          if (isMounted.current) {
            setForegroundRevalidationFailed(true);
            setForegroundRevalidationError(revalidationError);
          }
        },
      )
      .finally(() => {
        revalidationInFlight.current = false;
        if (isMounted.current) {
          setIsForegroundRevalidating(false);
        }
      });
  }, [refetch]);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        revalidateSession();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [revalidateSession]);

  const isSessionPending =
    isPending || isRefetching || isForegroundRevalidating;
  const hasSessionError = Boolean(error) || foregroundRevalidationFailed;
  const sessionError = foregroundRevalidationError ?? error;
  const sessionErrorMessage = getSessionErrorMessage(sessionError);

  useEffect(() => {
    if (
      !hasSessionError ||
      !sessionErrorMessage ||
      !(sessionError instanceof Error)
    ) {
      return;
    }

    notifications.error(sessionErrorMessage, {
      id: getSessionErrorNotificationId(sessionError),
    });
  }, [hasSessionError, sessionError, sessionErrorMessage]);

  useEffect(() => {
    if (isSessionPending || hasSessionError) {
      return;
    }

    if (sessionRouting.status === "unauthenticated") {
      const requestedPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      router.replace(`/sign-in?next=${encodeURIComponent(requestedPath)}`);
      return;
    }

    if (sessionRouting.status === "unverified") {
      router.replace("/verify-email");
      return;
    }

    if (sessionRouting.status === "onboarding" && mode === "workspace") {
      router.replace("/onboarding");
      return;
    }

    if (sessionRouting.status === "onboarded" && mode === "onboarding") {
      router.replace("/dashboard");
    }
  }, [hasSessionError, isSessionPending, mode, router, sessionRouting.status]);

  if (isSessionPending) {
    return <Spinner08 />;
  }

  if (hasSessionError) {
    return (
      <AccessRetry label="Retry session check" onClick={revalidateSession} />
    );
  }

  if (sessionRouting.status === "invalid") {
    return (
      <AccessRetry label="Retry session check" onClick={revalidateSession} />
    );
  }

  if (
    sessionRouting.status === "unauthenticated" ||
    sessionRouting.status === "unverified" ||
    (sessionRouting.status === "onboarding" && mode === "workspace") ||
    (sessionRouting.status === "onboarded" && mode === "onboarding")
  ) {
    return <Spinner08 />;
  }

  if (mode === "onboarding" && sessionRouting.status === "onboarding") {
    return children;
  }

  if (sessionRouting.status !== "onboarded") {
    return (
      <AccessRetry label="Retry session check" onClick={revalidateSession} />
    );
  }

  const retryWorkspaceAccess = () => {
    revalidateSession();
  };

  return (
    <WorkspaceMembershipGate
      userId={sessionRouting.session.user.id}
      activeOrganizationId={
        sessionRouting.session.session.activeOrganizationId
      }
      onRetryAccess={retryWorkspaceAccess}
    >
      {children}
    </WorkspaceMembershipGate>
  );
}
