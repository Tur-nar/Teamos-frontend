"use client";

export default function WorkspaceError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-foreground">
      <section className="w-full max-w-lg rounded-2xl border border-foreground/10 bg-background p-8 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">
          Workspace could not be loaded
        </h1>
        <p className="mt-3 text-sm leading-6 text-foreground/70" role="alert">
          The page encountered an unexpected error. Protected content remains
          hidden.
        </p>
        <button
          className="mt-6 rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2"
          type="button"
          onClick={retry}
        >
          Try again
        </button>
      </section>
    </main>
  );
}
