"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type AuthState = { error?: string; field?: string; ok?: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function origin() {
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!name) return { error: "Enter your name so we know what to call you.", field: "name" };
  if (!EMAIL.test(email)) return { error: "That email doesn't look right. Check for typos, e.g. name@gmail.com.", field: "email" };
  if (email.endsWith("@guest.okidesk.app")) return { error: "That address is reserved. Use your own email, e.g. name@gmail.com.", field: "email" };
  if (password.length < 8) return { error: "Use at least 8 characters for your password.", field: "password" };
  if (form.get("terms") !== "on") return { error: "Tick the box to agree to the Terms and Privacy Policy.", field: "terms" };

  // Created server-side and pre-confirmed: no confirmation email is sent
  // (the email quota is shared with another app on this Supabase project).
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { oki_unverified: true }, user_metadata: { name, app: "okidesk" } });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) return { error: "An account with this email already exists. Log in instead.", field: "email" };
    return { error: `We couldn't create your account: ${error.message}. Try again in a minute.` };
  }
  const supabase = await createClient();
  const { data, error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
  if (signInErr || !data.user) return { error: "Your account was created but signing in failed. Log in with the same details." };
  await supabase.from("oki_profiles").upsert({ id: data.user.id, name });
  redirect("/home?welcome=1");
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!EMAIL.test(email)) return { error: "Enter the email you signed up with.", field: "email" };
  if (!password) return { error: "Enter your password.", field: "password" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email or password is wrong. Check both, or reset your password.", field: "password" };
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/home");
}

export async function forgotPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { error: "Enter the email you signed up with.", field: "email" };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/auth/callback?next=/reset-password` });
  if (error && /rate|limit|too many/i.test(error.message))
    return { error: "Too many reset emails were sent recently. Wait an hour and try again." };
  // Same message whether or not the account exists (no account probing).
  return { ok: `If ${email} has an Okidesk account, a reset link is on its way. Check spam too.` };
}

export async function resetPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters.", field: "password" };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "This reset link has expired. Request a new one from Forgot password." };
  redirect("/home");
}

/** "Skip for now": a private guest account with a sample term, upgradable later by adding an email. */
export async function continueAsGuest(): Promise<AuthState> {
  const id = crypto.randomUUID().slice(0, 12);
  const email = `guest-${id}@guest.okidesk.app`;
  const password = crypto.randomUUID() + crypto.randomUUID();
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { oki_unverified: true }, user_metadata: { name: "Guest", app: "okidesk", guest: true } });
  if (error) return { error: "We couldn't start a guest session right now. Create an account instead." };
  const supabase = await createClient();
  const { data } = await supabase.auth.signInWithPassword({ email, password });
  if (!data.user) return { error: "We couldn't start a guest session right now. Create an account instead." };
  await supabase.from("oki_profiles").upsert({ id: data.user.id, name: "Guest" });
  const { seedSampleTerm } = await import("@/lib/seed");
  await seedSampleTerm(supabase, data.user.id);
  redirect("/home?guest=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/welcome");
}
