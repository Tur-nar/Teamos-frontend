"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { useSignOut } from "@/features/auth/hooks/use-auth-actions";
import { useSession } from "@/features/auth/hooks/use-session";
import { notifications } from "@/lib/notifications";

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.trim()
  ) {
    return error.message;
  }

  return "Sign-out could not be completed.";
}

export function SignOutControl() {
  const router = useRouter();
  const signOut = useSignOut();
  const session = useSession();
  const handledSignOutResult = useRef(false);

  useEffect(() => {
    if (
      signOut.isPending ||
      session.isPending ||
      session.isRefetching ||
      !signOut.isSuccess ||
      handledSignOutResult.current
    ) {
      return;
    }

    handledSignOutResult.current = true;

    if (session.error) {
      return;
    }

    if (session.data === null) {
      router.replace("/sign-in");
      return;
    }

    notifications.error("Sign-out could not be confirmed", {
      description: "The session is still active. Please try again.",
    });
  }, [
    router,
    session.data,
    session.error,
    session.isPending,
    session.isRefetching,
    signOut.isPending,
    signOut.isSuccess,
  ]);

  async function handleSignOut() {
    handledSignOutResult.current = false;

    try {
      await signOut.mutateAsync();
    } catch (error) {
      handledSignOutResult.current = true;
      notifications.error("Sign-out failed", {
        description: getErrorMessage(error),
      });
    }
  }

  const isPending =
    signOut.isPending || session.isRefetching;

  return (
    <button
      className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      type="button"
      onClick={handleSignOut}
      disabled={isPending}
      aria-busy={isPending}
    >
      {isPending ? "Signing out..." : "Sign out"}
    </button>
  );
}
