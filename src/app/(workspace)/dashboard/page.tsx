import { SignOutControl } from "@/features/auth/components/sign-out-control";

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12 text-foreground">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <SignOutControl />
      </header>
    </main>
  );
}
