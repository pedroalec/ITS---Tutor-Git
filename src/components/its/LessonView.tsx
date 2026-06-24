import { useEffect, useState } from "react";
import type { NodeLesson } from "@/lib/its-domain";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Lightbulb,
  Target,
  Terminal as TerminalIcon,
  Sparkles,
} from "lucide-react";

interface Props {
  lesson: NodeLesson;
  nodeId: string;
  preferredSectionId?: string;
  /** Notifica quando o aluno terminou de ler todas as seções. */
  onComplete?: () => void;
  /** Reporta progresso de leitura para a tela principal. */
  onProgressChange?: (readCount: number, total: number) => void;
  /** Próxima ação sugerida (ir para teoria). */
  onAdvance?: () => void;
}

export function LessonView({
  lesson,
  nodeId,
  preferredSectionId,
  onComplete,
  onProgressChange,
  onAdvance,
}: Props) {
  const [openId, setOpenId] = useState<string>(lesson.sections[0]?.id ?? "");
  const [read, setRead] = useState<Record<string, boolean>>({});

  // Reset ao trocar de nó.
  useEffect(() => {
    setOpenId(lesson.sections[0]?.id ?? "");
    setRead({});
  }, [nodeId, lesson]);

  useEffect(() => {
    if (!preferredSectionId) return;
    setOpenId(preferredSectionId);
  }, [preferredSectionId]);

  const total = lesson.sections.length;
  const doneCount = lesson.sections.filter((s) => read[s.id]).length;
  const allRead = doneCount === total && total > 0;

  useEffect(() => {
    onProgressChange?.(doneCount, total);
  }, [doneCount, onProgressChange, total]);

  function toggle(id: string) {
    setOpenId((cur) => (cur === id ? "" : id));
  }

  function markRead(id: string) {
    setRead((r) => {
      if (r[id]) return r;
      const next = { ...r, [id]: true };
      if (Object.keys(next).length === total) onComplete?.();
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Cabeçalho da lição */}
      <div>
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5" /> Material de estudo
        </div>
        <h3 className="mt-1 text-lg font-semibold">
          Aprenda antes de praticar
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {lesson.intro}
        </p>
      </div>

      {/* Objetivos */}
      <div className="rounded-xl border border-border bg-card/60 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Target className="h-3.5 w-3.5" /> Objetivos de aprendizagem
        </div>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {lesson.objectives.map((o, i) => (
            <li
              key={i}
              className="flex items-start gap-2 text-xs leading-relaxed text-foreground/90"
            >
              <span className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{o}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Progresso */}
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${(doneCount / Math.max(1, total)) * 100}%` }}
          />
        </div>
        <span className="font-mono tabular-nums">
          {doneCount}/{total} lidas
        </span>
      </div>

      {/* Seções (accordion) */}
      <div className="flex flex-col gap-3">
        {lesson.sections.map((s, idx) => {
          const isOpen = openId === s.id;
          const isRead = !!read[s.id];
          return (
            <div
              key={s.id}
              className={cn(
                "overflow-hidden rounded-xl border bg-card/40 transition",
                isOpen ? "border-primary/40" : "border-border",
              )}
            >
              <button
                onClick={() => toggle(s.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/40"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-mono font-semibold",
                      isRead
                        ? "bg-success/15 text-success"
                        : "bg-primary/10 text-primary",
                    )}
                  >
                    {isRead ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">
                      {s.title}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {s.summary}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                    isOpen && "rotate-180",
                  )}
                />
              </button>

              {isOpen && (
                <div className="space-y-4 border-t border-border/60 px-4 py-4">
                  <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
                    {s.body.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>

                  {s.examples.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <TerminalIcon className="h-3 w-3" /> Exemplos práticos
                      </div>
                      <div className="overflow-hidden rounded-lg border border-border bg-background/80 font-mono text-xs">
                        {s.examples.map((ex, i) => (
                          <div
                            key={i}
                            className={cn(
                              "px-3 py-2",
                              i > 0 && "border-t border-border/60",
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-primary">$</span>
                              <span className="text-foreground">
                                {ex.command}
                              </span>
                            </div>
                            {ex.output && (
                              <pre className="mt-1 whitespace-pre-wrap pl-4 text-muted-foreground">
                                {ex.output}
                              </pre>
                            )}
                            {ex.comment && (
                              <div className="mt-1 pl-4 text-[11px] italic text-muted-foreground/80">
                                # {ex.comment}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {s.analogy && (
                    <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-foreground/90">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>
                        <strong className="text-primary">Analogia:</strong>{" "}
                        {s.analogy}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      onClick={() => markRead(s.id)}
                      disabled={isRead}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
                        isRead
                          ? "bg-success/15 text-success"
                          : "bg-primary text-primary-foreground hover:bg-primary/90",
                      )}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isRead ? "Seção concluída" : "Marcar como lida"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Takeaway */}
      <div className="rounded-xl border border-success/30 bg-success/5 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-success">
          <Sparkles className="h-3.5 w-3.5" /> Resumo
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">
          {lesson.takeaway}
        </p>
      </div>

      {/* CTA avançar */}
      {onAdvance && (
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {allRead
              ? "Você revisou todo o conteúdo. Hora de testar o que aprendeu."
              : "Você pode avançar para a avaliação teórica a qualquer momento."}
          </p>
          <button
            onClick={onAdvance}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition",
              allRead
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "border border-border bg-card/60 text-foreground hover:bg-muted/60",
            )}
          >
            Ir para avaliação teórica →
          </button>
        </div>
      )}
    </div>
  );
}
