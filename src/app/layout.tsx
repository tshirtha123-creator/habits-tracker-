import type { Metadata } from "next";
import { TrackerProvider } from "@/components/provider";
import { Shell } from "@/components/shell";
import "@fontsource-variable/manrope";
import "./globals.css";
export const metadata: Metadata = {
  title: "sixty / Your next chapter",
  description:
    "A personal 60-day discipline dashboard. Protect your minimums, build your foundation, and make lasting progress.",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark">
      <body>
        <TrackerProvider>
          <Shell>{children}</Shell>
        </TrackerProvider>
      </body>
    </html>
  );
}
