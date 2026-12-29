"use client";

import { Building2, ChevronRight, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { useSetActiveOrganization } from "@/hooks/use-organization";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Card, CardContent } from "@/components/ui/card";
import type { OrganizationSummary } from "@/types/organization";

type OrgPickerProps = {
  orgs: OrganizationSummary[];
  onSelected?: (org: OrganizationSummary) => void;
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function OrgPicker({ orgs, onSelected }: OrgPickerProps) {
  const { mutate: setActiveOrganization, isPending } =
    useSetActiveOrganization();

  function handleSelect(org: OrganizationSummary) {
    setActiveOrganization(
      { organizationId: org.id },
      {
        onSuccess: () => {
          toast.success(`Switched to ${org.name}`);
          onSelected?.(org);
        },
        onError: (error: Error) => {
          toast.error("Could not activate workspace", {
            description: error.message,
          });
        },
      },
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-12 text-foreground">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <span className="mb-2 inline-flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Building2 className="size-6" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">
            Choose a workspace
          </h1>
          <p className="text-sm text-muted-foreground">
            Select the organisation you want to work in.
          </p>
        </div>

        {orgs.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              No organization memberships were found for this account.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {orgs.map((org) => (
              <button
                key={org.id}
                type="button"
                disabled={isPending}
                onClick={() => handleSelect(org)}
                className="group flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground">
                  {getInitials(org.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{org.name}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {org.slug}
                  </p>
                </div>
                {isPending ? (
                  <LoaderCircle
                    className="size-4 shrink-0 animate-spin text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
                    aria-hidden="true"
                  />
                )}
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-center pt-2">
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}
