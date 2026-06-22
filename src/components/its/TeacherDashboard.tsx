import { DOMAIN_NODES, NODE_CONTENT, type NodeId } from "@/lib/its-domain";
import { totalProficiency, type ProficiencyMap } from "@/lib/its-proficiency";
import { Activity, AlertTriangle, Flame, GitBranch, Lightbulb, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ClassStats {
  /** bug → contagem global da turma */
  bugCounts: Record<string, number>;
  /** challengeId → quantos cartões de dica foram puxados */
  hintDraws: Record<string, number>;
  /** nodeId → tentativas (qualquer comando enviado) */
  attemptsPerNode: Record<string, number>;
  /** challengeId → resolvidos */
  solvedPerChallenge: Record<string, number>;
}

interface Props {
  proficiency: ProficiencyMap;
  stats: ClassStats;
  classSize: number;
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

export function TeacherDashboard({ proficiency, stats, classSize }: Props) {
  const bugs = Object.entries(stats.bugCounts).sort((a, b) => b[1] - a[1]);
  const totalBugs = bugs.reduce((acc, [, n]) => acc + n, 0);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <Users className="h-3.5 w-3.5" /> Painel do professor
        </div>
        <h3 className="mt-1 text-lg font-semibold">Diagnóstico pedagógico da turma</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Inteligência agregada sobre {classSize} aluno{classSize > 1 ? "s" : ""} simulados — cruzando proficiência por nó,
          buggy rules disparadas e uso de dicas.
        </p>
      </div>

      {/* Mapa de calor do grafo */}
      <section>
        <SectionHead icon={<Flame className="h-3.5 w-3.5" />} title="Mapa de calor do grafo">
          Nós em vermelho concentram alunos travados (baixa proficiência prática).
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
                  <span className="font-mono text-xs tabular-nums">{heat}% travado</span>
                </div>
                <div className="mt-2 text-sm font-semibold">{n.title}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background/40">
                  <div className="h-full rounded-full bg-current" style={{ width: `${heat}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] uppercase tracking-wider opacity-80">
                  <span>{stats.attemptsPerNode[n.id] ?? 0} tentativas</span>
                  <span>proficiência {total}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ranking de buggy rules */}
      <section>
        <SectionHead icon={<AlertTriangle className="h-3.5 w-3.5" />} title="Ranking de buggy rules">
          Erros conceituais mais frequentes — indicam reforço teórico necessário.
        </SectionHead>
        <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card/40">
          {bugs.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-muted-foreground">
              Nenhum erro registrado ainda. Faça experimentos no terminal para alimentar este painel.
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
                  <span className="w-6 font-mono text-muted-foreground">#{i + 1}</span>
                  <span className="w-56 truncate font-medium">{BUG_LABEL[bug] ?? bug}</span>
                  <div className="flex-1">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-destructive" style={{ width: `${pct}%` }} />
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
        <SectionHead icon={<Lightbulb className="h-3.5 w-3.5" />} title="Uso de dicas por cenário">
          Cenários com muitas pistas puxadas sugerem que a aula teórica correspondente precisa ser reforçada.
        </SectionHead>
        <div className="mt-3 grid gap-2">
          {DOMAIN_NODES.flatMap((n) =>
            NODE_CONTENT[n.id as NodeId].practicals.map((p) => {
              const draws = stats.hintDraws[p.id] ?? 0;
              const solved = stats.solvedPerChallenge[p.id] ?? 0;
              const avg = solved ? (draws / solved).toFixed(1) : "—";
              const maxDraws = p.hints.length;
              const pct = Math.min(100, (draws / Math.max(1, maxDraws * Math.max(1, solved))) * 100);
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card/40 px-3 py-2 text-xs"
                >
                  <span className="font-mono text-muted-foreground">{p.id}</span>
                  <span className="w-48 truncate font-medium">{p.brief}</span>
                  <div className="flex-1">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-warning" style={{ width: `${pct}%` }} />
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
        <SectionHead icon={<Activity className="h-3.5 w-3.5" />} title="Pulso da turma">
          Volume bruto de interação por nó do domínio.
        </SectionHead>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DOMAIN_NODES.map((n) => (
            <div key={n.id} className="rounded-xl border border-border bg-card/40 p-4">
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
