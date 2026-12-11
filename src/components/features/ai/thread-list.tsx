"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { ButtonLink, SectionLabel, cx } from "@/components/ui";

export type ThreadItem = { id: string; title: string; mode: string };

/** Left column of Figma 21: the student's chats and a New chat button. */
export function ThreadList({ threads }: { threads: ThreadItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Chats" className="flex h-full flex-col">
      <div className="px-12 pb-[10px] pt-4">
        <SectionLabel className="mb-0">Chats</SectionLabel>
      </div>
      <ul className="min-h-0 overflow-y-auto border-t border-divider">
        {threads.length === 0 ? (
          <li className="px-12 py-4 text-[12px] leading-[17px] text-muted">No chats yet. Ask something and it shows up here.</li>
        ) : (
          threads.map((t) => {
            const active = path === `/ai/${t.id}`;
            return (
              <li key={t.id} className="border-b border-divider">
                <Link
                  href={`/ai/${t.id}`}
                  aria-current={active ? "page" : undefined}
                  title={t.title}
                  className={cx("flex min-h-[48px] items-center truncate pl-12 pr-4 text-[13px] text-ink transition-colors duration-150", active ? "bg-tint-2 font-bold" : "font-medium hover:bg-tint-2 active:bg-tint")}
                >
                  <span className="truncate">{t.title}</span>
                </Link>
              </li>
            );
          })
        )}
      </ul>
      <div className="shrink-0 py-4 pl-9">
        <ButtonLink href="/ai" variant="primary" icon={Plus} className="w-[164px]">
          New chat
        </ButtonLink>
      </div>
    </nav>
  );
}
