import type { FieldChange } from "@/lib/doc/diff";
import { SideCard } from "@/components/detail/parts";

/** Every fact that differs between two versions: the old value struck out, the new one green. */
export function ChangedFacts({ changes, className }: { changes: FieldChange[]; className?: string }) {
  if (changes.length === 0) return null;
  return (
    <SideCard title="Endrede fakta" className={className}>
      <dl className="space-y-3 text-sm">
        {changes.map((change) => (
          <div key={change.key}>
            <dt className="text-xs font-medium text-muted-foreground">{change.label}</dt>
            <dd className="mt-1 space-y-1 break-words leading-6">
              {change.added || change.removed ? (
                <span className="flex flex-wrap gap-1.5">
                  {change.added?.map((item) => (
                    <ins key={`+${item}`} className="diff-ins">
                      {item}
                    </ins>
                  ))}
                  {change.removed?.map((item) => (
                    <del key={`-${item}`} className="diff-del">
                      {item}
                    </del>
                  ))}
                </span>
              ) : (
                <>
                  {change.before ? (
                    <span className="block line-clamp-3">
                      <del className="diff-del">{change.before}</del>
                    </span>
                  ) : null}
                  {change.after ? (
                    <span className="block line-clamp-3">
                      <ins className="diff-ins">{change.after}</ins>
                    </span>
                  ) : (
                    <span className="block text-xs text-muted-foreground">Fjernet</span>
                  )}
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </SideCard>
  );
}

/** Under a changed key fact: what it said before. */
export function BeforeValue({ change }: { change: FieldChange | undefined }) {
  if (!change) return null;
  return (
    <span className="mt-1 block text-xs leading-5 text-muted-foreground">
      Før: {change.before ? <del className="diff-del">{change.before}</del> : "ikke oppgitt"}
    </span>
  );
}
