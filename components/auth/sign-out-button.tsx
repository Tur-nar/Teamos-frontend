"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { AUTH_ROUTES } from "@/constants/routes";
import { useSignOut } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const router = useRouter();
  const { mutate: signOut, isPending } = useSignOut();

  function handleSignOut() {
    signOut(undefined, {
      onSuccess: () => {
        toast.success("Signed out successfully");
        router.replace(AUTH_ROUTES.SIGN_IN);
      },
      onError: (error: Error) => {
        toast.error("Sign-out failed", {
          description: error.message || "Sign-out could not be completed.",
        });
      },
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleSignOut}
      disabled={isPending}
      aria-busy={isPending}
    >
      {isPending ? "Signing out..." : "Sign out"}
    </Button>
  );
}
