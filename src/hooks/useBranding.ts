import { useEffect, useState } from "react";
import { useSupabaseClient } from "@/lib/supabase-browser";
import { cacheGet, cacheSet } from "@/lib/offline-cache";

export interface IntroSlide {
  image_url: string | null;
  title: string;
  body: string;
}
export interface Branding {
  app_icon_url: string | null;
  app_name: string;
}

const DEFAULT_BRANDING: Branding = { app_icon_url: null, app_name: "Skyline" };

export function useBranding() {
  const supabase = useSupabaseClient();
  const [branding, setBranding] = useState<Branding>(
    () => cacheGet<Branding>("branding") || DEFAULT_BRANDING,
  );
  const [slides, setSlides] = useState<IntroSlide[]>(
    () => cacheGet<IntroSlide[]>("intro_slides") || [],
  );

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("settings")
      .select("key,value")
      .in("key", ["branding", "intro_slides"])
      .then(({ data }) => {
        for (const row of data ?? []) {
          if (row.key === "branding" && row.value) {
            const b = { ...DEFAULT_BRANDING, ...(row.value as any) };
            setBranding(b);
            cacheSet("branding", b);
          }
          if (row.key === "intro_slides" && Array.isArray(row.value)) {
            setSlides(row.value as unknown as IntroSlide[]);
            cacheSet("intro_slides", row.value);
          }
        }
      });
  }, [supabase]);

  return { branding, slides };
}
