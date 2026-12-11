"use client";
import { useState, useTransition } from "react";
import { Check, Copy, Crown, Mail, Trash2, UserRound } from "lucide-react";
import { Button, Field, Input, PageHeader, Row, SectionLabel, Select, Toggle, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { addShare, removeShare, setVisibility, updateShareRole } from "@/app/(app)/journals/actions";
import type { JournalShare } from "@/lib/types";

export function ShareManager({ journalId, title, initialShared, initialShares }: { journalId: string; title: string; initialShared: boolean; initialShares: JournalShare[] }) {
  const show = useToast();
  const [shared, setShared] = useState(initialShared);
  const [shares, setShares] = useState(initialShares);
  const [email, setEmail] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const [toggling, startToggle] = useTransition();
  const [confirm, setConfirm] = useState<string | null>(null);

  const toggle = (next: boolean) => {
    setShared(next);
    startToggle(async () => {
      const res = await setVisibility(journalId, next);
      if ("error" in res) {
        setShared(!next);
        show({ kind: "error", text: res.error });
      } else show({ kind: "success", text: next ? "Sharing is on. Invited people can open this entry." : "Sharing is off. Invites are kept but nobody else can open it." });
    });
  };

  const invite = () => {
    setError(null);
    start(async () => {
      const res = await addShare(journalId, email, canEdit ? "editor" : "viewer");
      if ("error" in res) return setError(res.error);
      setShares((s) => [...s, res.share]);
      setEmail("");
      show({ kind: "success", text: `Invited ${res.share.email}.` });
      if (!shared) show({ kind: "info", text: "This entry is still private. Turn sharing on so they can open it." });
    });
  };

  const changeRole = (s: JournalShare, role: "viewer" | "editor") => {
    const before = shares;
    setShares((l) => l.map((x) => (x.id === s.id ? { ...x, role } : x)));
    start(async () => {
      const res = await updateShareRole(journalId, s.id, role);
      if ("error" in res) {
        setShares(before);
        show({ kind: "error", text: res.error });
      }
    });
  };

  const remove = (s: JournalShare) =>
    start(async () => {
      const res = await removeShare(journalId, s.id);
      setConfirm(null);
      if ("error" in res) return show({ kind: "error", text: res.error });
      setShares((l) => l.filter((x) => x.id !== s.id));
      show({ kind: "success", text: `Removed ${s.email}.` });
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/journals/${journalId}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      show({ kind: "success", text: "Link copied." });
    } catch {
      show({ kind: "error", text: "Couldn't copy. Select the address bar and copy the link from there." });
    }
  };

  return (
    <div className="max-w-[1104px]">
      <PageHeader back={{ href: `/journals/${journalId}`, label: title || "Untitled entry" }} title="Share & collaborate" />

      <div className="grid grid-cols-2 gap-6">
        <section aria-labelledby="access-h">
          <SectionLabel>
            <span id="access-h">People with access</span>
          </SectionLabel>
          <ul className="flex flex-col gap-2">
            <li>
              <Row icon={Crown} title="You" meta="Owner" />
            </li>
            {shares.map((s) => (
              <li key={s.id}>
                <Row
                  icon={UserRound}
                  title={s.email}
                  meta={s.role === "editor" ? "Can edit" : "Can view"}
                  trailing={
                    confirm === s.id ? (
                      <span className="flex items-center gap-1">
                        <Button size="sm" variant="danger" loading={busy} onClick={() => remove(s)}>
                          Remove
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                          Keep
                        </Button>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <Select aria-label={`Access for ${s.email}`} value={s.role} onChange={(e) => changeRole(s, e.target.value as "viewer" | "editor")} className="h-9 w-[124px] px-3 pr-8 text-[12px] font-bold">
                          <option value="viewer">Can view</option>
                          <option value="editor">Can edit</option>
                        </Select>
                        <Button size="sm" variant="ghost" aria-label={`Remove ${s.email}`} onClick={() => setConfirm(s.id)} className="px-0">
                          <Trash2 className="size-4" strokeWidth={1.75} />
                        </Button>
                      </span>
                    )
                  }
                />
              </li>
            ))}
          </ul>
          {shares.length === 0 ? <p className="mt-3 text-[13px] text-muted">No one invited yet. Add a classmate&apos;s email on the right.</p> : null}
        </section>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="vis-h">
            <SectionLabel>
              <span id="vis-h">Visibility</span>
            </SectionLabel>
            <div className="flex min-h-[60px] items-center justify-between gap-4 rounded-[30px] border-[1.25px] border-line bg-surface px-5 py-2">
              <span className="min-w-0">
                <span className="block text-[14px] font-bold text-ink">{shared ? "Shared with invited people" : "Private entry"}</span>
                <span className="block text-[12px] text-muted">{shared ? "Only people on the list can open it." : "Only you can open it, even if people are invited."}</span>
              </span>
              <Toggle checked={shared} onChange={toggle} loading={toggling} label="Share this entry with invited people" />
            </div>
            <p className="mt-2 text-[12px] text-muted">Turning sharing off keeps your invite list. Invitees just can&apos;t open the entry until you turn it back on.</p>
          </section>

          <section aria-labelledby="invite-h">
            <SectionLabel>
              <span id="invite-h">Invite classmate</span>
            </SectionLabel>
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                invite();
              }}
              noValidate
            >
              <Field label="Email" htmlFor="invite-email" error={error} hint="Use the email they sign in to Okidesk with.">
                <Input id="invite-email" type="email" inputMode="email" autoComplete="off" placeholder="name@gmail.com" value={email} aria-invalid={error ? true : undefined} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <div className="flex min-h-[52px] items-center justify-between rounded-[30px] border-[1.25px] border-line bg-surface px-5">
                <span className="text-[14px] font-bold text-ink">Allow editing</span>
                <Toggle checked={canEdit} onChange={setCanEdit} label="Allow editing" />
              </div>
              <Button type="submit" variant="primary" icon={Mail} loading={busy && !confirm} className={cx("w-full")}>
                Send invite
              </Button>
            </form>
          </section>

          <section aria-labelledby="link-h">
            <SectionLabel>
              <span id="link-h">Link</span>
            </SectionLabel>
            <Button variant="outline" icon={copied ? Check : Copy} onClick={copy}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            <p className="mt-2 max-w-[460px] text-[12px] text-muted">
              The link only works for people you have invited, and only when they&apos;re signed in with the email you invited. Anyone else sees &ldquo;can&apos;t find this entry&rdquo;.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
