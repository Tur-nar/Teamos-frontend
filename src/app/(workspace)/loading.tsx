export default function WorkspaceLoading() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-foreground"
      aria-busy="true"
    >
      <p className="text-sm text-foreground/70" role="status" aria-live="polite">
        Loading workspace...
      </p>
    </main>
  );
}
