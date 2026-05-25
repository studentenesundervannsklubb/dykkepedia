import { Mail, Phone } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Norges Dykkeforbund</h3>
            <ul className="mt-4 space-y-2.5">
              <li className="flex items-center gap-2 text-sm text-foreground/80">
                <Phone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <a href="tel:+4721029000" className="hover:text-foreground">
                  (+47) 21 02 90 00
                </a>
              </li>
              <li className="flex items-center gap-2 text-sm text-foreground/80">
                <Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <a href="mailto:dykking@nif.idrett.no" className="hover:text-foreground">
                  dykking@nif.idrett.no
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Webmaster</h3>
            <ul className="mt-4 space-y-2.5">
              <li className="flex items-center gap-2 text-sm text-foreground/80">
                <Phone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <a href="tel:+4791752214" className="hover:text-foreground">
                  (+47) 91 75 22 14
                </a>
              </li>
              <li className="flex items-center gap-2 text-sm text-foreground/80">
                <Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <a href="mailto:fjernet@example.invalid" className="hover:text-foreground">
                  fjernet@example.invalid
                </a>
              </li>
            </ul>
          </div>
        </div>
        <p className="mt-8 text-xs text-muted-foreground/60">
          &copy; {new Date().getFullYear()} Norges Dykkeforbund
        </p>
      </div>
    </footer>
  );
}
