import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/home";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/home";
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // A code only arrives through a link sent to the account's email, so the
      // person has now proved they own that address: unlock journals shared to it.
      if (data.user?.app_metadata?.oki_unverified) {
        await createAdminClient().auth.admin.updateUserById(data.user.id, { app_metadata: { oki_unverified: false } });
      }
      return NextResponse.redirect(new URL(safeNext, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/forgot-password?expired=1", url.origin));
}
