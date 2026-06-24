import { DOMAIN_NODES, NODE_CONTENT, type NodeId } from "@/lib/its-domain";
import type {
  CohortLearnerSummary,
  MissionFrictionSummary,
  StuckLearnerSummary,
} from "@/lib/its-learner-contract";
import { totalProficiency, type ProficiencyMap } from "@/lib/its-proficiency";
import type { ClassStats } from "@/lib/its-student-model";
import {
  Activity,
  AlertTriangle,
  Flame,
  GitBranch,
  Lightbulb,
  Siren,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  activeLearners?: number;
  cohort?: string;
  proficiency: ProficiencyMap;
  stats: ClassStats;
  classSize: number;
  learners?: CohortLearnerSummary[];
  missionFriction?: MissionFrictionSummary[];
  stuckLearners?: StuckLearnerSummary[];
}

const BUG_LABEL: Record<string, string> = {
  "no-repo": "Esqueceu git init",
  "add-empty": "git add sem alvo",
  "commit-empty-stage": "Commit com staging vazia",
  "commit-no-message": "Commit sem mensagem -m",
  "push-needs-pull": "Push antes de pull",
  "checkout-missing-branch": "Checkout em branch inexistente",
  "unrelated-histories": "Esqueceu --allow-unrelated-histories",
  "unknown-subcommand": "Subcomando git inexistente",
  "not-git": "Tentou comando fora do git",
  "add-missing": "git add em arquivo inexistente",
};

