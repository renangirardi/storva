import Link from "next/link";
import HomeSessionSection from "@/components/HomeSessionSection";
import Icon from "@/components/Icon";
import PersistenceWarning from "@/components/PersistenceWarning";
import SessionExpiryNoticeMessage from "@/components/SessionExpiryNoticeMessage";
import { areaNavLinkStyle } from "@/styles/controls";
import { colors, spacing, typography } from "@/styles/tokens";

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];

const NAV_LINKS = [
  {
    href: "/workouts",
    label: "Workouts",
    icon: "workouts",
    accent: colors.accentWorkouts,
  },
  {
    href: "/exercises",
    label: "Exercises",
    icon: "exercises",
    accent: colors.accentExercises,
  },
  {
    href: "/history",
    label: "History",
    icon: "history",
    accent: colors.accentHistory,
  },
  {
    href: "/settings",
    label: "Settings",
    icon: "settings",
    accent: colors.accentSettings,
  },
] as const;

export default function HomePage() {
  return (
    <main>
      <h1
        style={{
          margin: 0,
          marginBottom: spacing.sm,
          fontSize: titleFontSize,
          lineHeight: `${titleLineHeight}px`,
        }}
      >
        storva
      </h1>
      <p style={{ margin: 0, color: colors.textMuted }}>
        Your personal, offline workout tracker.
      </p>
      <PersistenceWarning linkToSettings />
      <SessionExpiryNoticeMessage />
      <HomeSessionSection />
      <nav aria-label="Main" style={{ marginTop: spacing.md }}>
        <ul
          style={{
            display: "flex",
            flexDirection: "column",
            gap: spacing.sm,
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {NAV_LINKS.map(({ href, label, icon, accent }) => (
            <li key={href}>
              <Link href={href} style={areaNavLinkStyle(accent)}>
                <Icon name={icon} color={accent} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
