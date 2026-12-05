// The only file that imports `lucide-react` (docs/features/ui-icons-navigation.md).
// Named imports only, so unused icons stay out of the bundle.
import {
  ArrowLeft,
  ClipboardList,
  Dumbbell,
  History,
  House,
  Pencil,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { sizing } from "@/styles/tokens";

/**
 * The role an icon plays. Later features add names; they must not rename
 * or remap these (docs/features/ui-icons-navigation.md, "Edge cases").
 */
export type IconName =
  "home" | "back" | "workouts" | "exercises" | "history" | "settings" | "edit";

const ICONS: Record<IconName, LucideIcon> = {
  home: House,
  back: ArrowLeft,
  workouts: ClipboardList,
  exercises: Dumbbell,
  history: History,
  settings: Settings,
  edit: Pencil,
};

export interface IconProps {
  name: IconName;
  /** A `colors.*` value; defaults to `currentColor`, the text colour. */
  color?: string;
}

/**
 * A decorative icon: hidden from assistive tech, never focusable, with no
 * accessible name of its own. The control that contains it owns the name.
 */
export default function Icon({ name, color = "currentColor" }: IconProps) {
  const LucideComponent = ICONS[name];
  return (
    <LucideComponent
      aria-hidden="true"
      size={sizing.icon}
      color={color}
      style={{ flexShrink: 0 }}
    />
  );
}
