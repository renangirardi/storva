import Link from "next/link";
import HomeSessionSection from "@/components/HomeSessionSection";
import PersistenceWarning from "@/components/PersistenceWarning";
import SessionExpiryNoticeMessage from "@/components/SessionExpiryNoticeMessage";
import { navLinkStyle } from "@/styles/controls";
import { colors, spacing, typography } from "@/styles/tokens";

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];

const NAV_LINKS = [
  { href: "/workouts", label: "Workouts" },
  { href: "/exercises", label: "Exercises" },
  { href: "/history", label: "History" },
  { href: "/settings", label: "Settings" },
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
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {NAV_LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} style={navLinkStyle}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
