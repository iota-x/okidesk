"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { accentVars } from "@/lib/theme";
import type { Theme } from "@/lib/types";

type Ctx = { theme: Theme; accent: string; setTheme: (t: Theme) => void; setAccent: (a: string) => void };
const ThemeCtx = createContext<Ctx | null>(null);

function apply(theme: Theme, accent: string) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  const vars = accentVars(accent, dark);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  try {
    localStorage.setItem("oki-theme", theme);
    localStorage.setItem("oki-accent-vars-" + (dark ? "d" : "l"), JSON.stringify(vars));
  } catch {}
}

export function ThemeProvider({ initialTheme, initialAccent, children }: { initialTheme: Theme; initialAccent: string; children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const [accent, setAccentState] = useState(initialAccent);

  useEffect(() => {
    apply(theme, accent);
    if (theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply("system", accent);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme, accent]);

  // Server renders dates in the student's time zone: remember it in a cookie.
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!document.cookie.includes("tz=" + encodeURIComponent(tz))) {
      document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
    }
  }, []);

  const setTheme = useCallback((t: Theme) => setThemeState(t), []);
  const setAccent = useCallback((a: string) => setAccentState(a), []);
  return <ThemeCtx.Provider value={{ theme, accent, setTheme, setAccent }}>{children}</ThemeCtx.Provider>;
}

export function useTheme() {
  const c = useContext(ThemeCtx);
  if (!c) throw new Error("useTheme outside ThemeProvider");
  return c;
}
