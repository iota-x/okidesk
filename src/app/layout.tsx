import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { themeBootScript } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  title: { default: "Okidesk", template: "%s · Okidesk" },
  description: "Your timetable, deadlines, briefs, files, journals and submissions in one place, with an assistant that knows your term.",
  applicationName: "Okidesk",
  appleWebApp: { capable: true, title: "Okidesk" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121513" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
