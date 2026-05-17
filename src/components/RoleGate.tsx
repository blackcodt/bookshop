import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";

export function RoleGate({
  allow,
  children,
}: {
  allow: Array<"admin" | "management" | "staff">;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.navigate({ to: "/auth" });
      return;
    }
    if (!allow.includes(user.role)) {
      router.navigate({ to: "/dashboard" });
    }
  }, [user, loading, allow, router]);
  if (loading || !user) return <div className="p-8 text-center text-muted-foreground">Loading…</div>;
  if (!allow.includes(user.role)) return null;
  return <>{children}</>;
}
