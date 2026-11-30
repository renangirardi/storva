import Link from "next/link";
import { spacing } from "@/styles/tokens";
import { navLinkStyle } from "@/styles/controls";

export interface ScreenNavLink {
  href: string;
  label: string;
}

export interface ScreenNavProps {
  links: readonly ScreenNavLink[];
}

/** The links at the top of a screen (`Home`, `Back to exercises`). */
export default function ScreenNav({ links }: ScreenNavProps) {
  return (
    <nav aria-label="Main">
      <ul
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: spacing.md,
          margin: 0,
          padding: 0,
          listStyle: "none",
        }}
      >
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} style={navLinkStyle}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
