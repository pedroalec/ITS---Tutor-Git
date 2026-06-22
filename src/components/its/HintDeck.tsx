import { useEffect, useState } from "react";
import { Lightbulb, Lock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  challengeId: string;
  hints: string[];
  penalty: number;
  /** dispara quando o aluno revela um cartão (índice 0-based) */
  onReveal: (index: number) => void;
  disabled?: boolean;
}

/**
 * Baralho de pistas progressivas. Cada cartão revelado consome
 * `penalty` pontos da recompensa final.
 */
export function HintDeck({ challengeId, hints, penalty, onReveal, disabled }: Props) {
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    setRevealed(0);
  }, [challengeId]);

  function draw() {
    if (disabled || revealed >= hints.length) return;
    const next = revealed + 1;
    setRevealed(next);
    onReveal(next - 1);
  }

  const remaining = hints.length - revealed;

  return (
    <div className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-warning">
            <Lightbulb className="h-3.5 w-3.5" /> Baralho de dicas
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Cada carta puxada custa <span className="font-mono text-warning">−{penalty}pts</span>
          </p>
        </div>
        <div className="rounded-md border border-border bg-background/60 px-2 py-1 font-mono text-[10px] tabular-nums text-muted-foreground">
          {revealed}/{hints.length}
        </div>
      </div>

      {/* pilha visual de cartas não reveladas */}
      <button
        onClick={draw}
        disabled={disabled || remaining === 0}
        className={cn(
          "group relative h-28 w-full overflow-hidden rounded-xl border-2 border-dashed transition",
          remaining === 0
            ? "border-success/30 bg-success/5"
            : "border-warning/40 bg-gradient-to-br from-warning/10 to-primary/5 hover:border-warning hover:from-warning/20",
          disabled && "cursor-not-allowed opacity-40",
        )}
      >
        {/* stack lines */}
        {remaining > 1 && (
          <>
            <span className="absolute inset-x-3 top-1.5 h-1 rounded-full bg-warning/30" />
            <span className="absolute inset-x-5 top-3 h-1 rounded-full bg-warning/20" />
          </>
        )}
        <div className="flex h-full flex-col items-center justify-center gap-1">
          {remaining === 0 ? (
            <>
              <Sparkles className="h-5 w-5 text-success" />
              <span className="text-xs font-semibold text-success">Baralho vazio</span>
            </>
          ) : (
            <>
              <Lightbulb className="h-5 w-5 text-warning transition-transform group-hover:scale-110" />
              <span className="text-sm font-semibold text-foreground">Puxar pista #{revealed + 1}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {remaining} carta{remaining > 1 ? "s" : ""} restante{remaining > 1 ? "s" : ""}
              </span>
            </>
          )}
        </div>
      </button>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto pr-1">
        {hints.map((h, i) => {
          const isRevealed = i < revealed;
          return (
            <div
              key={i}
              className={cn(
                "rounded-lg border p-2.5 text-xs transition",
                isRevealed
                  ? "border-warning/40 bg-warning/10 text-foreground"
                  : "border-dashed border-border bg-background/40 text-muted-foreground/50",
              )}
            >
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                {isRevealed ? (
                  <Lightbulb className="h-3 w-3 text-warning" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                Pista {i + 1}
                {isRevealed && (
                  <span className="ml-auto font-mono text-warning">−{penalty}pts</span>
                )}
              </div>
              {isRevealed ? <p className="leading-relaxed">{h}</p> : <p className="italic">cartão lacrado</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
