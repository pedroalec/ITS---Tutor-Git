import {
  NODE_CONTENT,
  type NodeId,
  type PracticalChallenge,
} from "./its-domain";
import {
  INITIAL_PROFICIENCY,
  UNLOCK_THRESHOLD,
  clamp,
  missionStatus,
  practicalGainForChallenge,
  theoryGainForAnswer,
  totalProficiency,
  type MissionStatus,
  type ProficiencyMap,
} from "./its-proficiency";

export interface ClassStats {
  bugCounts: Record<string, number>;
  hintDraws: Record<string, number>;
  attemptsPerNode: Record<string, number>;
  solvedPerChallenge: Record<string, number>;
}

export interface LessonProgress {
  readCount: number;
  total: number;
}

export type LessonProgressMap = Record<NodeId, LessonProgress>;
export type LessonCompletionMap = Record<NodeId, boolean>;

export interface StudentModelState {
  proficiency: ProficiencyMap;
  theoryScores: Record<string, number>;
  lessonCompleted: LessonCompletionMap;
  lessonProgress: LessonProgressMap;
  challengeScores: Record<string, number>;
  stats: ClassStats;
}

export interface StudentMissionItem {
  id: "lesson" | "theory" | "practical";
  title: string;
  description: string;
  meta: string;
  status: MissionStatus;
}

export const INITIAL_STATS: ClassStats = {
  bugCounts: {},
  hintDraws: {},
  attemptsPerNode: {},
  solvedPerChallenge: {},
};

export const INITIAL_LESSON_PROGRESS: LessonProgressMap = {
  A: { readCount: 0, total: 0 },
  B: { readCount: 0, total: 0 },
  C: { readCount: 0, total: 0 },
  D: { readCount: 0, total: 0 },
};

export const INITIAL_LESSON_COMPLETION: LessonCompletionMap = {
  A: false,
  B: false,
  C: false,
  D: false,
};

export function createInitialStudentModelState(): StudentModelState {
  return {
    proficiency: INITIAL_PROFICIENCY,
    theoryScores: {},
    lessonCompleted: INITIAL_LESSON_COMPLETION,
    lessonProgress: INITIAL_LESSON_PROGRESS,
    challengeScores: {},
    stats: INITIAL_STATS,
  };
}

export function hydrateStudentModelState(
  snapshot: Partial<StudentModelState>,
): StudentModelState {
  const initial = createInitialStudentModelState();

  return {
    proficiency: snapshot.proficiency ?? initial.proficiency,
    theoryScores: snapshot.theoryScores ?? initial.theoryScores,
    lessonCompleted: snapshot.lessonCompleted ?? initial.lessonCompleted,
    lessonProgress: snapshot.lessonProgress ?? initial.lessonProgress,
    challengeScores: snapshot.challengeScores ?? initial.challengeScores,
    stats: snapshot.stats ?? initial.stats,
  };
}

export function buildMasterySnapshot(
  state: StudentModelState,
): Record<NodeId, number> {
  return {
    A: totalProficiency(state.proficiency.A),
    B: totalProficiency(state.proficiency.B),
    C: totalProficiency(state.proficiency.C),
    D: totalProficiency(state.proficiency.D),
  };
}

export function getNodeProgressSummary(
  state: StudentModelState,
  nodeId: NodeId,
) {
  const content = NODE_CONTENT[nodeId];
  const nodeProf = state.proficiency[nodeId];
  const theoryCompletedCount = content.quiz.filter(
    (question) => state.theoryScores[question.id] !== undefined,
  ).length;
  const practicalCompletedCount = content.practicals.filter(
    (challenge) => state.challengeScores[challenge.id] !== undefined,
  ).length;
  const lessonState = state.lessonProgress[nodeId];
  const total = totalProficiency(nodeProf);

  return {
    content,
    lessonState,
    nodeProf,
    practicalCompletedCount,
    theoryCompletedCount,
    total,
    nodeMastered: total >= UNLOCK_THRESHOLD,
  };
}

