import { Suspense, type ReactNode } from "react";

import { SessionGuard } from "@/components/auth/session-guard";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <SessionGuard mode="auth">{children}</SessionGuard>
    </Suspense>
  );
}
