import type { MetadataRoute } from "next";

// Installable app + Web Share Target: after install on Android Chrome, Okidesk appears in the phone's share sheet.
// Colours match the design tokens: theme = --accent (#b5e8b0), background = --bg (#ffffff).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Okidesk",
    short_name: "Okidesk",
    description: "Timetable, deadlines, briefs, files and journals for university students.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#b5e8b0",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: {
      action: "/api/share-target",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "file", accept: ["*/*"] }] as never,
      },
    },
  };
}
