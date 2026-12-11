"use client";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Checkbox, Field, Input } from "@/components/ui";
import { signIn, signUp, forgotPassword, resetPassword, continueAsGuest, type AuthState } from "@/app/(auth)/actions";
import { AlertTriangle, CheckCircle2, Eye, EyeOff } from "lucide-react";

function FormError({ state }: { state: AuthState }) {
  if (!state?.error || state.field) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-[18px] border border-danger/30 bg-danger-tint px-4 py-3 text-[13px] text-ink">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden /> {state.error}
    </p>
  );
}
const fieldErr = (state: AuthState, f: string) => (state?.field === f ? state.error : null);

function PasswordInput({ name, placeholder, invalid, autoComplete }: { name: string; placeholder: string; invalid: boolean; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input id={name} name={name} type={show ? "text" : "password"} placeholder={placeholder} autoComplete={autoComplete} aria-invalid={invalid} className="pr-12" required minLength={8} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1 top-0 inline-flex size-11 items-center justify-center rounded-full text-muted hover:text-ink">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function GoogleButton() {
  const [note, setNote] = useState(false);
  return (
    <>
      <Button size="lg" variant="secondary" onClick={() => setNote(true)}>
        Continue with Google
      </Button>
      {note ? (
        <p role="status" className="text-[12px] text-muted">
          Google sign-in isn&apos;t switched on yet. Use your email for now: you can connect Google Calendar later in Settings.
        </p>
      ) : null}
    </>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, undefined);
  const [agree, setAgree] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field label="Name" htmlFor="name" error={fieldErr(state, "name")}>
        <Input id="name" name="name" placeholder="Full name" autoComplete="name" aria-invalid={state?.field === "name"} required />
      </Field>
      <Field label="Email" htmlFor="email" error={fieldErr(state, "email")}>
        <Input id="email" name="email" type="email" placeholder="name@gmail.com" autoComplete="email" aria-invalid={state?.field === "email"} required />
      </Field>
      <Field label="Password" htmlFor="password" error={fieldErr(state, "password")}>
        <PasswordInput name="password" placeholder="At least 8 characters" invalid={state?.field === "password"} autoComplete="new-password" />
      </Field>
      <div>
        <Checkbox checked={agree} onChange={setAgree} label={<>I agree to the <Link href="/terms" className="underline">Terms and Privacy Policy</Link></>} />
        <input type="hidden" name="terms" value={agree ? "on" : ""} />
        {fieldErr(state, "terms") ? <p role="alert" className="text-[12px] font-medium text-danger">{state?.error}</p> : null}
      </div>
      <FormError state={state} />
      <Button type="submit" size="lg" variant="primary" loading={pending}>Create account</Button>
      <GoogleButton />
      <p className="text-[13px] text-muted">
        Already have an account? <Link href="/login" className="font-medium text-ink underline-offset-2 hover:underline">Log in</Link>
      </p>
    </form>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, undefined);
  const next = useSearchParams().get("next") ?? "";
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <Field label="Email" htmlFor="email" error={fieldErr(state, "email")}>
        <Input id="email" name="email" type="email" placeholder="name@gmail.com" autoComplete="email" aria-invalid={state?.field === "email"} required />
      </Field>
      <Field label="Password" htmlFor="password" error={fieldErr(state, "password")}>
        <PasswordInput name="password" placeholder="Your password" invalid={state?.field === "password"} autoComplete="current-password" />
      </Field>
      <Link href="/forgot-password" className="-mt-1 self-start text-[13px] font-medium text-ink underline-offset-2 hover:underline">Forgot password?</Link>
      <FormError state={state} />
      <Button type="submit" size="lg" variant="primary" loading={pending}>Log in</Button>
      <GoogleButton />
      <p className="text-[13px] text-muted">
        New to Okidesk? <Link href="/signup" className="font-medium text-ink underline-offset-2 hover:underline">Create an account</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPassword, undefined);
  const expired = useSearchParams().get("expired");
  if (state?.ok)
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="flex items-start gap-2 rounded-[18px] border border-line bg-tint px-4 py-3 text-[13px] text-ink">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden /> {state.ok}
        </p>
        <Link href="/login" className="text-[13px] font-medium text-ink hover:underline">Back to log in</Link>
      </div>
    );
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {expired ? <FormError state={{ error: "That reset link has expired or was already used. Send a new one below." }} /> : null}
      <Field label="Email" htmlFor="email" error={fieldErr(state, "email")}>
        <Input id="email" name="email" type="email" placeholder="name@gmail.com" autoComplete="email" aria-invalid={state?.field === "email"} required />
      </Field>
      <FormError state={state} />
      <Button type="submit" size="lg" variant="primary" loading={pending}>Send reset link</Button>
      <Link href="/login" className="text-[13px] font-medium text-ink hover:underline">Back to log in</Link>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field label="New password" htmlFor="password" error={fieldErr(state, "password")}>
        <PasswordInput name="password" placeholder="At least 8 characters" invalid={state?.field === "password"} autoComplete="new-password" />
      </Field>
      <FormError state={state} />
      <Button type="submit" size="lg" variant="primary" loading={pending}>Save new password</Button>
    </form>
  );
}

export function GuestLink() {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="mt-6">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => { const r = await continueAsGuest(); if (r?.error) setErr(r.error); })}
        className="inline-flex min-h-[44px] items-center text-[13px] font-medium text-muted hover:text-ink disabled:opacity-60"
      >
        {pending ? "Setting up a sample term…" : "Skip for now"}
      </button>
      {err ? <p role="alert" className="text-[12px] text-danger">{err}</p> : null}
    </div>
  );
}
