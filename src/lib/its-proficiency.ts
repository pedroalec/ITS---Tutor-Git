import type { NodeId, PracticalChallenge } from "./its-domain";
import { DOMAIN_NODES } from "./its-domain";

export interface NodeProficiency {
  theory: number; // 0-100
  practical: number; // 0-100
}

export type ProficiencyMap = Record<NodeId, NodeProficiency>;
export type MissionStatus =
  | "locked"
  | "available"
  | "in_progress"
  | "completed";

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

export function theoryGainForAnswer(
  questionCount: number,
  firstTry: boolean,
): number {
  if (questionCount <= 0) return 0;
  const weight = firstTry ? 1 : 0.5;
  return (100 / questionCount) * weight;
}

export function practicalGainForChallenge(
  challenges: PracticalChallenge[],
  challenge: PracticalChallenge,
  hintsUsed: number,
): number {
  const totalReward = challenges.reduce((sum, item) => sum + item.reward, 0);
  if (totalReward <= 0) return 0;

  const rawReward = Math.max(
    0,
    challenge.reward - hintsUsed * challenge.hintPenalty,
  );
  return (rawReward / totalReward) * 100;
}

export function remainingToUnlock(total: number): number {
  return Math.max(0, UNLOCK_THRESHOLD - total);
}

export function nextNodeId(current: NodeId): NodeId | null {
  const idx = DOMAIN_NODES.findIndex((node) => node.id === current);
  if (idx === -1 || idx === DOMAIN_NODES.length - 1) return null;
  return DOMAIN_NODES[idx + 1]?.id ?? null;
}

export function missionStatus({
  completed,
  locked,
  started,
}: {
  completed: boolean;
  locked?: boolean;
  started: boolean;
}): MissionStatus {
  if (locked) return "locked";
  if (completed) return "completed";
  if (started) return "in_progress";
  return "available";
}
