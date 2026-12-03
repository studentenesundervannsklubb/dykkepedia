import type { Metadata } from "next";
import { Moderation } from "@/components/community/moderation";

export const metadata: Metadata = { title: "Moderering", robots: { index: false, follow: false } };

export default function ModerationPage() {
  return (
    <main id="innhold" className="flex-1">
      <Moderation />
    </main>
  );
}
