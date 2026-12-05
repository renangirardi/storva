import type { Metadata } from "next";
import Link from "next/link";
import StorageStatusSection from "@/components/StorageStatusSection";
import { areaTitleStyle } from "@/styles/controls";
import { colors, sizing } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Settings | storva",
};

export default function SettingsPage() {
  return (
    <main>
      <nav aria-label="Main">
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: sizing.touchTarget,
            color: colors.text,
          }}
        >
          Home
        </Link>
      </nav>
      <h1 style={areaTitleStyle(colors.accentSettings)}>Settings</h1>
      <StorageStatusSection />
    </main>
  );
}
