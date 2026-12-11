"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PROFILE_ICONS } from "@/components/app/profile-icon";
import { isGuest } from "@/components/features/account/guest";
import { COUNTRY_CODES, normalisePhone } from "@/components/features/account/phone";

export type FormState = { error?: string; ok?: string; field?: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function updateName(_: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  const university = String(form.get("university") ?? "").trim();
  const course = String(form.get("course") ?? "").trim();
  if (!name) return { error: "Enter your name so we know what to call you.", field: "name" };
  if (name.length > 80) return { error: "Keep your name under 80 characters.", field: "name" };
  if (university.length > 120) return { error: "Keep the university name under 120 characters.", field: "university" };
  if (course.length > 120) return { error: "Keep the course name under 120 characters.", field: "course" };
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("oki_profiles")
    .update({ name, university: university || null, course: course || null })
    .eq("id", user.id);
  if (error) return { error: "We couldn't save your details. Check your connection and try again." };
  revalidatePath("/profile");
  redirect("/profile");
}

export async function updateIcon(icon: string): Promise<{ error?: string }> {
  if (!(icon in PROFILE_ICONS)) return { error: "That icon isn't available. Pick one from the grid." };
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("oki_profiles").update({ icon }).eq("id", user.id);
  if (error) return { error: "We couldn't save your icon. Check your connection and try again." };
  revalidatePath("/", "layout");
  return {};
}

export async function updatePhone(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (form.get("intent") === "remove") {
    const { error } = await supabase.from("oki_profiles").update({ phone: null }).eq("id", user.id);
    if (error) return { error: "We couldn't remove your number. Try again." };
    revalidatePath("/profile");
    redirect("/profile");
  }
  const code = String(form.get("code") ?? "+91");
  if (!COUNTRY_CODES.some((c) => c.code === code)) return { error: "Pick a country code from the list.", field: "code" };
  const res = normalisePhone(code, String(form.get("number") ?? ""));
  if ("error" in res) return { error: res.error, field: "number" };
  const { error } = await supabase.from("oki_profiles").update({ phone: res.value }).eq("id", user.id);
  if (error) return { error: "We couldn't save your number. Check your connection and try again." };
  revalidatePath("/profile");
  redirect("/profile");
}

async function origin() {
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

/** Change login email: Supabase sends a confirmation link to the new address; the login stays the same until it is opened. */
export async function updateEmail(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const { supabase, user } = await requireUser();
  if (!EMAIL.test(email)) return { error: "That email doesn't look right. Check for typos, e.g. name@gmail.com.", field: "email" };
  if (email === user.email?.toLowerCase()) return { error: "That is already your login email. Enter a different one.", field: "email" };
  if (!password) return { error: "Enter your current password to confirm it's you.", field: "password" };
  const check = await supabase.auth.signInWithPassword({ email: user.email!, password });
  if (check.error) return { error: "That password is wrong. Check it and try again, or reset it from Log in.", field: "password" };
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${await origin()}/auth/callback?next=/profile` });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) return { error: "Another account already uses that email. Use a different address.", field: "email" };
    if (/rate|limit|too many|seconds/i.test(error.message)) return { error: "Too many emails were sent recently. Wait a few minutes and try again.", field: "email" };
    return { error: `We couldn't start the change: ${error.message}. Try again in a minute.` };
  }
  return { ok: `We sent a confirmation link to ${email}. Your login stays ${user.email} until you open that link. Check spam too.` };
}

/**
 * Guest -> real account. The ONLY admin use in this area: it sets email + password,
 * confirms the email and clears the guest flag, for the CURRENT user id only.
 */
export async function upgradeGuest(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const { supabase, user } = await requireUser();
  if (!isGuest(user)) return { error: "This account already has an email. Use Login email to change it." };
  if (!EMAIL.test(email) || email.endsWith("@guest.okidesk.app")) return { error: "Enter a real email address, e.g. name@gmail.com.", field: "email" };
  if (password.length < 8) return { error: "Use at least 8 characters for your password.", field: "password" };
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    email,
    password,
    email_confirm: true,
    app_metadata: { oki_unverified: true },
    user_metadata: { guest: null },
  });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) return { error: "An account with this email already exists. Use a different email.", field: "email" };
    return { error: `We couldn't save your email: ${error.message}. Try again in a minute.` };
  }
  // Re-sign in so the session carries the new email and no guest flag.
  const signed = await supabase.auth.signInWithPassword({ email, password });
  if (signed.error) return { error: "Your email was saved but we couldn't refresh your session. Log in with your new email and password." };
  const { data: prof } = await supabase.from("oki_profiles").select("name").eq("id", user.id).maybeSingle();
  if (prof?.name === "Guest") await supabase.from("oki_profiles").update({ name: email.split("@")[0] }).eq("id", user.id);
  revalidatePath("/", "layout");
  redirect("/profile");
}
