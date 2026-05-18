import { useEffect, useState, useCallback } from "react";
import { getSupabase } from "@/lib/supabase-browser";
import {
  getOfflineSession,
  setOfflineSession,
  type OfflineSession,
} from "@/lib/offline-cache";

export interface AppUser {
  userId: string;
  email: string;
  displayName: string;
  role: "admin" | "management" | "staff";
  offline: boolean;
}

export function useAuth() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadFromSupabase = useCallback(async (session: any) => {
    if (!session?.user) {
      setUser(null);
      return;
    }
    const uid = session.user.id;
    let profile: any = null;
    let roles: any[] | null = null;
    try {
      const supabase = await getSupabase();
      const results = await Promise.all([
        supabase.from("profiles").select("display_name").eq("id", uid).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", uid),
      ]);
      profile = results[0].data;
      roles = results[1].data;
    } catch {
      roles = [];
    }
    const roleSet = new Set((roles ?? []).map((r: any) => r.role));
    const role: "admin" | "management" | "staff" = roleSet.has("admin")
      ? "admin"
      : roleSet.has("management")
        ? "management"
        : "staff";
    setUser({
      userId: uid,
      email: session.user.email ?? "",
      displayName: profile?.display_name || session.user.email?.split("@")[0] || "User",
      role,
      offline: false,
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | undefined;

    getSupabase().then((supabase) => {
      if (!mounted) return;
      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!mounted) return;
        if (session) {
          setOfflineSession(null);
          loadFromSupabase(session);
        } else {
          const off = getOfflineSession();
          if (off) {
            setUser({ ...off, offline: true });
          } else {
            setUser(null);
          }
        }
      });
      unsubscribe = () => sub.subscription.unsubscribe();

      supabase.auth.getSession().then(({ data }) => {
        if (!mounted) return;
        if (data.session) {
          loadFromSupabase(data.session).finally(() => setLoading(false));
        } else {
          const off = getOfflineSession();
          if (off) setUser({ ...off, offline: true });
          setLoading(false);
        }
      });
    }).catch(() => {
      if (!mounted) return;
      const off = getOfflineSession();
      if (off) setUser({ ...off, offline: true });
      else setUser(null);
      setLoading(false);
    });
    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [loadFromSupabase]);

  const signOut = useCallback(async () => {
    const supabase = await getSupabase();
    await supabase.auth.signOut();
    setOfflineSession(null);
    setUser(null);
  }, []);

  const signInOffline = useCallback((s: OfflineSession) => {
    setOfflineSession(s);
    setUser({ ...s, offline: true });
  }, []);

  return { user, loading, signOut, signInOffline };
}
