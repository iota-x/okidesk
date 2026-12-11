"use client";
import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button, ButtonLink, Field, FloatingActions, Input, Select, SectionLabel, cx } from "@/components/ui";
import { PROFILE_ICONS, ProfileGlyph } from "@/components/app/profile-icon";
import { useToast } from "@/components/app/toast";
import { updateEmail, updateIcon, updateName, updatePhone, upgradeGuest, type FormState } from "@/app/(app)/profile/actions";
import { COUNTRY_CODES } from "./phone";

function FormError({ state }: { state: FormState }) {
  if (!state?.error || state.field) return null;
  return (
    <p role="alert" className="text-[13px] font-medium text-danger">
      {state.error}
    </p>
  );
}
const fe = (s: FormState, f: string) => (s?.field === f ? s.error : null);

function Actions({ pending, label, cancelHref = "/profile", cancelLabel = "Cancel" }: { pending: boolean; label: string; cancelHref?: string; cancelLabel?: string }) {
  return (
    <FloatingActions>
      <ButtonLink href={cancelHref} variant="secondary" className="min-w-[164px]">
        {cancelLabel}
      </ButtonLink>
      <Button type="submit" variant="primary" loading={pending} className="min-w-[164px]">
        {label}
      </Button>
    </FloatingActions>
  );
}

export function NameForm({ name, university, course }: { name: string; university: string; course: string }) {
  const [state, action, pending] = useActionState(updateName, undefined);
  return (
    <form action={action} className="flex max-w-[540px] flex-col gap-5" noValidate>
      <Field label="Full name" htmlFor="name" error={fe(state, "name")} hint="Shown on your profile and to people you share journals with.">
        <Input id="name" name="name" defaultValue={name} autoComplete="name" maxLength={80} aria-invalid={!!fe(state, "name")} required />
      </Field>
      <div>
        <SectionLabel>Study details (optional)</SectionLabel>
        <div className="flex flex-col gap-5">
          <Field label="University" htmlFor="university" error={fe(state, "university")}>
            <Input id="university" name="university" defaultValue={university} placeholder="e.g. Delhi University" maxLength={120} autoComplete="organization" />
          </Field>
          <Field label="Course" htmlFor="course" error={fe(state, "course")}>
            <Input id="course" name="course" defaultValue={course} placeholder="e.g. BA Design" maxLength={120} />
          </Field>
        </div>
      </div>
      <FormError state={state} />
      <Actions pending={pending} label="Save" />
    </form>
  );
}

