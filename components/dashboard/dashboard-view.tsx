"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { useSession } from "@/hooks/use-auth";
import {
  useListOrganizations,
  useSetActiveOrganization,
} from "@/hooks/use-organization";
import { getActiveOrganizationId } from "@/lib/auth/auth-client";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { SessionLoader } from "@/components/common/session-loader";
import { OrgPicker } from "@/components/dashboard/org-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function DashboardView() {
  const {
    data: session,
    isPending: isSessionPending,
    isError: isSessionError,
    refetch: refetchSession,
  } = useSession();
  const {
    data: orgs = [],
    isPending: isOrgsPending,
    isError: isOrgsError,
    refetch: refetchOrgs,
  } = useListOrganizations();
  const { mutate: setActiveOrganization, isPending: isActivating } =
    useSetActiveOrganization();

  const [isSwitchingOrg, setIsSwitchingOrg] = useState(false);
  const autoActivateAttempted = useRef(false);

  const activeOrgId = getActiveOrganizationId(session);
  const activeOrg = orgs.find((org) => org.id === activeOrgId) ?? null;

  useEffect(() => {
    if (
      isSessionPending ||
      isOrgsPending ||
      activeOrg ||
      orgs.length !== 1 ||
      autoActivateAttempted.current
    ) {
      return;
    }

    autoActivateAttempted.current = true;
    setActiveOrganization(
      { organizationId: orgs[0].id },
      {
        onError: (error: Error) => {
          toast.error("Could not activate workspace", {
            description: error.message,
          });
        },
      },
    );
  }, [
    activeOrg,
    isOrgsPending,
    isSessionPending,
    orgs,
    setActiveOrganization,
  ]);

  if (isSessionPending || isOrgsPending || (orgs.length === 1 && !activeOrg && isActivating)) {
    return <SessionLoader label="Loading your workspace..." />;
  }

  if (isSessionError || isOrgsError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
        <p className="max-w-md text-sm text-muted-foreground" role="alert">
          Could not confirm your workspace session.
        </p>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void refetchSession();
              void refetchOrgs();
            }}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Retry
          </Button>
          <SignOutButton />
        </div>
      </main>
    );
  }

  if (!activeOrg || isSwitchingOrg) {
    return (
      <OrgPicker
        orgs={orgs}
        onSelected={() => setIsSwitchingOrg(false)}
      />
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-6 py-12 text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Building2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {activeOrg.name}
            </h1>
            <p className="font-mono text-xs text-muted-foreground">
              {activeOrg.slug}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {orgs.length > 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsSwitchingOrg(true)}
            >
              Switch workspace
            </Button>
          ) : null}
          <SignOutButton />
        </div>
      </header>

      <Card>
        <CardContent className="p-6">
          <p className="text-sm text-muted-foreground">
            Signed in as{" "}
            <span className="font-medium text-foreground">
              {session?.user?.email}
            </span>{" "}
            in workspace{" "}
            <span className="font-medium text-foreground">{activeOrg.name}</span>.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
