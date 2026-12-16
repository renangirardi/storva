import Icon from "@/components/Icon";
import { colors, radius, spacing, typography } from "@/styles/tokens";

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];

/**
 * Home's `storva` title: a decorative brand mark tile before the wordmark
 * (docs/features/home-title-refresh.md). The tile has a fixed size, so the
 * title does not shift when the icon hydrates.
 */
export default function HomeTitle() {
  return (
    <h1
      style={{
        display: "flex",
        alignItems: "center",
        gap: spacing.sm,
        margin: 0,
        marginBottom: spacing.md,
        fontSize: titleFontSize,
        lineHeight: `${titleLineHeight}px`,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          width: titleLineHeight,
          height: titleLineHeight,
          backgroundColor: colors.primary,
          borderRadius: radius.control,
        }}
      >
        <Icon name="brand" color={colors.text} />
      </span>
      storva
    </h1>
  );
}