export function IconPicker({ current }: { current: string }) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = useState(current in PROFILE_ICONS ? current : "user");
  const [pending, start] = useTransition();
  function save() {
    start(async () => {
      const res = await updateIcon(selected);
      if (res.error) return toast({ kind: "error", text: res.error });
      router.push("/profile");
    });
  }
  return (
    <div>
      <span className="inline-flex size-[120px] items-center justify-center rounded-[22px] border-2 border-accent-strong bg-accent text-accent-ink">
        <ProfileGlyph name={selected} className="size-14" />
      </span>
      <SectionLabel className="mt-10">Choose an icon</SectionLabel>
      <div role="radiogroup" aria-label="Profile icon" className="flex max-w-[760px] flex-wrap gap-3">
        {Object.keys(PROFILE_ICONS).map((key) => {
          const on = key === selected;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={key === "spark" ? "Sparkles" : key[0].toUpperCase() + key.slice(1)}
              onClick={() => setSelected(key)}
              className={cx(
                "relative inline-flex size-[64px] items-center justify-center rounded-full border-[1.25px] text-accent-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong",
                on ? "border-accent-strong bg-accent ring-2 ring-accent-strong ring-offset-2 ring-offset-bg" : "border-line bg-tint hover:bg-tint-2",
              )}
            >
              <ProfileGlyph name={key} className="size-6" />
              {on ? (
                <span aria-hidden className="absolute -right-1 -top-1 inline-flex size-5 items-center justify-center rounded-full bg-accent-strong text-surface">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-[12px] text-muted">Photos aren&apos;t supported yet. Pick an icon for now.</p>
      <FloatingActions>
        <ButtonLink href="/profile" variant="secondary" className="min-w-[164px]">
          Cancel
        </ButtonLink>
        <Button variant="primary" onClick={save} loading={pending} disabled={selected === current} className="min-w-[164px]">
          Save
        </Button>
      </FloatingActions>
    </div>
  );
}

export function EmailForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(updateEmail, undefined);
  return (
    <form action={action} className="flex max-w-[540px] flex-col gap-5" noValidate>
      <Field label="Current email" htmlFor="current">
        <Input id="current" value={email} readOnly disabled />
      </Field>
      <Field label="New email" htmlFor="email" error={fe(state, "email")}>
        <Input id="email" name="email" type="email" placeholder="name@gmail.com" autoComplete="email" aria-invalid={!!fe(state, "email")} required />
      </Field>
      <Field label="Confirm with your password" htmlFor="password" error={fe(state, "password")}>
        <Input id="password" name="password" type="password" placeholder="Your password" autoComplete="current-password" aria-invalid={!!fe(state, "password")} required />
      </Field>
      <p className="text-[13px] text-muted">We send a confirmation link to the new address. Your login stays the same until you open it.</p>
      {state?.ok ? (
        <p role="status" className="rounded-[18px] border-[1.25px] border-accent-line bg-tint px-4 py-3 text-[13px] font-medium text-ink">
          {state.ok}
        </p>
      ) : null}
      <FormError state={state} />
      <Actions pending={pending} label="Send confirmation link" cancelLabel={state?.ok ? "Back to profile" : "Cancel"} />
    </form>
  );
}

export function GuestUpgradeForm() {
  const [state, action, pending] = useActionState(upgradeGuest, undefined);
  return (
    <form action={action} className="flex max-w-[540px] flex-col gap-5" noValidate>
      <p className="text-[13px] text-muted">
        You&apos;re using a guest account with a sample term. Add an email and password to keep it, and log in from any device. Nothing in your term is lost.
      </p>
      <Field label="Email" htmlFor="email" error={fe(state, "email")}>
        <Input id="email" name="email" type="email" placeholder="name@gmail.com" autoComplete="email" aria-invalid={!!fe(state, "email")} required />
      </Field>
      <Field label="Password" htmlFor="password" error={fe(state, "password")} hint="At least 8 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} aria-invalid={!!fe(state, "password")} required />
      </Field>
      <FormError state={state} />
      <Actions pending={pending} label="Save and keep my term" />
    </form>
  );
}

export function PhoneForm({ code, number, hasPhone }: { code: string; number: string; hasPhone: boolean }) {
  const [state, action, pending] = useActionState(updatePhone, undefined);
  const [removing, startRemove] = useTransition();
  return (
    <form action={action} className="flex max-w-[540px] flex-col gap-5" noValidate>
      <p className="text-[13px] text-muted">Used only for your profile, no SMS is sent.</p>
      <div className="flex gap-3">
        <Field label="Code" htmlFor="code" className="w-[140px] shrink-0">
          <Select id="code" name="code" defaultValue={code}>
            {COUNTRY_CODES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Phone number" htmlFor="number" error={fe(state, "number")} className="flex-1">
          <Input id="number" name="number" type="tel" inputMode="tel" defaultValue={number} placeholder="98765 43210" autoComplete="tel-national" aria-invalid={!!fe(state, "number")} required />
        </Field>
      </div>
      <FormError state={state} />
      {hasPhone ? (
        <div>
          <Button
            variant="outline"
            loading={removing}
            onClick={() =>
              startRemove(async () => {
                const fd = new FormData();
                fd.set("intent", "remove");
                await updatePhone(undefined, fd);
              })
            }
          >
            Remove number
          </Button>
        </div>
      ) : null}
      <Actions pending={pending} label="Save" />
    </form>
  );
}
