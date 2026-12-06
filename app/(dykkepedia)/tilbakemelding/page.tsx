import type { Metadata } from "next";
import { FeedbackForm } from "@/components/community/feedback-form";
import { Footer } from "@/components/footer";
import { MAX_FEEDBACK_BODY, feedbackPage } from "@/lib/feedback";

export const metadata: Metadata = { title: "Gi tilbakemelding", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ fra?: string | string[] }> };

/**
 * «Gi tilbakemelding» lands here, with the page it was clicked on in `?fra=`, when it is opened
 * without script, in a new tab or from a direct link; otherwise the form opens in a popover
 * (`components/feedback-popover.tsx`).
 */
export default async function FeedbackPage({ searchParams }: Props) {
  const { fra } = await searchParams;
  return (
    <>
      <main id="innhold" className="flex-1">
        <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6">
          <FeedbackForm page={feedbackPage(Array.isArray(fra) ? fra[0] : fra)} maxLength={MAX_FEEDBACK_BODY} />
        </div>
      </main>
      <Footer />
    </>
  );
}
