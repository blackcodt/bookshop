import { useEffect, useState } from "react";
import { useSupabaseClient } from "@/lib/supabase-browser";
import { cacheGet, cacheSet } from "@/lib/offline-cache";

export type ThemePreset = "default" | "emerald" | "midnight" | "sunset" | "rose" | "mono";
export type ThemeMode = "light" | "dark";
export interface Theme { preset: ThemePreset; mode: ThemeMode }

export const THEME_PRESETS: Record<ThemePreset, {
  label: string;
  swatch: string;
  light: Record<string, string>;
  dark: Record<string, string>;
}> = {
  default: {
    label: "Default Slate",
    swatch: "#1e293b",
    light: { "--primary": "oklch(0.208 0.042 265.755)", "--accent": "oklch(0.968 0.007 247.896)", "--ring": "oklch(0.208 0.042 265.755)" },
    dark:  { "--primary": "oklch(0.929 0.013 255.508)", "--accent": "oklch(0.279 0.041 260.031)", "--ring": "oklch(0.929 0.013 255.508)" },
  },
  emerald: {
    label: "Emerald",
    swatch: "#10b981",
    light: { "--primary": "oklch(0.55 0.15 160)", "--accent": "oklch(0.95 0.04 160)", "--ring": "oklch(0.55 0.15 160)" },
    dark:  { "--primary": "oklch(0.78 0.16 160)", "--accent": "oklch(0.30 0.06 160)", "--ring": "oklch(0.78 0.16 160)" },
  },
  midnight: {
    label: "Midnight Indigo",
    swatch: "#4f46e5",
    light: { "--primary": "oklch(0.50 0.20 275)", "--accent": "oklch(0.95 0.04 275)", "--ring": "oklch(0.50 0.20 275)" },
    dark:  { "--primary": "oklch(0.78 0.18 275)", "--accent": "oklch(0.30 0.08 275)", "--ring": "oklch(0.78 0.18 275)" },
  },
  sunset: {
    label: "Sunset",
    swatch: "#ef4444",
    light: { "--primary": "oklch(0.62 0.21 30)", "--accent": "oklch(0.95 0.04 30)", "--ring": "oklch(0.62 0.21 30)" },
    dark:  { "--primary": "oklch(0.78 0.18 30)", "--accent": "oklch(0.32 0.08 30)", "--ring": "oklch(0.78 0.18 30)" },
  },
  rose: {
    label: "Rose Gold",
    swatch: "#e11d48",
    light: { "--primary": "oklch(0.60 0.22 0)", "--accent": "oklch(0.95 0.04 0)", "--ring": "oklch(0.60 0.22 0)" },
    dark:  { "--primary": "oklch(0.78 0.18 0)", "--accent": "oklch(0.32 0.08 0)", "--ring": "oklch(0.78 0.18 0)" },
  },
  mono: {
    label: "Mono",
    swatch: "#111111",
    light: { "--primary": "oklch(0.15 0 0)", "--accent": "oklch(0.95 0 0)", "--ring": "oklch(0.15 0 0)" },
    dark:  { "--primary": "oklch(0.95 0 0)", "--accent": "oklch(0.25 0 0)", "--ring": "oklch(0.95 0 0)" },
  },
};

const DEFAULT_THEME: Theme = { preset: "default", mode: "light" };

export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.classList.toggle("dark", theme.mode === "dark");
  const preset = THEME_PRESETS[theme.preset] ?? THEME_PRESETS.default;
  const vars = theme.mode === "dark" ? preset.dark : preset.light;
  for (const [k, v] of Object.entries(vars)) html.style.setProperty(k, v);
}

export function useTheme() {
  const supabase = useSupabaseClient();
  const [theme, setThemeState] = useState<Theme>(
    () => cacheGet<Theme>("theme") || DEFAULT_THEME,
  );

  useEffect(() => { applyTheme(theme); }, [theme]);

  useEffect(() => {
    if (!supabase) return;
    supabase.from("settings").select("value").eq("key", "theme").maybeSingle().then(({ data }) => {
      if (data?.value) {
        const t = { ...DEFAULT_THEME, ...(data.value as any) } as Theme;
        setThemeState(t);
        cacheSet("theme", t);
      }
    });
  }, [supabase]);

  const setTheme = (t: Theme) => {
    setThemeState(t);
    cacheSet("theme", t);
  };

  return { theme, setTheme };
}
