import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";

function Spinner08() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground"
      aria-busy="true"
    >
      <Card className="w-full max-w-xs bg-background/80 backdrop-blur-xs">
        <CardContent className="flex flex-col items-center justify-center gap-3 p-6">
          <Spinner
            className="size-6 opacity-60 motion-reduce:animate-none"
            aria-label="Checking access"
          />
          <p className="text-sm font-medium text-muted-foreground">
            Checking your access...
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

export default Spinner08;
