import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import {
  cacheCredential,
  verifyOfflineCredential,
  setOfflineSession,
  getCachedCredentialByEmail,
} from "@/lib/offline-cache";
import { useOnline } from "@/hooks/useOnline";

export const Route = createFileRoute("/auth")({
  component: Auth,
});

function Auth() {
  const router = useRouter();
  const online = useOnline();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);
  const [mode, setMode] = useState<"login" | "bootstrap">("login");

  useEffect(() => {
    if (!online) {
      setHasAdmin(true);
      return;
    }
    getSupabase().then((supabase) => {
      supabase.rpc("has_any_admin").then(({ data, error }) => {
        if (error) {
          setHasAdmin(true);
          return;
        }
        setHasAdmin(!!data);
        if (!data) {
          setMode("bootstrap");
          setEmail("nasir@skyline.local");
          setPassword("09032125761");
        }
      });
    });
  }, [online]);

  useEffect(() => {
    if (!online) return;
    getSupabase().then((supabase) => {
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) router.navigate({ to: "/loading" });
      });
    });
  }, [online, router]);

  async function fetchRoleAndDisplayName(userId: string, fallbackEmail: string) {
    const supabase = await getSupabase();
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
    ]);
    const set = new Set((roles ?? []).map((r: any) => r.role));
    const role: "admin" | "management" | "staff" = set.has("admin")
      ? "admin"
      : set.has("management")
        ? "management"
        : "staff";
    return {
      displayName: profile?.display_name || fallbackEmail.split("@")[0],
      role,
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = online ? await getSupabase() : null;
      if (!online) {
        const c = await verifyOfflineCredential(email, password);
        if (!c) {
          setError("Offline login failed. No matching cached credential.");
          return;
        }
        setOfflineSession({
          userId: c.userId,
          email: c.email,
          displayName: c.displayName,
          role: c.role,
          startedAt: Date.now(),
        });
        toast.success("Signed in offline");
        router.navigate({ to: "/loading" });
        return;
      }

      if (mode === "bootstrap") {
        const { data, error: e1 } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: { display_name: "Nasir Shehu Hicut" },
          },
        });
        if (e1) throw e1;
        // Try immediate sign-in (works if email confirmation is disabled)
        const { data: signedIn, error: e2 } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (e2) {
          toast.success("Admin created. Please check your email to confirm.");
          return;
        }
        const uid = signedIn.user!.id;
        const info = await fetchRoleAndDisplayName(uid, email);
        await cacheCredential({
          userId: uid,
          email,
          password,
          displayName: info.displayName,
          role: info.role,
        });
        toast.success("Welcome, admin!");
        router.navigate({ to: "/loading" });
        return;
      }

      const { data, error: e1 } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (e1) throw e1;
      const uid = data.user!.id;
      const info = await fetchRoleAndDisplayName(uid, email);
      await cacheCredential({
        userId: uid,
        email,
        password,
        displayName: info.displayName,
        role: info.role,
      });
      toast.success(`Welcome, ${info.displayName}`);
      router.navigate({ to: "/loading" });
    } catch (err: any) {
      setError(err.message || "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="pt-10 pb-6 flex flex-col items-center gap-3">
        <div className="h-16 w-16 rounded-2xl bg-primary text-primary-foreground grid place-items-center text-2xl font-bold shadow">
          S
        </div>
        <div className="text-center">
          <h1 className="text-xl font-bold">Skyline Records Book</h1>
          <p className="text-xs text-muted-foreground">
            {online ? "Online" : "Offline mode — cached login only"}
          </p>
        </div>
      </div>
      <form
        onSubmit={handleSubmit}
        className="px-6 max-w-sm mx-auto w-full space-y-4 flex-1"
      >
        {mode === "bootstrap" && (
          <Alert>
            <AlertDescription>
              No admin yet. The first account becomes the high admin. Default seed shown
              below — change after sign-in.
            </AlertDescription>
          </Alert>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email (or staff email)</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
          <Button type="submit" disabled={loading || (online && hasAdmin === null)} className="w-full">
          {loading
            ? "Please wait…"
            : mode === "bootstrap"
              ? "Create admin & sign in"
              : "Sign in"}
        </Button>
        {!online && (
          <p className="text-xs text-muted-foreground text-center">
            You're offline. You can sign in if you've previously signed in on this device.
          </p>
        )}
      </form>
    </div>
  );
}
