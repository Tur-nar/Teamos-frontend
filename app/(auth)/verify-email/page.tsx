import type { Metadata } from "next";

import { VerifyEmailContent } from "@/components/auth/verify-email-content";

export const metadata: Metadata = {
  title: "Verify email | TeamOS",
};

export default function VerifyEmailPage() {
  return <VerifyEmailContent />;
}
