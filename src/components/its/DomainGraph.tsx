import { DOMAIN_NODES, type NodeId } from "@/lib/its-domain";
import {
  type ProficiencyMap,
  isUnlocked,
  totalProficiency,
  UNLOCK_THRESHOLD,
} from "@/lib/its-proficiency";
import { Check, Lock, GitBranch } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  proficiency: ProficiencyMap;
  active: NodeId;
  onSelect: (id: NodeId) => void;
}

export function DomainGraph({ proficiency, active, onSelect }: Props) {
  return (
    <aside className="glass-panel flex h-full w-full flex-col rounded-2xl p-5">
      <div className="mb-5 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <GitBranch className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Grafo de Domínio</h2>
          <p className="text-xs text-muted-foreground">Progrida desbloqueando nós</p>
        </div>
      </div>

      <ol className="relative flex flex-col gap-3">
        <span
          aria-hidden
          className="absolute left-[22px] top-2 bottom-2 w-px bg-gradient-to-b from-border via-border to-transparent"
        />
        {DOMAIN_NODES.map((node) => {
          const total = totalProficiency(proficiency[node.id]);
          const unlocked = isUnlocked(node.id, proficiency);
          const mastered = total >= UNLOCK_THRESHOLD;
          const isActive = active === node.id;
          return (
            <li key={node.id} className="relative">
              <button
                disabled={!unlocked}
                onClick={() => onSelect(node.id)}
                className={cn(
                  "group flex w-full items-start gap-3 rounded-xl border p-3 text-left transition",
                  isActive
                    ? "border-primary/60 bg-primary/10 shadow-[0_0_0_1px_var(--color-primary)]"
                    : "border-border bg-card/40 hover:border-primary/30 hover:bg-card",
                  !unlocked && "opacity-50 cursor-not-allowed",
                )}
              >
                <div
                  className={cn(
                    "relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 font-mono text-sm font-bold",
                    mastered
                      ? "border-success bg-success text-success-foreground"
                      : isActive
                        ? "border-primary bg-background text-primary"
                        : unlocked
                          ? "border-border bg-background text-foreground"
                          : "border-border bg-muted text-muted-foreground",
                  )}
                >
                  {mastered ? <Check className="h-5 w-5" /> : !unlocked ? <Lock className="h-4 w-4" /> : node.id}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold">{node.title}</h3>
                    <span
                      className={cn(
                        "font-mono text-xs tabular-nums",
                        mastered ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {total}%
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                    {node.subtitle}
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        mastered ? "bg-success" : "bg-primary",
                      )}
                      style={{ width: `${total}%` }}
                    />
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 rounded-lg border border-border/70 bg-muted/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
        <span className="font-mono text-primary">≥ {UNLOCK_THRESHOLD}%</span> de proficiência
        total desbloqueia o próximo nó. Cálculo: <span className="font-mono">teoria · 0.4 + prática · 0.6</span>.
      </div>
    </aside>
  );
}
