import type { Metadata, Viewport } from "next";
import { SerwistProvider } from "@serwist/next/react";
import type { ReactNode } from "react";
import AppShell from "@/components/AppShell";
import { colors, spacing, typography } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "storva",
  description: "A personal, offline gym workout tracker.",
  applicationName: "storva",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: colors.background,
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

const [bodyFontSize, bodyLineHeight] = typography.scale.md;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          padding: spacing.md,
          boxSizing: "border-box",
          backgroundColor: colors.background,
          color: colors.text,
          fontFamily: typography.fontFamily,
          fontSize: bodyFontSize,
          lineHeight: `${bodyLineHeight}px`,
        }}
      >
        {/* reloadOnOnline is off: an automatic reload on reconnect could
            interrupt a running workout. The service worker is only built by
            `npm run build`, so it is not registered under `next dev`. */}
        <SerwistProvider
          swUrl="/sw.js"
          disable={process.env.NODE_ENV === "development"}
          reloadOnOnline={false}
        >
          <AppShell>{children}</AppShell>
        </SerwistProvider>
      </body>
    </html>
  );
}
