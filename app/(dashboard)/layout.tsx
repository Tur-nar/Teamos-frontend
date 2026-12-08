import { Suspense, type ReactNode } from "react";

import { SessionGuard } from "@/components/auth/session-guard";
import { SessionLoader } from "@/components/common/session-loader";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<SessionLoader label="Loading your workspace..." />}>
      <SessionGuard mode="dashboard">{children}</SessionGuard>
    </Suspense>
  );
}
