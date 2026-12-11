"use client";
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { Input, cx } from "@/components/ui";

export type Faq = { q: string; a: ReactNode; text: string };

export function HelpFaq({ faqs }: { faqs: Faq[] }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const shown = useMemo(() => {
    const t = query.trim().toLowerCase();
    return t ? faqs.filter((f) => (f.q + " " + f.text).toLowerCase().includes(t)) : faqs;
  }, [faqs, query]);
  return (
    <div>
      <div className="relative mb-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input aria-label="Search help" placeholder="Search help" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-11" type="search" />
      </div>
      <h2 className="section-label mb-[10px]">{query ? `Results (${shown.length})` : "Popular questions"}</h2>
      {shown.length === 0 ? (
        <p className="rounded-[22px] border-[1.25px] border-dashed border-line p-6 text-[13px] text-muted">
          Nothing matches &ldquo;{query}&rdquo;. Try a shorter word, or <Link href="/terms#contact" className="font-bold text-ink underline">contact us</Link>.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((f) => {
            const on = open === f.q;
            const id = "faq-" + f.q.replace(/\W+/g, "-");
            return (
              <li key={f.q} className={cx("overflow-hidden rounded-[30px] border-[1.25px] bg-surface", on ? "border-accent-strong" : "border-line")}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={id}
                    onClick={() => setOpen(on ? null : f.q)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-4 px-6 py-3 text-left text-[14px] font-bold text-ink transition-colors hover:bg-tint-2"
                  >
                    {f.q}
                    <ChevronDown className={cx("size-4 shrink-0 transition-transform duration-200", on && "rotate-180")} aria-hidden />
                  </button>
                </h3>
                {on ? (
                  <div id={id} role="region" className="px-6 pb-5 pt-1 text-[13px] leading-[20px] text-ink/85">
                    {f.a}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
