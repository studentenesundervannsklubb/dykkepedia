import Link from "next/link";
import { Footer } from "@/components/footer";

export default function NotFound() {
  return (
    <>
      <main id="innhold" className="flex flex-1 items-center">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-sm font-semibold text-muted-foreground">404</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-ink">Siden finnes ikke</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">Den kan ha fått nytt navn, eller så fantes den aldri i arkivet. Prøv å søke i oversikten.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/oversikt" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              Til oversikten
            </Link>
            <Link href="/" className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">
              Til kartet
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
