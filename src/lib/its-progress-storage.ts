import type { ITSProgressSnapshotContract } from "./its-progress-contract";
import type { NodeId } from "./its-domain";
import type { ClassStats, LessonProgressMap } from "./its-student-model";
import type { ProficiencyMap } from "./its-proficiency";

export type ITSTab = "lesson" | "theory" | "practical";
export type ITSView = "student" | "teacher";

export interface ITSProgressSnapshot extends ITSProgressSnapshotContract {
  version: 1;
  savedAt: string;
  view: ITSView;
  active: NodeId;
  tab: ITSTab;
  practicalIdx: number;
  proficiency: ProficiencyMap;
  theoryScores: Record<string, number>;
  lessonCompleted: Record<NodeId, boolean>;
  lessonProgress: LessonProgressMap;
  challengeScores: Record<string, number>;
  stats: ClassStats;
}

const STORAGE_KEY = "gittutor:its-progress:v1";

export function loadITSProgress(learnerId?: string): ITSProgressSnapshot | null {
  if (!canUseStorage()) return null;

  try {
    const raw = window.localStorage.getItem(buildStorageKey(learnerId));
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<ITSProgressSnapshot>;
    if (parsed.version !== 1) return null;
    if (!parsed.proficiency || !parsed.lessonCompleted || !parsed.stats) {
      return null;
    }

    return parsed as ITSProgressSnapshot;
  } catch (error) {
    console.error("Falha ao carregar progresso local do ITS.", error);
    return null;
  }
}

export function saveITSProgress(
  snapshot: ITSProgressSnapshot,
  learnerId?: string,
) {
  if (!canUseStorage()) return;

  try {
    window.localStorage.setItem(
      buildStorageKey(learnerId),
      JSON.stringify(snapshot),
    );
  } catch (error) {
    console.error("Falha ao salvar progresso local do ITS.", error);
  }
}

export function clearITSProgress(learnerId?: string) {
  if (!canUseStorage()) return;

  try {
    window.localStorage.removeItem(buildStorageKey(learnerId));
  } catch (error) {
    console.error("Falha ao limpar progresso local do ITS.", error);
  }
}

function buildStorageKey(learnerId?: string) {
  return learnerId ? `${STORAGE_KEY}:${learnerId}` : STORAGE_KEY;
}

function canUseStorage() {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}
