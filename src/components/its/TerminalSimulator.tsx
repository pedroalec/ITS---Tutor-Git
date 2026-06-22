import { useEffect, useRef, useState } from "react";
import {
  BUG_INTERVENTIONS,
  applyScenario,
  initialState,
  runCommand,
  type SimState,
} from "@/lib/git-simulator";
import type { PracticalChallenge } from "@/lib/its-domain";
import { HintDeck } from "./HintDeck";
import { CommitGraph } from "./CommitGraph";
import { cn } from "@/lib/utils";
import { RotateCcw, Terminal as TerminalIcon, Trophy, AlertTriangle } from "lucide-react";

interface Line {
  kind: "prompt" | "stdout" | "stderr" | "system";
  text: string;
}

interface Props {
  challenge: PracticalChallenge;
  onSolved: (hintsUsed: number) => void;
  onBug: (bug: string) => void;
  onHintDrawn: (hintIndex: number) => void;
}

export function TerminalSimulator({ challenge, onSolved, onBug, onHintDrawn }: Props) {
  const [state, setState] = useState<SimState>(() => applyScenario(initialState(), challenge.setup));
  const [history, setHistory] = useState<Line[]>([
    { kind: "system", text: `Cenário: ${challenge.scenario}` },
  ]);
  const [input, setInput] = useState("");
  const [executed, setExecuted] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [intervention, setIntervention] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fresh = applyScenario(initialState(), challenge.setup);
    setState(fresh);
    setHistory([{ kind: "system", text: `Cenário: ${challenge.scenario}` }]);
    setExecuted([]);
    setSolved(false);
    setHintsUsed(0);
    setIntervention(null);
  }, [challenge.id, challenge.setup, challenge.scenario]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [history]);

  function submit() {
    const raw = input.trim();
    if (!raw) return;
    const result = runCommand(raw, state);
    setState(result.state);

    setHistory((h) => [
      ...h,
      { kind: "prompt", text: raw },
      ...(result.output
        ? [{ kind: result.error ? ("stderr" as const) : ("stdout" as const), text: result.output }]
        : []),
    ]);

    const nextExecuted = result.error ? executed : [...executed, raw];
    setExecuted(nextExecuted);

    if (result.bug) {
      const msg = BUG_INTERVENTIONS[result.bug];
      if (msg) {
        setIntervention(msg);
        onBug(result.bug);
      }
    } else {
      setIntervention(null);
    }

    if (!solved && challenge.validate(result.state, nextExecuted)) {
      setSolved(true);
      setHistory((h) => [
        ...h,
        { kind: "system", text: "✓ Desafio validado: estado final correto." },
      ]);
      onSolved(hintsUsed);
    }
    setInput("");
  }

  function reset() {
    const fresh = applyScenario(initialState(), challenge.setup);
    setState(fresh);
    setHistory([{ kind: "system", text: `Cenário: ${challenge.scenario}` }]);
    setExecuted([]);
    setSolved(false);
    setIntervention(null);
  }

  function handleHint(idx: number) {
    setHintsUsed(idx + 1);
    onHintDrawn(idx);
    setHistory((h) => [
      ...h,
      { kind: "system", text: `Pista ${idx + 1}: ${challenge.hints[idx]}` },
    ]);
  }

  const diffStyle =
    challenge.difficulty === "desastre"
      ? "border-destructive/40 bg-destructive/10 text-destructive"
      : challenge.difficulty === "padrão"
        ? "border-primary/40 bg-primary/10 text-primary"
        : "border-success/40 bg-success/10 text-success";

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <TerminalIcon className="h-3.5 w-3.5" /> Desafio prático
            <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px]", diffStyle)}>
              {challenge.difficulty === "desastre" && <AlertTriangle className="h-3 w-3" />}
              {challenge.difficulty}
            </span>
          </div>
          <h3 className="mt-1 text-lg font-semibold">{challenge.brief}</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{challenge.scenario}</p>
        </div>
        <button
          onClick={reset}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reiniciar
        </button>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Coluna esquerda: terminal + grafo */}
        <div className="flex min-h-0 flex-col gap-3">
          <div
            className="terminal-glow scanline relative flex h-[320px] flex-col overflow-hidden rounded-xl"
            style={{ backgroundColor: "var(--color-terminal)" }}
            onClick={() => inputRef.current?.focus()}
          >
            <div className="flex items-center gap-1.5 border-b border-white/5 px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-green-500/80" />
              <span className="ml-3 font-mono text-[11px] text-terminal-muted">
                student@gittutor: ~/project ({state.currentBranch})
              </span>
              {solved && (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                  <Trophy className="h-3 w-3" /> resolvido
                </span>
              )}
            </div>

            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed"
              style={{ color: "var(--color-terminal-foreground)" }}
            >
              {history.map((line, i) => (
                <div key={i} className="whitespace-pre-wrap">
                  {line.kind === "prompt" && (
                    <>
                      <span style={{ color: "var(--color-terminal-prompt)" }}>➜</span>{" "}
                      <span style={{ color: "var(--color-terminal-muted)" }}>
                        ~/project ({state.currentBranch})
                      </span>{" "}
                      <span>{line.text}</span>
                    </>
                  )}
                  {line.kind === "stdout" && <span>{line.text}</span>}
                  {line.kind === "stderr" && (
                    <span style={{ color: "var(--color-terminal-error)" }}>{line.text}</span>
                  )}
                  {line.kind === "system" && (
                    <span style={{ color: "var(--color-terminal-muted)" }}>{`// ${line.text}`}</span>
                  )}
                </div>
              ))}

              <div className="mt-1 flex items-center">
                <span style={{ color: "var(--color-terminal-prompt)" }}>➜</span>
                <span className="ml-2" style={{ color: "var(--color-terminal-muted)" }}>
                  ~/project ({state.currentBranch})
                </span>
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                  autoFocus
                  spellCheck={false}
                  className="ml-2 flex-1 bg-transparent font-mono text-[13px] outline-none"
                  style={{ color: "var(--color-terminal-foreground)" }}
                  placeholder="digite um comando git..."
                />
              </div>
            </div>
          </div>

          {intervention && (
            <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-warning">
                Intervenção pedagógica · Buggy Rule detectada
              </div>
              <p className="text-foreground/90">{intervention}</p>
            </div>
          )}

          <CommitGraph state={state} />
        </div>

        {/* Coluna direita: baralho de dicas */}
        <HintDeck
          challengeId={challenge.id}
          hints={challenge.hints}
          penalty={challenge.hintPenalty}
          disabled={solved}
          onReveal={handleHint}
        />
      </div>
    </div>
  );
}
