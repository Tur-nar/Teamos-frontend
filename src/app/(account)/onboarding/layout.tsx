import type { ReactNode } from "react";

import { AccessGuard } from "@/features/workspace-access/components/access-guard";

export default function OnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AccessGuard mode="onboarding">{children}</AccessGuard>;
}
