import type { Metadata, Viewport } from "next";
import { env, isDemo } from "@/lib/env";
import { Pointer } from "@/components/pointer";
import "./globals.css";

export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(env().APP_URL), title: { default: "PropertyDNA: the DNA test of your property", template: "%s | PropertyDNA" },
    description: "Know your property. Discover hidden risks. Independent, evidence-backed research for property buyers in India.", robots: isDemo() ? { index: false, follow: false } : undefined,
  };
}
export const viewport: Viewport = { themeColor: "#0A2F6B", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
        {children}
        <Pointer />
      </body>
    </html>
  );
}
