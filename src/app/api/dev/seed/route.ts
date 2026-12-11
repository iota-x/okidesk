import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { seedSampleTerm } from "@/lib/seed";

// Development only: seeds the fake sample term for the signed-in test student.
export async function POST() {
  if (process.env.NODE_ENV === "production") return new NextResponse(null, { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const { count } = await supabase.from("oki_modules").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return NextResponse.json({ ok: true, skipped: true });
  await seedSampleTerm(supabase, data.user.id);
  return NextResponse.json({ ok: true });
}
