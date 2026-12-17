import Link from "next/link";
import { secondaryButtonStyle, sectionTitleStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";

/** The `/settings` entry to the muscle group screen. */
export default function MuscleGroupsLinkSection() {
  return (
    <section
      aria-labelledby="muscle-groups-heading"
      style={{ marginBottom: spacing.lg }}
    >
      <h2 id="muscle-groups-heading" style={sectionTitleStyle}>
        Muscle groups
      </h2>
      <Link
        href="/settings/muscle-groups"
        style={{ ...secondaryButtonStyle, textDecoration: "none" }}
      >
        Manage muscle groups
      </Link>
    </section>
  );
}
