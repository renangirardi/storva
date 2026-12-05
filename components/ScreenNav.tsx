import Link from "next/link";
import Icon from "@/components/Icon";
import { spacing } from "@/styles/tokens";
import { iconNavLinkStyle } from "@/styles/controls";

const HOME_HREF = "/";

export interface ScreenNavLink {
  href: string;
  label: string;
}

export interface ScreenNavProps {
  links: readonly ScreenNavLink[];
}

/**
 * The links at the top of a screen (`Home`, `Back to exercises`). The link
 * to `/` shows the `home` icon; every other link is a `Back to …` link and
 * shows `back`.
 */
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
            <Link href={link.href} style={iconNavLinkStyle}>
              <Icon name={link.href === HOME_HREF ? "home" : "back"} />
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
