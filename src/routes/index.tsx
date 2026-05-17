import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { isFirstRun } from "@/lib/offline-cache";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const router = useRouter();
  const { user, loading } = useAuth();
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isFirstRun()) {
      router.navigate({ to: "/intro" });
      return;
    }
    if (loading) return;
    router.navigate({ to: user ? "/dashboard" : "/auth" });
  }, [loading, user, router]);
  return (
    <div className="min-h-screen grid place-items-center bg-background">
      <div className="text-sm text-muted-foreground">Loading…</div>
    </div>
  );
}
