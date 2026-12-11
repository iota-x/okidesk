"use client";
import { useEffect, useRef } from "react";
import { Send, Square } from "lucide-react";
import { Button, Textarea, cx } from "@/components/ui";

/** Enter sends, Shift+Enter adds a line. Disabled while sending; Stop cancels the request. */
export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  sending,
  placeholder = "Ask anything",
  label = "Message",
  className,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  /** return false when sending failed; the parent decides whether to restore the draft */
  onSend: (text: string) => Promise<boolean> | void;
  onStop: () => void;
  sending: boolean;
  placeholder?: string;
  label?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  const text = value;
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }, [text]);
  useEffect(() => {
    if (!sending) ref.current?.focus({ preventScroll: true });
  }, [sending]);

  async function submit() {
    const t = text.trim();
    if (!t || sending) return;
    onChange("");
    await onSend(t);
  }

  return (
    <form
      className={cx("flex items-end gap-3", className)}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Textarea
        ref={ref}
        rows={1}
        aria-label={label}
        autoFocus={autoFocus}
        value={text}
        disabled={sending}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void submit();
          }
        }}
        className="h-11 min-h-[44px]! max-h-[120px] flex-1 resize-none rounded-[22px] py-[11px]"
      />
      {sending ? (
        <Button variant="outline" icon={Square} onClick={onStop} aria-label="Stop generating">
          Stop
        </Button>
      ) : (
        <Button type="submit" variant="primary" icon={Send} disabled={!text.trim()}>
          Send
        </Button>
      )}
    </form>
  );
}
