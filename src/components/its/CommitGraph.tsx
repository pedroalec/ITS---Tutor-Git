import { useMemo } from "react";
import type { SimState, SimCommit } from "@/lib/git-simulator";
import { GitCommit } from "lucide-react";

interface Props {
  state: SimState;
}

const LANE_COLORS = [
  "var(--color-primary)",
  "var(--color-success)",
  "oklch(0.72 0.18 280)",
  "oklch(0.78 0.18 200)",
  "oklch(0.78 0.16 320)",
  "var(--color-warning)",
];

/**
 * Visualizador da árvore de commits em tempo real.
 * Layout: cada commit ocupa uma linha (y), branches viram colunas (x).
 */
export function CommitGraph({ state }: Props) {
  const { rows, branchLanes, width, height } = useLayout(state);
  const cw = 60; // largura por lane
  const rh = 36; // altura por linha

  if (!state.commits.length) {
    return (
      <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/30 p-6 text-center">
        <GitCommit className="h-7 w-7 text-muted-foreground/50" />
        <p className="mt-2 text-xs text-muted-foreground">
          O grafo de commits aparecerá aqui assim que você criar o primeiro commit.
        </p>
      </div>
    );
  }

  const w = Math.max(width * cw + 200, 320);
  const h = height * rh + 30;

  // mapa id → posição
  const pos = new Map<string, { x: number; y: number; lane: number }>();
  rows.forEach((row, i) => {
    const lane = branchLanes[row.commit.branch] ?? 0;
    pos.set(row.commit.id, { x: lane * cw + 30, y: i * rh + 20, lane });
  });

  const lanesUsed = Object.entries(branchLanes).sort((a, b) => a[1] - b[1]);

  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-card/40">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <GitCommit className="h-3.5 w-3.5 text-primary" /> Árvore de commits
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {lanesUsed.map(([name, lane]) => (
            <span key={name} className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: LANE_COLORS[lane % LANE_COLORS.length] }}
              />
              {name}
              {state.currentBranch === name && (
                <span className="rounded bg-primary/15 px-1 py-0.5 text-[9px] font-bold text-primary">HEAD</span>
              )}
            </span>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3">
        <svg width={w} height={h} className="block">
          {/* arestas pai → filho */}
          {rows.map((row) => {
            const cPos = pos.get(row.commit.id)!;
            return row.commit.parents.map((pid) => {
              const pPos = pos.get(pid);
              if (!pPos) return null;
              const color = LANE_COLORS[cPos.lane % LANE_COLORS.length];
              const d =
                pPos.lane === cPos.lane
                  ? `M ${cPos.x} ${cPos.y} L ${pPos.x} ${pPos.y}`
                  : // curva entre lanes
                    `M ${cPos.x} ${cPos.y} C ${cPos.x} ${(cPos.y + pPos.y) / 2}, ${pPos.x} ${(cPos.y + pPos.y) / 2}, ${pPos.x} ${pPos.y}`;
              return (
                <path
                  key={`${row.commit.id}-${pid}`}
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                  opacity={0.7}
                />
              );
            });
          })}
          {/* nós + labels */}
          {rows.map((row) => {
            const p = pos.get(row.commit.id)!;
            const color = LANE_COLORS[p.lane % LANE_COLORS.length];
            const isHead = state.head === row.commit.id;
            const isMerge = row.commit.parents.length > 1;
            const labelX = Math.max(...Object.values(branchLanes)) * cw + 50;
            return (
              <g key={row.commit.id}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isMerge ? 7 : 5}
                  fill={isMerge ? "var(--color-background)" : color}
                  stroke={color}
                  strokeWidth={isHead ? 3 : 2}
                />
                {isHead && (
                  <circle cx={p.x} cy={p.y} r={10} fill="none" stroke={color} strokeWidth="1" opacity={0.4} />
                )}
                <text
                  x={labelX}
                  y={p.y + 1}
                  dominantBaseline="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="11"
                  fill="var(--color-muted-foreground)"
                >
                  <tspan fill={color} fontWeight="600">{row.commit.id.slice(0, 7)}</tspan>
                  <tspan dx="8" fill="var(--color-foreground)">{truncate(row.commit.message, 38)}</tspan>
                  {row.commit.tag && (
                    <tspan dx="6" fill="var(--color-warning)">[{row.commit.tag}]</tspan>
                  )}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}

function useLayout(state: SimState) {
  return useMemo(() => {
    // ordenar por ordem de inserção (state.commits já está em ordem)
    const rows = state.commits.map((c) => ({ commit: c }));
    const branchLanes: Record<string, number> = {};
    let lane = 0;
    // descobre lanes pela ordem do primeiro aparecimento
    for (const c of state.commits) {
      if (branchLanes[c.branch] === undefined) branchLanes[c.branch] = lane++;
    }
    const width = lane;
    const height = rows.length;
    return { rows, branchLanes, width, height };
  }, [state.commits, state.branchHeads, state.currentBranch]);
}

export type { SimCommit };
