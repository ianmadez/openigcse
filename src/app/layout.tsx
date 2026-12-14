import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Atkinson_Hyperlegible_Next, Lexend } from "next/font/google";
import "./globals.css";
import { ServiceWorkerRegister } from "@/components/shell/ServiceWorkerRegister";

// Headings: Lexend, bold and geometric, designed for reading fluency.
const display = Lexend({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

// Body: Atkinson Hyperlegible Next (Braille Institute), letterforms that cannot be confused (I l 1, O 0).
const body = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  // Next has no metric overrides for this family yet; without this it logs an error on every build.
  adjustFontFallback: false,
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "OpenIGCSE - Homeschooling for Cambridge IGCSE",
    template: "%s - OpenIGCSE",
  },
  description:
    "A calm, focus-first IGCSE workspace: Cambridge-aligned topics, sandboxed lessons, spaced-repetition checkpoints and parent-controlled focus sessions.",
  applicationName: "OpenIGCSE",
  // Installable app (Step 7.3). iOS reads these instead of the manifest's icons.
  appleWebApp: { capable: true, title: "OpenIGCSE", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png", icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#faf7f0",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

const themeBootstrap = `
(function () {
  try {
    // Light is the default; dark applies only when the learner opts in.
    var isDark = localStorage.getItem("openigcse-theme") === "dark";
    document.documentElement.classList.toggle("dark", isDark);
  } catch (error) {
    /* localStorage can be blocked; fall back to the light palette. */
  }
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className={`${display.variable} ${body.variable}`}>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
