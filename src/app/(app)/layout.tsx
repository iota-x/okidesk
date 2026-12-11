import { Sidebar } from "@/components/app/sidebar";
import { ThemeProvider } from "@/components/app/theme";
import { ToastProvider } from "@/components/app/toast";
import { getProfile } from "@/lib/data";
import { SubmissionReminders } from "@/components/features/submissions/reminders";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const profile = await getProfile();
  return (
    <ThemeProvider initialTheme={profile.theme} initialAccent={profile.accent === "ink" ? "green" : profile.accent}>
      <ToastProvider>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
          Skip to content
        </a>
        <Sidebar profileIcon={profile.icon} />
        <main id="main" className="ml-[240px] min-h-screen min-w-[960px] px-12 pb-32 pt-12">
          {children}
        </main>
        {profile.notify?.submissions !== false ? <SubmissionReminders /> : null}
      </ToastProvider>
    </ThemeProvider>
  );
}
