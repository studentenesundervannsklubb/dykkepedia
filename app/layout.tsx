import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, IBM_Plex_Sans } from "next/font/google";
import { FeedbackButton } from "@/components/feedback-link";
import { Lightbox } from "@/components/lightbox";
import { SiteHeader } from "@/components/site-header";
import { SiteLogo } from "@/components/site-logo";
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" className={`${display.variable} ${body.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <SiteHeader logo={<SiteLogo />} />
        {children}
        <Lightbox />
        <FeedbackButton />
      </body>
    </html>
  );
}
