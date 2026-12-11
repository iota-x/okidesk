"use client";
/**
 * Server pages can't pass lucide components as props to the client UI kit, so these thin
 * wrappers take an icon *name* and look the icon up on the client.
 */
import type { ComponentProps } from "react";
import { Archive, BookOpen, CalendarClock, CalendarDays, ClipboardList, Clock, FileText, Inbox, Link2, MapPin, NotebookPen, Paperclip, Repeat, Sparkles, StickyNote, type LucideIcon } from "lucide-react";
import { ButtonLink, EmptyState, IconTile, Row } from "@/components/ui";

const ICONS = {
  archive: Archive,
  book: BookOpen,
  "calendar-clock": CalendarClock,
  calendar: CalendarDays,
  clipboard: ClipboardList,
  clock: Clock,
  file: FileText,
  inbox: Inbox,
  link: Link2,
  pin: MapPin,
  journal: NotebookPen,
  paperclip: Paperclip,
  repeat: Repeat,
  sparkles: Sparkles,
  note: StickyNote,
} satisfies Record<string, LucideIcon>;
export type IconName = keyof typeof ICONS;

export function CRow({ icon, ...rest }: Omit<ComponentProps<typeof Row>, "icon"> & { icon?: IconName }) {
  return <Row icon={icon ? ICONS[icon] : undefined} {...rest} />;
}

export function CTile({ icon, ...rest }: Omit<ComponentProps<typeof IconTile>, "icon"> & { icon?: IconName }) {
  return <IconTile icon={icon ? ICONS[icon] : undefined} {...rest} />;
}

export function CEmpty({ icon, ...rest }: Omit<ComponentProps<typeof EmptyState>, "icon"> & { icon?: IconName }) {
  return <EmptyState icon={icon ? ICONS[icon] : undefined} {...rest} />;
}

export function CButtonLink({ icon, ...rest }: Omit<ComponentProps<typeof ButtonLink>, "icon"> & { icon?: IconName }) {
  return <ButtonLink icon={icon ? ICONS[icon] : undefined} {...rest} />;
}
