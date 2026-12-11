"use client";
/**
 * The shared UI kit is a client module, so server pages can't hand it icon components as props.
 * These wrappers take an icon NAME (a string) and look the component up on the client.
 */
import type { ComponentProps } from "react";
import { BookOpen, CalendarDays, FileText, GraduationCap, HardDrive, HelpCircle, Info, Link2, Mail, MessageSquare, Phone, Plus, School, ShieldCheck, Sparkles, Trash2, UserCheck, type LucideIcon } from "lucide-react";
import { EmptyState, IconTile, Row } from "@/components/ui";

const ICONS = { BookOpen, CalendarDays, FileText, GraduationCap, HardDrive, HelpCircle, Info, Link2, Mail, MessageSquare, Phone, Plus, School, ShieldCheck, Sparkles, Trash2, UserCheck } satisfies Record<string, LucideIcon>;
export type IconName = keyof typeof ICONS;

export function IconRow({ icon, ...rest }: Omit<ComponentProps<typeof Row>, "icon"> & { icon: IconName }) {
  return <Row icon={ICONS[icon]} {...rest} />;
}
export function NamedTile({ icon, ...rest }: Omit<ComponentProps<typeof IconTile>, "icon"> & { icon: IconName }) {
  return <IconTile icon={ICONS[icon]} {...rest} />;
}
export function NamedEmpty({ icon, ...rest }: Omit<ComponentProps<typeof EmptyState>, "icon"> & { icon: IconName }) {
  return <EmptyState icon={ICONS[icon]} {...rest} />;
}