export function TeacherDashboard({
  classSize,
  activeLearners = classSize,
  cohort,
  learners = [],
  missionFriction = [],
  proficiency,
  stats,
  stuckLearners = [],
}: Props) {
  const bugs = Object.entries(stats.bugCounts).sort((a, b) => b[1] - a[1]);
  const totalBugs = bugs.reduce((acc, [, n]) => acc + n, 0);
  const totalHints = Object.values(stats.hintDraws).reduce(
    (acc, current) => acc + current,
    0,
  );
  const totalSolved = Object.values(stats.solvedPerChallenge).reduce(
    (acc, current) => acc + current,
    0,
  );
  const averageOverall =
    learners.length > 0
      ? Math.round(
          learners.reduce((acc, learner) => acc + learner.overall, 0) /
            learners.length,
        )
      : 0;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <Users className="h-3.5 w-3.5" /> Painel do professor
        </div>
        <h3 className="mt-1 text-lg font-semibold">
          Diagnóstico pedagógico da turma
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Inteligência agregada sobre {classSize} aluno
          {classSize > 1 ? "s" : ""} registrado
          {classSize > 1 ? "s" : ""} em {cohort ?? "uma turma"}.
          Atualmente, {activeLearners} dele
          {activeLearners !== 1 ? "s" : ""} já têm progresso sincronizado.
        </p>
      </div>

      <section>
        <SectionHead
          icon={<Activity className="h-3.5 w-3.5" />}
          title="Leitura rápida da turma"
        >
          Resumo executivo para entender o momento da turma antes de entrar nos detalhes.
        </SectionHead>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Proficiência média"
            tone="primary"
            value={`${averageOverall}%`}
            helper="Média global de domínio entre os alunos com registro."
          />
          <MetricCard
            label="Erros conceituais"
            tone="warning"
            value={String(totalBugs)}
            helper="Quantidade total de bugs pedagógicos disparados."
          />
          <MetricCard
            label="Dicas acionadas"
            tone="warning"
            value={String(totalHints)}
            helper="Sinal útil de dependência de apoio durante a prática."
          />
          <MetricCard
            label="Missões concluídas"
            tone="success"
            value={String(totalSolved)}
            helper="Total de soluções registradas nas missões práticas."
          />
        </div>
      </section>

      <section>
        <SectionHead
          icon={<Users className="h-3.5 w-3.5" />}
          title="Panorama dos alunos"
        >
          Quem já avançou, em qual módulo está e quanto já dominou da trilha.
        </SectionHead>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {learners.length === 0 ? (
            <div className="rounded-xl border border-border bg-card/40 p-4 text-sm text-muted-foreground md:col-span-2 xl:col-span-3">
              Nenhum aluno da turma foi encontrado no banco ainda.
            </div>
          ) : (
            learners.map((learner) => {
              const activeNode = learner.activeNode
                ? DOMAIN_NODES.find((node) => node.id === learner.activeNode)
                : null;

              return (
                <div
                  key={learner.learnerId}
                  className="rounded-xl border border-border bg-card/40 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        {learner.displayName}
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {learner.hasProgress
                          ? activeNode
                            ? `Atualmente em ${activeNode.title}`
                            : "Progresso iniciado"
                          : "Ainda sem progresso sincronizado"}
                      </div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                      {learner.overall}%
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] uppercase tracking-wider text-muted-foreground">
                    <span>
                      {learner.masteredCount} nó
                      {learner.masteredCount !== 1 ? "s" : ""} dominado
                      {learner.masteredCount !== 1 ? "s" : ""}
                    </span>
                    <span>
                      {learner.activeNode
                        ? `Nó ${learner.activeNode}`
                        : "Sem nó"}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
        <SectionHead
          icon={<Siren className="h-3.5 w-3.5" />}
          title="Alunos pedindo intervenção"
        >
          Quem está emitindo mais sinais de travamento agora, considerando bugs,
          dicas e reinícios de tentativa.
        </SectionHead>
          <div className="mt-3 grid gap-3">
            {stuckLearners.length === 0 ? (
              <div className="rounded-xl border border-border bg-card/40 p-4 text-sm text-muted-foreground">
                Ainda não há sinais fortes de travamento registrados nesta
                turma.
              </div>
            ) : (
              stuckLearners.map((learner) => (
                <div
                  key={learner.learnerId}
                  className="rounded-xl border border-border bg-card/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        {learner.displayName}
                      </div>
                      <div className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                        {learner.activeNode
                          ? `Nó ${learner.activeNode}`
                          : "Sem nó ativo"}{" "}
                        {learner.activeChallengeId
                          ? `· ${learner.activeChallengeId}`
                          : ""}
                      </div>
                    </div>
                    <span className="rounded-full bg-warning/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-warning">
                      {learner.overall}%
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-foreground/90">
                    {learner.reason}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <span>{learner.bugEvents} bugs</span>
                    <span>{learner.hintEvents} dicas</span>
                    <span>{learner.attemptStarts} tentativas</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <SectionHead
            icon={<AlertTriangle className="h-3.5 w-3.5" />}
            title="Fricção por missão"
          >
            Missões que mais acumulam tentativas, bugs e uso de dicas.
          </SectionHead>
          <div className="mt-3 grid gap-3">
            {missionFriction.length === 0 ? (
              <div className="rounded-xl border border-border bg-card/40 p-4 text-sm text-muted-foreground">
                Ainda não há dados históricos suficientes para ranquear as
                missões.
              </div>
            ) : (
              missionFriction.map((mission) => (
                <div
                  key={mission.challengeId}
                  className="rounded-xl border border-border bg-card/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        {mission.challengeId}
                      </div>
                      <div className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                        Nó {mission.nodeId}
                      </div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                      {mission.completionRate}% conclusão
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <span>{mission.attempts} tentativas</span>
                    <span>{mission.solveEvents} soluções</span>
                    <span>{mission.bugEvents} bugs</span>
                    <span>{mission.hintEvents} dicas</span>
                  </div>
                  <div className="mt-3 text-sm text-foreground/90">
                    Média de {mission.avgHintsPerSolve} dica(s) por solução
                    registrada.
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Mapa de calor do grafo */}
      <section>
        <SectionHead
          icon={<Flame className="h-3.5 w-3.5" />}
          title="Domínio por módulo"
        >
          Em vermelho ficam os módulos com menor domínio médio da turma.
        </SectionHead>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DOMAIN_NODES.map((n) => {
            const total = totalProficiency(proficiency[n.id]);
            const heat = 100 - total;
            const tone =
              heat >= 70
                ? "border-destructive/50 bg-destructive/15 text-destructive"
                : heat >= 40
                  ? "border-warning/50 bg-warning/15 text-warning"
                  : "border-success/40 bg-success/10 text-success";
            return (
              <div key={n.id} className={cn("rounded-xl border p-4", tone)}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs">Nó {n.id}</span>
                  <span className="font-mono text-xs tabular-nums">
                    {heat}% de lacuna
                  </span>
                </div>
                <div className="mt-2 text-sm font-semibold">{n.title}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background/40">
                  <div
                    className="h-full rounded-full bg-current"
                    style={{ width: `${heat}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] uppercase tracking-wider opacity-80">
                  <span>{stats.attemptsPerNode[n.id] ?? 0} tentativas</span>
                  <span>domínio {total}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ranking de buggy rules */}
      <section>
        <SectionHead
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
          title="Erros conceituais mais frequentes"
        >
          Os erros mais repetidos ajudam a localizar onde a explicação ainda não assentou.
        </SectionHead>
        <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card/40">
          {bugs.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-muted-foreground">
              Nenhum erro registrado ainda. Faça experimentos no terminal para
              alimentar este painel.
            </div>
          ) : (
            bugs.map(([bug, count], i) => {
              const pct = totalBugs ? (count / totalBugs) * 100 : 0;
              return (
                <div
                  key={bug}
                  className={cn(
                    "flex items-center gap-3 px-4 py-2.5 text-xs",
                    i > 0 && "border-t border-border/60",
                  )}
                >
                  <span className="w-6 font-mono text-muted-foreground">
                    #{i + 1}
                  </span>
                  <span className="w-56 truncate font-medium">
                    {BUG_LABEL[bug] ?? bug}
                  </span>
                  <div className="flex-1">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-destructive"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <span className="w-20 text-right font-mono tabular-nums text-muted-foreground">
                    {count} × · {pct.toFixed(0)}%
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Uso de dicas por desafio */}
      <section>
        <SectionHead
          icon={<Lightbulb className="h-3.5 w-3.5" />}
          title="Dependência de dicas por cenário"
        >
          Cenários com muitas pistas acionadas sugerem que a teoria correspondente precisa de reforço.
        </SectionHead>
        <div className="mt-3 grid gap-2">
          {DOMAIN_NODES.flatMap((n) =>
            NODE_CONTENT[n.id as NodeId].practicals.map((p) => {
              const draws = stats.hintDraws[p.id] ?? 0;
              const solved = stats.solvedPerChallenge[p.id] ?? 0;
              const avg = solved ? (draws / solved).toFixed(1) : "—";
              const maxDraws = p.hints.length;
              const pct = Math.min(
                100,
                (draws / Math.max(1, maxDraws * Math.max(1, solved))) * 100,
              );
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card/40 px-3 py-2 text-xs"
                >
                  <span className="font-mono text-muted-foreground">
                    {p.id}
                  </span>
                  <span className="w-48 truncate font-medium">{p.brief}</span>
                  <div className="flex-1">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-warning"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <span className="w-44 text-right font-mono tabular-nums text-muted-foreground">
                    {draws} dicas · média {avg}/aluno
                  </span>
                </div>
              );
            }),
          )}
        </div>
      </section>

      {/* Atividade global */}
      <section>
        <SectionHead
          icon={<Activity className="h-3.5 w-3.5" />}
          title="Volume de interação"
        >
          Quantidade bruta de comandos e tentativas por módulo.
        </SectionHead>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DOMAIN_NODES.map((n) => (
            <div
              key={n.id}
              className="rounded-xl border border-border bg-card/40 p-4"
            >
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <GitBranch className="h-3.5 w-3.5 text-primary" /> Nó {n.id}
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">
                {stats.attemptsPerNode[n.id] ?? 0}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                comandos enviados
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  helper,
  tone,
}: {
  label: string;
  value: string;
  helper: string;
  tone: "primary" | "warning" | "success";
}) {
  const toneClasses =
    tone === "warning"
      ? "border-warning/30 bg-warning/10 text-warning"
      : tone === "success"
        ? "border-success/30 bg-success/10 text-success"
        : "border-primary/30 bg-primary/10 text-primary";

  return (
    <div className={cn("rounded-xl border p-4", toneClasses)}>
      <div className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
        {label}
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums">{value}</div>
      <p className="mt-2 text-xs leading-relaxed text-foreground/80">
        {helper}
      </p>
    </div>
  );
}

function SectionHead({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
        {icon} {title}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{children}</p>
    </div>
  );
}
