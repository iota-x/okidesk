import { Sparkles, BookOpen, Leaf, Moon, Sun, Coffee, Music, Palette, Rocket, Star, Heart, PenTool, User, type LucideIcon } from "lucide-react";

/** Icon choices for screen 36 (Change profile icon). */
export const PROFILE_ICONS: Record<string, LucideIcon> = {
  spark: Sparkles, book: BookOpen, leaf: Leaf, moon: Moon, sun: Sun, coffee: Coffee,
  music: Music, palette: Palette, rocket: Rocket, star: Star, heart: Heart, pen: PenTool, user: User,
};

export function ProfileGlyph({ name, className }: { name: string; className?: string }) {
  const Icon = PROFILE_ICONS[name] ?? User;
  return <Icon className={className} strokeWidth={2} aria-hidden />;
}
