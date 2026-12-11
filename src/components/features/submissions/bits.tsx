"use client";
// Server pages can't pass icon components to the UI kit (they aren't serialisable),
// so these wrappers take an icon NAME and resolve it on the client.
import { Bell, Building2, CalendarClock, Check, CheckCircle2, ClipboardCheck, ClipboardList, ExternalLink, Files, FileDown, FolderOpen, Globe, Mail, MapPin, type LucideIcon } from "lucide-react";
import { EmptyState, IconTile, Row } from "@/components/ui";
import type { ComponentProps, ReactNode } from "react";

const ICONS = {
  portal: Globe,
  drive: FolderOpen,
  email: Mail,
  in_person: Building2,
  assignment: ClipboardList,
  files: Files,
  time: CalendarClock,
  bell: Bell,
  check: Check,
  done: CheckCircle2,
  clipboard: ClipboardCheck,
  download: FileDown,
  open: ExternalLink,
  pin: MapPin,
} satisfies Record<string, LucideIcon>;
export type IconName = keyof typeof ICONS;

export function IconRow({ icon, ...rest }: Omit<ComponentProps<typeof Row>, "icon"> & { icon: IconName }) {
  return <Row icon={ICONS[icon]} {...rest} />;
}

export function Tile({ icon, ...rest }: Omit<ComponentProps<typeof IconTile>, "icon"> & { icon: IconName }) {
  return <IconTile icon={ICONS[icon]} {...rest} />;
}

export function EmptyNote({ icon, title, body, action }: { icon: IconName; title: string; body?: ReactNode; action?: ReactNode }) {
  return <EmptyState icon={ICONS[icon]} title={title} body={body} action={action} />;
}
