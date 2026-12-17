import Link from "next/link";
import { historyPagePath } from "@/lib/domain/historyPages";
import { iconNavLinkStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";

export interface HistoryPagerProps {
  /** The page shown. */
  page: number;
  pageCount: number;
  /** Called when the user follows `Newer workouts` or `Older workouts`. */
  onFollow: () => void;
}

/** `Newer workouts`, `Page n of m`, `Older workouts` (history-pagination scope 2). */
export default function HistoryPager({
  page,
  pageCount,
  onFollow,
}: HistoryPagerProps) {
  if (pageCount < 2) {
    return null;
  }
  return (
    <nav
      aria-label="History pages"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: spacing.md,
      }}
    >
      {page > 1 && (
        <Link
          href={historyPagePath(page - 1)}
          style={iconNavLinkStyle}
          onNavigate={onFollow}
        >
          <Icon name="back" />
          Newer workouts
        </Link>
      )}
      <span>{`Page ${page} of ${pageCount}`}</span>
      {page < pageCount && (
        <Link
          href={historyPagePath(page + 1)}
          style={iconNavLinkStyle}
          onNavigate={onFollow}
        >
          Older workouts
          <Icon name="forward" />
        </Link>
      )}
    </nav>
  );
}
