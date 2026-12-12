import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

// Geist, as in the app (AGENTS.md): downloaded at build time and served from
// this site, with a fallback sized to match so text never jumps.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });

// The page's own title, description and preview live in page.tsx. No title
// here: each page names itself, so the 404 (not-found.tsx) can say what it is
// rather than repeat the home page's title (WCAG 2.4.2).
export const metadata: Metadata = {
  description: "Mitra is a prediction market for startups.",
};

// Black to the edges on phones (under a notch held sideways, or the system
// bars where the browser allows it); home.css pads the bar, the content and
// the footer back out with the safe-area insets.
export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };

// Runs before the first paint: whether this visitor gets the full motion. With
// it, what will animate in starts hidden instead of flashing; without it (or
// without JavaScript) the page is simply shown.
const MOTION = `(function(){try{document.documentElement.dataset.motion=matchMedia("(prefers-reduced-motion: reduce)").matches?"reduce":"full"}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={geist.variable} data-motion="reduce" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOTION }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