export function buildMissionItems(
  state: StudentModelState,
  nodeId: NodeId,
): StudentMissionItem[] {
  const {
    content,
    lessonState,
    practicalCompletedCount,
    theoryCompletedCount,
  } = getNodeProgressSummary(state, nodeId);

  return [
    {
      id: "lesson",
      title: "Estudo guiado",
      description:
        "Leia a lição para consolidar o contexto antes de testar comandos.",
      meta: `${lessonState.readCount}/${lessonState.total || content.lesson.sections.length} seções`,
      status: missionStatus({
        completed: state.lessonCompleted[nodeId],
        started: lessonState.readCount > 0,
      }),
    },
    {
      id: "theory",
      title: "Teoria",
      description:
        "Acerte as questões para provar que entende quando usar cada comando.",
      meta: `${theoryCompletedCount}/${content.quiz.length} questões`,
      status: missionStatus({
        completed: theoryCompletedCount === content.quiz.length,
        started: theoryCompletedCount > 0,
      }),
    },
    {
      id: "practical",
      title: "Prática",
      description:
        "Resolva os cenários no terminal para transformar conceito em ação.",
      meta: `${practicalCompletedCount}/${content.practicals.length} missões`,
      status: missionStatus({
        completed: practicalCompletedCount === content.practicals.length,
        started: practicalCompletedCount > 0,
      }),
    },
  ];
}

export function applyLessonProgress(
  state: StudentModelState,
  nodeId: NodeId,
  readCount: number,
  total: number,
): StudentModelState {
  const current = state.lessonProgress[nodeId];

  if (current.readCount === readCount && current.total === total) {
    return state;
  }

  return {
    ...state,
    lessonProgress: {
      ...state.lessonProgress,
      [nodeId]: { readCount, total },
    },
  };
}

export function applyLessonCompletion(
  state: StudentModelState,
  nodeId: NodeId,
): StudentModelState {
  if (state.lessonCompleted[nodeId]) return state;

  return {
    ...state,
    lessonCompleted: {
      ...state.lessonCompleted,
      [nodeId]: true,
    },
  };
}

export function applyTheoryAnswer(
  state: StudentModelState,
  nodeId: NodeId,
  questionId: string,
  firstTry: boolean,
) {
  if (state.theoryScores[questionId] !== undefined) {
    return { nextState: state, gain: 0 };
  }

  const quizLength = NODE_CONTENT[nodeId].quiz.length;
  const gain = theoryGainForAnswer(quizLength, firstTry);

  return {
    gain,
    nextState: {
      ...state,
      theoryScores: { ...state.theoryScores, [questionId]: gain },
      proficiency: {
        ...state.proficiency,
        [nodeId]: {
          ...state.proficiency[nodeId],
          theory: clamp(
            Number((state.proficiency[nodeId].theory + gain).toFixed(2)),
          ),
        },
      },
    },
  };
}

export function applyPracticalCompletion(
  state: StudentModelState,
  nodeId: NodeId,
  challenge: PracticalChallenge,
  hintsUsed: number,
) {
  const challenges = NODE_CONTENT[nodeId].practicals;
  const gain = practicalGainForChallenge(challenges, challenge, hintsUsed);
  const previousGain = state.challengeScores[challenge.id] ?? 0;
  const delta = gain - previousGain;

  if (delta <= 0) {
    return {
      nextState: state,
      delta,
      firstCompletion: false,
      improved: false,
    };
  }

  const firstCompletion = state.challengeScores[challenge.id] === undefined;

  return {
    delta,
    firstCompletion,
    improved: true,
    nextState: {
      ...state,
      challengeScores: { ...state.challengeScores, [challenge.id]: gain },
      proficiency: {
        ...state.proficiency,
        [nodeId]: {
          ...state.proficiency[nodeId],
          practical: clamp(
            Number((state.proficiency[nodeId].practical + delta).toFixed(2)),
          ),
        },
      },
      stats: firstCompletion
        ? {
            ...state.stats,
            solvedPerChallenge: {
              ...state.stats.solvedPerChallenge,
              [challenge.id]:
                (state.stats.solvedPerChallenge[challenge.id] ?? 0) + 1,
            },
          }
        : state.stats,
    },
  };
}

export function applyBugEvent(
  state: StudentModelState,
  nodeId: NodeId,
  bug: string,
): StudentModelState {
  return {
    ...state,
    stats: {
      ...state.stats,
      bugCounts: {
        ...state.stats.bugCounts,
        [bug]: (state.stats.bugCounts[bug] ?? 0) + 1,
      },
      attemptsPerNode: {
        ...state.stats.attemptsPerNode,
        [nodeId]: (state.stats.attemptsPerNode[nodeId] ?? 0) + 1,
      },
    },
  };
}

export function applyHintEvent(
  state: StudentModelState,
  challengeId: string,
): StudentModelState {
  return {
    ...state,
    stats: {
      ...state.stats,
      hintDraws: {
        ...state.stats.hintDraws,
        [challengeId]: (state.stats.hintDraws[challengeId] ?? 0) + 1,
      },
    },
  };
}
