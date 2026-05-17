import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/loading")({
  component: Loading,
});

function Loading() {
  const router = useRouter();
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const start = Date.now();
    // Probe network speed to vary duration (2-3s)
    const probe = fetch("/favicon.ico", { cache: "no-store" })
      .then(() => Date.now() - start)
      .catch(() => 3000);
    let duration = 2500;
    probe.then((ms) => {
      duration = Math.min(3000, Math.max(2000, 1500 + ms * 2));
    });
    const i = setInterval(() => {
      const elapsed = Date.now() - start;
      setProgress(Math.min(100, (elapsed / duration) * 100));
      if (elapsed >= duration) {
        clearInterval(i);
        router.navigate({ to: "/dashboard" });
      }
    }, 50);
    return () => clearInterval(i);
  }, [router]);
  return (
    <div className="min-h-screen grid place-items-center bg-background">
      <div className="flex flex-col items-center gap-6">
        <div className="h-16 w-16 rounded-2xl bg-primary text-primary-foreground grid place-items-center text-2xl font-bold animate-pulse">
          S
        </div>
        <div className="h-1.5 w-48 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="text-xs text-muted-foreground">Loading your shop…</p>
      </div>
    </div>
  );
}
