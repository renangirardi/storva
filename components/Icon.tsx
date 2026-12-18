// The only file that imports `lucide-react` (docs/features/ui-icons-navigation.md).
// Named imports only, so unused icons stay out of the bundle.
import {
  Activity,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ClipboardList,
  Dumbbell,
  Flag,
  History,
  House,
  Minus,
  Pencil,
  Play,
  Plus,
  Save,
  Settings,
  Trash2,
  TrendingUp,
  X,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import { sizing } from "@/styles/tokens";

/**
 * The role an icon plays. Later features add names; they must not rename
 * or remap these (docs/features/ui-icons-navigation.md, "Edge cases").
 * The action names come from docs/features/ui-icons-actions-lists.md;
 * `brand` from docs/features/home-title-refresh.md; `moveUp` and `moveDown`
 * from docs/features/workout-form-item-actions-icons.md; `forward` from
 * docs/features/history-pagination.md; `archive` and `unarchive` from
 * docs/features/workout-archive.md; `progress` from
 * docs/features/progress-dashboard.md.
 */
export type IconName =
  | "home"
  | "back"
  | "workouts"
  | "exercises"
  | "history"
  | "settings"
  | "edit"
  | "add"
  | "start"
  | "save"
  | "finish"
  | "delete"
  | "discard"
  | "done"
  | "remove"
  | "brand"
  | "moveUp"
  | "moveDown"
  | "forward"
  | "archive"
  | "unarchive"
  | "progress";

const ICONS: Record<IconName, LucideIcon> = {
  home: House,
  back: ArrowLeft,
  workouts: ClipboardList,
  exercises: Dumbbell,
  history: History,
  settings: Settings,
  edit: Pencil,
  add: Plus,
  start: Play,
  save: Save,
  finish: Flag,
  delete: Trash2,
  discard: X,
  done: Check,
  remove: Minus,
  brand: Activity,
  moveUp: ArrowUp,
  moveDown: ArrowDown,
  forward: ArrowRight,
  archive: Archive,
  unarchive: ArchiveRestore,
  progress: TrendingUp,
};

export interface IconProps {
  name: IconName;
  /** A `colors.*` value; defaults to `currentColor`, the text colour. */
  color?: string;
  /** Layout only, e.g. to place the icon over a control. */
  style?: CSSProperties;
}

/**
 * A decorative icon: hidden from assistive tech, never focusable, with no
 * accessible name of its own. The control that contains it owns the name.
 */
export default function Icon({
  name,
  color = "currentColor",
  style,
}: IconProps) {
  const LucideComponent = ICONS[name];
  return (
    <LucideComponent
      aria-hidden="true"
      size={sizing.icon}
      color={color}
      style={{ flexShrink: 0, ...style }}
    />
  );
}
