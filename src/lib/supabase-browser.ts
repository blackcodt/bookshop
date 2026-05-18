import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

let cachedClient: SupabaseClient<Database> | null = null;

export async function getSupabase() {
  if (!cachedClient) {
    const mod = await import("@/integrations/supabase/client");
    cachedClient = mod.supabase;
  }
  return cachedClient;
}

export function useSupabaseClient() {
  const [client, setClient] = useState<SupabaseClient<Database> | null>(null);

  useEffect(() => {
    let mounted = true;
    getSupabase().then((supabase) => {
      if (mounted) setClient(supabase);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return client;
}