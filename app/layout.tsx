import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, IBM_Plex_Sans } from "next/font/google";
import { FeedbackButton } from "@/components/feedback-link";
import { FeedbackPopover } from "@/components/feedback-popover";
import { Lightbox } from "@/components/lightbox";
import { SiteHeader } from "@/components/site-header";
import { SiteLogo } from "@/components/site-logo";
import { MAX_FEEDBACK_BODY } from "@/lib/feedback";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Dykkepedia – dykkesteder, vrak og forhold i Norge", template: "%s · Dykkepedia" },
  description: "Kart og oversikt over dykkesteder, vrak, klubber og gassfylling i Norge, med vær, tidevann, sjøtemperatur og kjøretid.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1d45",
};

/**
 * Marks the page when the browser's scrollbars take a strip of their own rather than float over it (app/globals.css,
 * `data-scrollbars`). Runs before the page is drawn, so the scrollbar doesn't change under the reader.
 */
const SCROLLBAR_PROBE = `(()=>{const d=document.createElement("div");d.style.cssText="position:absolute;top:-200px;width:100px;height:100px;overflow:scroll";document.documentElement.appendChild(d);if(d.offsetWidth>d.clientWidth)document.documentElement.dataset.scrollbars="classic";d.remove()})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCROLLBAR_PROBE }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <SiteHeader logo={<SiteLogo />} />
        {children}
        <Lightbox />
        <FeedbackButton />
        <FeedbackPopover maxLength={MAX_FEEDBACK_BODY} />
      </body>
    </html>
  );
}
