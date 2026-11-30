import type { Metadata, Viewport } from "next";
import "@fontsource-variable/literata/wght.css";
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "11+ Tuition Portal", template: "%s | 11+ Tuition Portal" },
  description: "Lessons, homework and videos for 11+ by Maithili families.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fbfbf7",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
