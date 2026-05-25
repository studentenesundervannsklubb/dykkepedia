import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dykkepedia",
  description: "Dykkeplasser, vrak, klubber og praktisk dykkekunnskap i Norge.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b6f9b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
