"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, CalendarDays, NotebookPen, Send, FolderOpen, Sparkles, Settings, User, type LucideIcon } from "lucide-react";
import { cx } from "@/components/ui";
import { ProfileGlyph } from "./profile-icon";

type Item = { href: string; label: string; icon: LucideIcon; match: string[] };
const MAIN: Item[] = [
  { href: "/home", label: "Home", icon: House, match: ["/home", "/courses"] },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, match: ["/calendar"] },
  { href: "/journals", label: "Journals", icon: NotebookPen, match: ["/journals"] },
  { href: "/submit", label: "Submit", icon: Send, match: ["/submit", "/briefs"] },
  { href: "/resources", label: "Resources", icon: FolderOpen, match: ["/resources", "/search"] },
  { href: "/ai", label: "AI Chat", icon: Sparkles, match: ["/ai"] },
];
const BOTTOM: Item[] = [
  { href: "/settings", label: "Settings", icon: Settings, match: ["/settings", "/help", "/about", "/terms"] },
  { href: "/profile", label: "Profile", icon: User, match: ["/profile"] },
];

function NavRow({ item, active, profileIcon }: { item: Item; active: boolean; profileIcon?: string }) {
  const Icon = item.icon;
  const isProfile = item.href === "/profile";
  return (
    <li className="border-b border-divider">
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cx(
          "flex h-[47px] items-center gap-[14px] pl-6 text-[13px] text-ink transition-colors duration-150",
          active ? "bg-accent font-bold" : "font-medium hover:bg-tint-2 active:bg-tint",
        )}
      >
        <span
          aria-hidden
          className={cx(
            "inline-flex size-5 items-center justify-center border",
            isProfile ? "rounded-full" : "rounded-[4px]",
            active ? "border-surface bg-surface text-ink" : "border-line bg-tint text-accent-ink",
          )}
        >
          {isProfile && profileIcon ? <ProfileGlyph name={profileIcon} className="size-3" /> : <Icon className="size-3" strokeWidth={2} />}
        </span>
        {item.label}
      </Link>
    </li>
  );
}

export function Sidebar({ profileIcon }: { profileIcon?: string }) {
  const path = usePathname();
  const isActive = (i: Item) => i.match.some((m) => path === m || path.startsWith(m + "/"));
  return (
    <nav aria-label="Main" className="fixed inset-y-0 left-0 z-30 flex w-[240px] flex-col border-r border-divider bg-sidebar">
      <Link href="/home" className="flex h-[96px] items-start gap-[10px] border-b border-divider pl-5 pt-[22px]" aria-label="Okidesk home">
        <span className="inline-flex size-[34px] items-center justify-center rounded-full bg-accent text-[10px] font-bold text-ink">OKI</span>
        <span className="mt-[6px] text-[18px] font-bold text-ink">Okidesk</span>
      </Link>
      <ul className="flex flex-col">{MAIN.map((i) => <NavRow key={i.href} item={i} active={isActive(i)} />)}</ul>
      <ul className="mt-auto flex flex-col border-t border-divider">
        {BOTTOM.map((i) => <NavRow key={i.href} item={i} active={isActive(i)} profileIcon={profileIcon} />)}
      </ul>
      <div className="h-3" />
    </nav>
  );
}
