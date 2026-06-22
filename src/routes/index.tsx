import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { DomainGraph } from "@/components/its/DomainGraph";
import { TheoryQuiz } from "@/components/its/TheoryQuiz";
import { TerminalSimulator } from "@/components/its/TerminalSimulator";
import { LessonView } from "@/components/its/LessonView";
import { TeacherDashboard, type ClassStats } from "@/components/its/TeacherDashboard";
import { DOMAIN_NODES, NODE_CONTENT, type NodeId, type PracticalChallenge } from "@/lib/its-domain";
import {
  INITIAL_PROFICIENCY,
  PRACTICAL_WEIGHT,
  THEORY_WEIGHT,
  UNLOCK_THRESHOLD,
  clamp,
  totalProficiency,
  type ProficiencyMap,
} from "@/lib/its-proficiency";
import {
  AlertTriangle,
  BookOpen,
  Brain,
  GitBranch,
  GraduationCap,
  Lightbulb,
  Sparkles,
  Terminal,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GitTutor — ITS para Fundamentos do Git" },
      {
        name: "description",
        content:
          "Sistema Tutor Inteligente que ensina Git através de teoria, terminal simulado, dicas progressivas e visualização da árvore de commits.",
      },
      { property: "og:title", content: "GitTutor — ITS para Git" },
      {
        property: "og:description",
        content: "Aprenda Git com teoria, prática, dicas progressivas e painel pedagógico.",
      },
    ],
  }),
  component: ITSPage,
});

const INITIAL_STATS: ClassStats = {
  bugCounts: {},
  hintDraws: {},
  attemptsPerNode: {},
  solvedPerChallenge: {},
};

type Tab = "lesson" | "theory" | "practical";
type View = "student" | "teacher";

