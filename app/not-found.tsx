import { Waves } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <div className="flex items-center gap-2.5">
        <Waves className="size-5 text-muted-foreground" aria-hidden />
        <span className="text-sm font-semibold text-muted-foreground">Dykkepedia</span>
      </div>
      <div className="space-y-2">
        <p className="text-7xl font-black tracking-tighter text-foreground/10">404</p>
        <h1 className="text-xl font-bold">Siden finnes ikke</h1>
        <p className="text-sm text-muted-foreground">Siden du leter etter eksisterer ikke eller har blitt flyttet.</p>
      </div>
      <Link
        href="/"
        className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
      >
        Tilbake til kartet
      </Link>
    </main>
  );
}
