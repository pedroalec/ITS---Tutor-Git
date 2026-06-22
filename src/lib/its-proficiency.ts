import type { NodeId } from "./its-domain";
import { DOMAIN_NODES } from "./its-domain";

export interface NodeProficiency {
  theory: number; // 0-100
  practical: number; // 0-100
}

export type ProficiencyMap = Record<NodeId, NodeProficiency>;

export const INITIAL_PROFICIENCY: ProficiencyMap = {
  A: { theory: 0, practical: 0 },
  B: { theory: 0, practical: 0 },
  C: { theory: 0, practical: 0 },
  D: { theory: 0, practical: 0 },
};

export const THEORY_WEIGHT = 0.4;
export const PRACTICAL_WEIGHT = 0.6;
export const UNLOCK_THRESHOLD = 80;

export function totalProficiency(p: NodeProficiency): number {
  return Math.round(p.theory * THEORY_WEIGHT + p.practical * PRACTICAL_WEIGHT);
}

export function isUnlocked(id: NodeId, map: ProficiencyMap): boolean {
  const node = DOMAIN_NODES.find((n) => n.id === id);
  if (!node?.prereq) return true;
  return totalProficiency(map[node.prereq]) >= UNLOCK_THRESHOLD;
}

export function clamp(n: number) {
  return Math.max(0, Math.min(100, n));
}
