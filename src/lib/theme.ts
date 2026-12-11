// Colour palette swatches from Figma screen 35 (Settings → Colour palette).
// Green is the Figma default. Each accent sets the same semantic tokens,
// so "accent" keeps one meaning (primary / active / yours) whatever the colour.

export type AccentName = "indigo" | "teal" | "rose" | "amber" | "green" | "purple" | "sky" | "orange";

type Tokens = {
  accent: string; "accent-line": string; "accent-strong": string; "accent-ink": string;
  "primary-from": string; "primary-to": string; line: string; tint: string; "tint-2": string; onboarding: string;
};

const light: Record<AccentName, Tokens & { swatch: string }> = {
  green:  { swatch: "#b5e8b0", accent: "#b5e8b0", "accent-line": "#9ed99a", "accent-strong": "#5dbb63", "accent-ink": "#1f6b2a", "primary-from": "#cbf2c6", "primary-to": "#a6dfa0", line: "#c5ddce", tint: "#e7f6ec", "tint-2": "#f3fbf5", onboarding: "#e6f5ec" },
  indigo: { swatch: "#b8b5f7", accent: "#c9c7f8", "accent-line": "#aeaaf0", "accent-strong": "#6461d6", "accent-ink": "#3b38a0", "primary-from": "#dcdbfb", "primary-to": "#bdbaf4", line: "#d3d2ea", tint: "#eeeefc", "tint-2": "#f6f6fd", onboarding: "#ececfa" },
  teal:   { swatch: "#9fe3d6", accent: "#b2eadf", "accent-line": "#8fdacb", "accent-strong": "#2fa38c", "accent-ink": "#156b5b", "primary-from": "#c9f2ea", "primary-to": "#a0e2d4", line: "#c4dfd9", tint: "#e5f6f2", "tint-2": "#f2fbf9", onboarding: "#e3f4f0" },
  rose:   { swatch: "#f9b4c0", accent: "#f9c5ce", "accent-line": "#f2a8b6", "accent-strong": "#d9536c", "accent-ink": "#99263c", "primary-from": "#fcdbe1", "primary-to": "#f5b9c5", line: "#ead0d5", tint: "#fcecef", "tint-2": "#fdf5f7", onboarding: "#faeaee" },
  amber:  { swatch: "#fdd99a", accent: "#fde0ad", "accent-line": "#f5cd85", "accent-strong": "#c98a12", "accent-ink": "#7a5200", "primary-from": "#feebc8", "primary-to": "#f9d699", line: "#e8dcc4", tint: "#fdf4e3", "tint-2": "#fefaf1", onboarding: "#fbf2e0" },
  purple: { swatch: "#d9bdf9", accent: "#e1cbfa", "accent-line": "#cfb0f3", "accent-strong": "#9a5ad9", "accent-ink": "#622a9c", "primary-from": "#ecdffc", "primary-to": "#d7bcf6", line: "#ddd0ea", tint: "#f4edfc", "tint-2": "#f9f5fd", onboarding: "#f1eafa" },
  sky:    { swatch: "#a6d8fb", accent: "#bde2fb", "accent-line": "#9ed1f5", "accent-strong": "#2f8fd1", "accent-ink": "#145a8a", "primary-from": "#d3ebfc", "primary-to": "#acd8f7", line: "#c8dcea", tint: "#e8f4fd", "tint-2": "#f3f9fe", onboarding: "#e5f1fb" },
  orange: { swatch: "#fcc29d", accent: "#fdd0b3", "accent-line": "#f8b98f", "accent-strong": "#df7836", "accent-ink": "#8f4210", "primary-from": "#fee0cc", "primary-to": "#f9c4a0", line: "#ead5c7", tint: "#fdf0e7", "tint-2": "#fef7f2", onboarding: "#fbede3" },
};

/** Dark variants: darker fills, brighter strong/ink so contrast holds on #121513. */
function darken(t: Tokens): Tokens {
  const mix = (hex: string, w: number, base = [18, 21, 19]) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * w + base[i] * (1 - w)));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  };
  return {
    accent: mix(t["accent-strong"], 0.38),
    "accent-line": mix(t["accent-strong"], 0.5),
    "accent-strong": mix(t.accent, 0.95, [255, 255, 255]),
    "accent-ink": mix(t.accent, 0.85, [255, 255, 255]),
    "primary-from": mix(t["accent-strong"], 0.5),
    "primary-to": mix(t["accent-strong"], 0.38),
    line: mix(t["accent-strong"], 0.24),
    tint: mix(t["accent-strong"], 0.14),
    "tint-2": mix(t["accent-strong"], 0.09),
    onboarding: mix(t["accent-strong"], 0.1),
  };
}

export const ACCENTS = (Object.keys(light) as AccentName[]).map((k) => ({ name: k, swatch: light[k].swatch }));
export const ACCENT_ORDER: AccentName[] = ["indigo", "teal", "rose", "amber", "green", "purple", "sky", "orange"];

export function isAccent(a: string | null | undefined): a is AccentName {
  return !!a && a in light;
}

export function accentVars(accent: string, dark: boolean): Record<string, string> {
  const base = light[isAccent(accent) ? accent : "green"];
  const { swatch: _s, ...tokens } = base;
  void _s;
  const t = dark ? darken(tokens) : tokens;
  return Object.fromEntries(Object.entries(t).map(([k, v]) => ["--" + k, v]));
}

/** Inline script run before paint: applies theme + accent from localStorage, no flash. */
export const themeBootScript = `(function(){try{var t=localStorage.getItem('oki-theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';var v=localStorage.getItem('oki-accent-vars-'+(d?'d':'l'));if(v){var o=JSON.parse(v);for(var k in o)document.documentElement.style.setProperty(k,o[k]);}}catch(e){}})();`;