function ITSPage() {
  const [view, setView] = useState<View>("student");
  const [active, setActive] = useState<NodeId>("A");
  const [proficiency, setProficiency] = useState<ProficiencyMap>(INITIAL_PROFICIENCY);
  const [tab, setTab] = useState<Tab>("lesson");
  const [practicalIdx, setPracticalIdx] = useState(0);
  const [answered, setAnswered] = useState<Record<string, boolean>>({});
  const [solvedChallenges, setSolvedChallenges] = useState<Record<string, boolean>>({});
  const [stats, setStats] = useState<ClassStats>(INITIAL_STATS);

  useEffect(() => {
    setTab("lesson");
    setPracticalIdx(0);
  }, [active]);

  const node = DOMAIN_NODES.find((n) => n.id === active)!;
  const content = NODE_CONTENT[active];
  const nodeProf = proficiency[active];
  const total = totalProficiency(nodeProf);
  const practical: PracticalChallenge = content.practicals[practicalIdx] ?? content.practicals[0];

  const overall = useMemo(() => {
    const sum = DOMAIN_NODES.reduce((acc, n) => acc + totalProficiency(proficiency[n.id]), 0);
    return Math.round(sum / DOMAIN_NODES.length);
  }, [proficiency]);

  function handleQuizAnswer(questionId: string, correct: boolean, firstTry: boolean) {
    if (!correct) return;
    if (answered[questionId]) return;
    setAnswered((a) => ({ ...a, [questionId]: true }));
    const gain = firstTry ? 10 : 5;
    setProficiency((p) => ({
      ...p,
      [active]: { ...p[active], theory: clamp(p[active].theory + gain) },
    }));
  }

  function handlePracticalSolved(hintsUsed: number) {
    if (solvedChallenges[practical.id]) return;
    setSolvedChallenges((c) => ({ ...c, [practical.id]: true }));
    const raw = practical.reward - hintsUsed * practical.hintPenalty;
    const gain = Math.max(2, raw);
    setProficiency((p) => ({
      ...p,
      [active]: { ...p[active], practical: clamp(p[active].practical + gain) },
    }));
    setStats((s) => ({
      ...s,
      solvedPerChallenge: {
        ...s.solvedPerChallenge,
        [practical.id]: (s.solvedPerChallenge[practical.id] ?? 0) + 1,
      },
    }));
  }

  function handleBug(bug: string) {
    setStats((s) => ({
      ...s,
      bugCounts: { ...s.bugCounts, [bug]: (s.bugCounts[bug] ?? 0) + 1 },
      attemptsPerNode: {
        ...s.attemptsPerNode,
        [active]: (s.attemptsPerNode[active] ?? 0) + 1,
      },
    }));
  }

  function handleHintDrawn(_idx: number) {
    setStats((s) => ({
      ...s,
      hintDraws: { ...s.hintDraws, [practical.id]: (s.hintDraws[practical.id] ?? 0) + 1 },
    }));
  }

  return (
    <div className="min-h-screen">
      <Header overall={overall} view={view} onView={setView} />

      {view === "teacher" ? (
        <main className="mx-auto max-w-[1400px] px-4 pb-12 pt-6">
          <div className="glass-panel rounded-2xl p-6">
            <TeacherDashboard
              proficiency={proficiency}
              stats={stats}
              classSize={1 /* simulação local: 1 aluno */}
            />
          </div>
        </main>
      ) : (
        <main className="mx-auto grid max-w-[1400px] grid-cols-1 gap-5 px-4 pb-12 pt-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <DomainGraph active={active} onSelect={setActive} proficiency={proficiency} />

          <section className="flex flex-col gap-5">
            <div className="glass-panel rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Nó {node.id} · {node.title}
                  </div>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight">{node.title}</h1>
                  <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{node.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {node.commands.map((c) => (
                      <code
                        key={c}
                        className="rounded-md border border-border bg-card/60 px-2 py-0.5 font-mono text-[11px] text-primary"
                      >
                        {c}
                      </code>
                    ))}
                  </div>
                </div>

                <ProficiencyDial theory={nodeProf.theory} practical={nodeProf.practical} total={total} />
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-border bg-card/40 p-1">
              <TabBtn icon={<Lightbulb className="h-4 w-4" />} active={tab === "lesson"} onClick={() => setTab("lesson")} label="Aprender" meta="Lição" />
              <TabBtn icon={<BookOpen className="h-4 w-4" />} active={tab === "theory"} onClick={() => setTab("theory")} label="Teoria" meta={`${nodeProf.theory}%`} />
              <TabBtn icon={<Terminal className="h-4 w-4" />} active={tab === "practical"} onClick={() => setTab("practical")} label="Prática" meta={`${nodeProf.practical}%`} />
            </div>

            <div className="glass-panel min-h-[520px] rounded-2xl p-6">
              {tab === "lesson" && (
                <LessonView lesson={content.lesson} nodeId={active} onAdvance={() => setTab("theory")} />
              )}
              {tab === "theory" && <TheoryQuiz questions={content.quiz} onAnswered={handleQuizAnswer} />}
              {tab === "practical" && (
                <div className="flex flex-col gap-4">
                  {content.practicals.length > 1 && (
                    <ChallengePicker
                      challenges={content.practicals}
                      active={practicalIdx}
                      solvedMap={solvedChallenges}
                      onChange={setPracticalIdx}
                    />
                  )}
                  <TerminalSimulator
                    challenge={practical}
                    onSolved={handlePracticalSolved}
                    onBug={handleBug}
                    onHintDrawn={handleHintDrawn}
                  />
                </div>
              )}
            </div>

            <PedagogyFooter />
          </section>
        </main>
      )}
    </div>
  );
}

function Header({
  overall,
  view,
  onView,
}: {
  overall: number;
  view: View;
  onView: (v: View) => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/60 bg-background/70 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <GitBranch className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">GitTutor</div>
            <div className="text-[11px] text-muted-foreground">
              Sistema Tutor Inteligente · Fundamentos do Git
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2 sm:flex">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <GraduationCap className="h-4 w-4" />
              Proficiência
            </div>
            <div className="h-2 w-32 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-all"
                style={{ width: `${overall}%` }}
              />
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums">{overall}%</span>
          </div>

          {/* View switcher */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card/60 p-0.5">
            <ViewBtn active={view === "student"} onClick={() => onView("student")} icon={<GraduationCap className="h-3.5 w-3.5" />}>
              Aluno
            </ViewBtn>
            <ViewBtn active={view === "teacher"} onClick={() => onView("teacher")} icon={<Users className="h-3.5 w-3.5" />}>
              Professor
            </ViewBtn>
          </div>
        </div>
      </div>
    </header>
  );
}

function ViewBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function ChallengePicker({
  challenges,
  active,
  solvedMap,
  onChange,
}: {
  challenges: PracticalChallenge[];
  active: number;
  solvedMap: Record<string, boolean>;
  onChange: (i: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {challenges.map((c, i) => {
        const solved = solvedMap[c.id];
        const isActive = i === active;
        const disaster = c.difficulty === "desastre";
        return (
          <button
            key={c.id}
            onClick={() => onChange(i)}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition",
              isActive
                ? "border-primary/60 bg-primary/10 text-foreground"
                : "border-border bg-card/40 text-muted-foreground hover:border-primary/30 hover:text-foreground",
            )}
          >
            {disaster && <AlertTriangle className="h-3.5 w-3.5 text-destructive" />}
            <span className="font-mono text-[10px] opacity-70">{c.id}</span>
            <span className="font-medium">{c.brief}</span>
            {solved && (
              <span className="rounded bg-success/15 px-1.5 py-0.5 text-[9px] font-bold text-success">
                resolvido
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function TabBtn({
  icon,
  label,
  meta,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  meta: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition",
        active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      {icon}
      <span>{label}</span>
      <span
        className={cn(
          "rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
          active ? "bg-black/15 text-primary-foreground" : "bg-muted text-muted-foreground",
        )}
      >
        {meta}
      </span>
    </button>
  );
}

function ProficiencyDial({ theory, practical, total }: { theory: number; practical: number; total: number }) {
  const mastered = total >= UNLOCK_THRESHOLD;
  return (
    <div className="flex shrink-0 items-center gap-4 rounded-xl border border-border bg-background/60 p-3">
      <div className="relative h-20 w-20">
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
          <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--color-muted)" strokeWidth="3" />
          <circle
            cx="18"
            cy="18"
            r="15.9155"
            fill="none"
            stroke={mastered ? "var(--color-success)" : "var(--color-primary)"}
            strokeWidth="3"
            strokeDasharray={`${total} 100`}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-lg font-bold tabular-nums">{total}</span>
          <span className="text-[9px] uppercase tracking-wider text-muted-foreground">total</span>
        </div>
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Teoria</span>
          <span className="font-mono tabular-nums">
            {theory}% <span className="text-muted-foreground/60">·{Math.round(THEORY_WEIGHT * 100)}%</span>
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Prática</span>
          <span className="font-mono tabular-nums">
            {practical}% <span className="text-muted-foreground/60">·{Math.round(PRACTICAL_WEIGHT * 100)}%</span>
          </span>
        </div>
        <div
          className={cn(
            "mt-2 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold",
            mastered ? "bg-success/15 text-success" : "bg-primary/10 text-primary",
          )}
        >
          {mastered ? "Nó dominado" : `Meta ${UNLOCK_THRESHOLD}%`}
        </div>
      </div>
    </div>
  );
}

function PedagogyFooter() {
  const items = [
    {
      icon: Brain,
      title: "Validação por estado",
      body: "Sem 'colar' a sequência: o sistema valida o estado final do repositório, como um instrutor humano faria.",
    },
    {
      icon: Lightbulb,
      title: "Dicas progressivas",
      body: "Cada cartão revelado deduz pontos da recompensa — incentivo a tentar antes de pedir ajuda.",
    },
    {
      icon: Terminal,
      title: "Cenários de desastre",
      body: "Estados pré-configurados (ex.: repositórios independentes) reproduzem desafios reais de campo.",
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {items.map((it) => (
        <div key={it.title} className="rounded-xl border border-border bg-card/40 p-4">
          <it.icon className="h-4 w-4 text-primary" />
          <div className="mt-2 text-xs font-semibold uppercase tracking-wider">{it.title}</div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{it.body}</p>
        </div>
      ))}
    </div>
  );
}
