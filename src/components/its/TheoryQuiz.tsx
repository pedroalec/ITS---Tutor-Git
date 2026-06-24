import { useEffect, useState } from "react";
import type { QuizQuestion } from "@/lib/its-domain";
import { cn } from "@/lib/utils";
import { BookOpen, Check, X } from "lucide-react";

interface Props {
  questions: QuizQuestion[];
  /** Chamado para cada questão respondida; firstTry = acertou de primeira sem revisar */
  onAnswered: (questionId: string, correct: boolean, firstTry: boolean) => void;
}

interface QState {
  selected?: number;
  attempted: boolean;
  firstTry: boolean;
  correct: boolean;
}

export function TheoryQuiz({ questions, onAnswered }: Props) {
  const [states, setStates] = useState<Record<string, QState>>({});

  useEffect(() => {
    setStates({});
  }, [questions]);

  function choose(q: QuizQuestion, idx: number) {
    setStates((prev) => {
      const cur = prev[q.id];
      if (cur?.correct) return prev;
      const correct = idx === q.answer;
      const firstTry = !cur && correct;
      const next: QState = {
        selected: idx,
        attempted: true,
        firstTry: cur?.firstTry ?? firstTry,
        correct,
      };
      if (correct && !cur?.correct) {
        onAnswered(q.id, true, next.firstTry);
      } else if (!correct) {
        onAnswered(q.id, false, false);
      }
      return { ...prev, [q.id]: next };
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5" /> Avaliação teórica
        </div>
        <h3 className="mt-1 text-lg font-semibold">Decida qual comando aplicar</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Acerto de primeira contribui mais para sua proficiência teórica.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {questions.map((q, qi) => {
          const s = states[q.id];
          const tone =
            q.difficulty === "difícil"
              ? "bg-destructive/10 text-destructive"
              : q.difficulty === "médio"
                ? "bg-warning/10 text-warning"
                : "bg-success/10 text-success";
          return (
            <div key={q.id} className="rounded-xl border border-border bg-card/60 p-4">
              <div className="mb-3 flex items-start gap-3">
                <span className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {String(qi + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                        tone,
                      )}
                    >
                      {q.difficulty}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium leading-relaxed">
                    {q.prompt}
                  </p>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, i) => {
                  const isSel = s?.selected === i;
                  const reveal = s?.correct;
                  const isAnswer = i === q.answer;
                  return (
                    <button
                      key={i}
                      onClick={() => choose(q, i)}
                      disabled={s?.correct}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition",
                        "border-border bg-background/40 hover:border-primary/40 hover:bg-background",
                        isSel && !reveal && s?.attempted && !s?.correct && "border-destructive/60 bg-destructive/10 text-destructive-foreground",
                        reveal && isAnswer && "border-success/60 bg-success/10 text-success",
                        s?.correct && !isAnswer && "opacity-60",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <code className="font-mono text-xs text-muted-foreground">
                          {String.fromCharCode(65 + i)}
                        </code>
                        <span>{opt}</span>
                      </span>
                      {reveal && isAnswer && <Check className="h-4 w-4 text-success" />}
                      {isSel && s?.attempted && !s?.correct && <X className="h-4 w-4 text-destructive" />}
                    </button>
                  );
                })}
              </div>
              {s?.attempted && (
                <div
                  className={cn(
                    "mt-3 rounded-md px-3 py-2 text-xs",
                    s.correct
                      ? "bg-success/10 text-success"
                      : "bg-destructive/10 text-destructive",
                  )}
                >
                  {s.correct ? "Correto. " : "Ainda não. "}
                  {s.correct ? q.rationale : "Tente novamente — pense no comando exato."}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
