import "@tanstack/react-start/server-only";

import { randomUUID } from "node:crypto";
import { DOMAIN_NODES } from "@/lib/its-domain";
import {
  cohortDashboardSchema,
  cohortSchema,
  learnerProfileInputSchema,
  learnerProfileSchema,
  studentRegistrationSchema,
  type CohortDashboard,
  type MissionFrictionSummary,
  type LearnerProfile,
  type LearnerProfileInput,
  type StuckLearnerSummary,
} from "@/lib/its-learner-contract";
import {
  itsProgressSnapshotSchema,
  learnerIdSchema,
  type ITSProgressSnapshotContract,
} from "@/lib/its-progress-contract";
import { totalProficiency } from "@/lib/its-proficiency";
import { withITSDatabase } from "./its-sqlite";

const DEFAULT_COHORT = "Turma Inicial";
const DEFAULT_TEACHER_PASSWORD =
  process.env.GITTUTOR_TEACHER_PASSWORD ?? "professor123";
const SEEDED_STUDENTS = [
  { learnerId: "learner-ana-silva", displayName: "Ana Silva", cohort: "Turma Inicial" },
  { learnerId: "learner-bruno-costa", displayName: "Bruno Costa", cohort: "Turma Inicial" },
  { learnerId: "learner-carla-souza", displayName: "Carla Souza", cohort: "Turma Inicial" },
  { learnerId: "learner-diego-lima", displayName: "Diego Lima", cohort: "Turma Avancada" },
];

type LearnerRow = {
  learner_id?: string;
  display_name?: string;
  cohort?: string;
  role?: string;
  created_at?: string;
  updated_at?: string;
};

type LearnerDashboardRow = LearnerRow & {
  snapshot_json?: string;
};

type LearnerEventRow = {
  learner_id?: string;
  display_name?: string;
  event_type?: string;
  node_id?: string;
  challenge_id?: string;
  occurred_at?: string;
};

export async function ensureLearnerProfile(
  learnerId: string,
): Promise<LearnerProfile> {
  const safeLearnerId = learnerIdSchema.parse(learnerId);

  return withITSDatabase(async (db) => {
    ensureSeedLearners(db);
    const stmt = db.prepare(
      `
        SELECT learner_id, display_name, cohort, role, created_at, updated_at
        FROM learners
        WHERE learner_id = ?
        LIMIT 1
      `,
    );

    try {
      stmt.bind([safeLearnerId]);

      if (stmt.step()) {
        return parseLearnerRow(stmt.getAsObject() as LearnerRow);
      }
    } finally {
      stmt.free();
    }

    const now = new Date().toISOString();
    const createdProfile = learnerProfileSchema.parse({
      learnerId: safeLearnerId,
      displayName: buildDefaultDisplayName(safeLearnerId),
      cohort: DEFAULT_COHORT,
      role: "student",
      createdAt: now,
      updatedAt: now,
    });

    db.run(
      `
        INSERT INTO learners (
          learner_id,
          display_name,
          cohort,
          role,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        createdProfile.learnerId,
        createdProfile.displayName,
        createdProfile.cohort,
        createdProfile.role,
        createdProfile.createdAt,
        createdProfile.updatedAt,
      ],
    );

    return createdProfile;
  }, { persist: true });
}

export async function saveLearnerProfile(
  input: LearnerProfileInput,
): Promise<LearnerProfile> {
  const safeInput = learnerProfileInputSchema.parse(input);
  const existing = await ensureLearnerProfile(safeInput.learnerId);
  const now = new Date().toISOString();

  const nextProfile = learnerProfileSchema.parse({
    ...existing,
    displayName: safeInput.displayName,
    cohort: safeInput.cohort,
    updatedAt: now,
  });

  return withITSDatabase(async (db) => {
    db.run(
      `
        UPDATE learners
        SET display_name = ?, cohort = ?, updated_at = ?
        WHERE learner_id = ?
      `,
      [
        nextProfile.displayName,
        nextProfile.cohort,
        nextProfile.updatedAt,
        nextProfile.learnerId,
      ],
    );

    return nextProfile;
  }, { persist: true });
}

export async function getCohortDashboard(cohort: string): Promise<CohortDashboard> {
  const safeCohort = cohortSchema.parse(cohort);

  return withITSDatabase((db) => {
    ensureSeedLearners(db);
    const stmt = db.prepare(
      `
        SELECT
          l.learner_id,
          l.display_name,
          l.cohort,
          l.role,
          l.created_at,
          l.updated_at,
          p.snapshot_json
        FROM learners l
        LEFT JOIN learner_progress p ON p.learner_id = l.learner_id
        WHERE l.cohort = ?
        ORDER BY l.updated_at DESC, l.display_name ASC
      `,
    );

    const learners: CohortDashboard["learners"] = [];
    const aggregated = createEmptyDashboard(safeCohort);
    const learnerLookup = new Map<string, CohortDashboard["learners"][number]>();

    try {
      stmt.bind([safeCohort]);

      while (stmt.step()) {
        const row = stmt.getAsObject() as LearnerDashboardRow;
        const snapshot = parseSnapshot(row.snapshot_json);
        const learner = buildLearnerSummary(row, snapshot);

        learners.push(learner);
        aggregated.classSize += 1;

        if (!snapshot) continue;

        aggregated.activeLearners += 1;
        aggregateSnapshot(aggregated, snapshot);
      }
    } finally {
      stmt.free();
    }

    for (const learner of learners) {
      learnerLookup.set(learner.learnerId, learner);
    }

    const analytics = buildEventAnalytics(db, safeCohort, learnerLookup);

    if (aggregated.classSize > 0) {
      averageAggregatedProficiency(
        aggregated.proficiency,
        aggregated.classSize,
      );
    }

    aggregated.learners = learners;
    aggregated.stuckLearners = analytics.stuckLearners;
    aggregated.missionFriction = analytics.missionFriction;
    return cohortDashboardSchema.parse(aggregated);
  }, { persist: true });
}

export async function listStudentProfiles(cohort?: string) {
  const safeCohort = cohort ? cohortSchema.parse(cohort) : null;

  return withITSDatabase((db) => {
    ensureSeedLearners(db);
    const stmt = db.prepare(
      safeCohort
        ? `
          SELECT learner_id, display_name, cohort, role, created_at, updated_at
          FROM learners
          WHERE role = 'student' AND cohort = ?
          ORDER BY cohort ASC, display_name ASC
        `
        : `
          SELECT learner_id, display_name, cohort, role, created_at, updated_at
          FROM learners
          WHERE role = 'student'
          ORDER BY cohort ASC, display_name ASC
        `,
    );

    const profiles: LearnerProfile[] = [];

    try {
      if (safeCohort) {
        stmt.bind([safeCohort]);
      }

      while (stmt.step()) {
        profiles.push(parseLearnerRow(stmt.getAsObject() as LearnerRow));
      }
    } finally {
      stmt.free();
    }

    return profiles;
  }, { persist: true });
}

export async function createStudentProfile(input: {
  displayName: string;
  cohort: string;
}) {
  const safeInput = studentRegistrationSchema
    .omit({ teacherPassword: true })
    .parse(input);

  return withITSDatabase((db) => {
    ensureSeedLearners(db);

    const now = new Date().toISOString();
    const profile = learnerProfileSchema.parse({
      learnerId: `learner-${randomUUID()}`,
      displayName: safeInput.displayName,
      cohort: safeInput.cohort,
      role: "student",
      createdAt: now,
      updatedAt: now,
    });

    db.run(
      `
        INSERT INTO learners (
          learner_id,
          display_name,
          cohort,
          role,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        profile.learnerId,
        profile.displayName,
        profile.cohort,
        profile.role,
        profile.createdAt,
        profile.updatedAt,
      ],
    );

    return profile;
  }, { persist: true });
}

export function assertTeacherPassword(password: string) {
  if (password !== DEFAULT_TEACHER_PASSWORD) {
    throw new Error("Senha de professor inválida.");
  }
}

function buildDefaultDisplayName(learnerId: string) {
  return `Aluno ${learnerId.slice(-6).toUpperCase()}`;
}

function ensureSeedLearners(db: {
  prepare: (sql: string) => {
    bind: (values: unknown[]) => void;
    step: () => boolean;
    getAsObject: () => object;
    free: () => void;
  };
  run: (sql: string, params?: unknown[]) => void;
}) {
  const countStmt = db.prepare(
    "SELECT COUNT(*) as total FROM learners WHERE role = 'student'",
  );

  try {
    if (!countStmt.step()) return;

    const row = countStmt.getAsObject() as { total?: number };
    if ((row.total ?? 0) > 0) return;
  } finally {
    countStmt.free();
  }

  const now = new Date().toISOString();

  for (const student of SEEDED_STUDENTS) {
    db.run(
      `
        INSERT INTO learners (
          learner_id,
          display_name,
          cohort,
          role,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, 'student', ?, ?)
      `,
      [
        student.learnerId,
        student.displayName,
        student.cohort,
        now,
        now,
      ],
    );
  }
}

function parseLearnerRow(row: LearnerRow): LearnerProfile {
  return learnerProfileSchema.parse({
    learnerId: row.learner_id,
    displayName: row.display_name,
    cohort: row.cohort,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function parseSnapshot(snapshotJson?: string) {
  if (!snapshotJson) return null;

  try {
    return itsProgressSnapshotSchema.parse(JSON.parse(snapshotJson));
  } catch {
    return null;
  }
}

function buildLearnerSummary(
  row: LearnerDashboardRow,
  snapshot: ITSProgressSnapshotContract | null,
): CohortDashboard["learners"][number] {
  const activeNode = snapshot?.active ?? null;
  const masteredCount = snapshot
    ? DOMAIN_NODES.filter(
        (node) => totalProficiency(snapshot.proficiency[node.id]) >= 80,
      ).length
    : 0;
  const overall = snapshot
    ? Math.round(
        DOMAIN_NODES.reduce(
          (sum, node) => sum + totalProficiency(snapshot.proficiency[node.id]),
          0,
        ) / DOMAIN_NODES.length,
      )
    : 0;

  return {
    learnerId: learnerIdSchema.parse(row.learner_id),
    displayName: row.display_name ?? "Aluno",
    cohort: cohortSchema.parse(row.cohort),
    overall,
    activeNode,
    masteredCount,
    hasProgress: snapshot !== null,
    updatedAt: row.updated_at ?? new Date(0).toISOString(),
  };
}

function createEmptyDashboard(cohort: string): CohortDashboard {
  return {
    cohort,
    classSize: 0,
    activeLearners: 0,
    proficiency: {
      A: { theory: 0, practical: 0 },
      B: { theory: 0, practical: 0 },
      C: { theory: 0, practical: 0 },
      D: { theory: 0, practical: 0 },
    },
    stats: {
      bugCounts: {},
      hintDraws: {},
      attemptsPerNode: {},
      solvedPerChallenge: {},
    },
    learners: [],
    stuckLearners: [],
    missionFriction: [],
  };
}

function buildEventAnalytics(
  db: {
    prepare: (sql: string) => {
      bind: (values: unknown[]) => void;
      step: () => boolean;
      getAsObject: () => object;
      free: () => void;
    };
  },
  cohort: string,
  learners: Map<string, CohortDashboard["learners"][number]>,
) {
  const stmt = db.prepare(
    `
      SELECT
        e.learner_id,
        l.display_name,
        e.event_type,
        e.node_id,
        e.challenge_id,
        e.occurred_at
      FROM learner_events e
      INNER JOIN learners l ON l.learner_id = e.learner_id
      WHERE l.cohort = ?
      ORDER BY e.occurred_at DESC
    `,
  );

  const missionMap = new Map<string, MissionFrictionSummary>();
  const learnerSignalMap = new Map<
    string,
    {
      learnerId: string;
      displayName: string;
      activeNode: CohortDashboard["learners"][number]["activeNode"];
      overall: number;
      bugEvents: number;
      hintEvents: number;
      attemptStarts: number;
      activeChallengeId: string | null;
      lastEventAt: string | null;
    }
  >();

  try {
    stmt.bind([cohort]);

    while (stmt.step()) {
      const row = stmt.getAsObject() as LearnerEventRow;
      const learnerId = learnerIdSchema.parse(row.learner_id);
      const learner = learners.get(learnerId);

      const signal =
        learnerSignalMap.get(learnerId) ?? {
          learnerId,
          displayName: row.display_name ?? learner?.displayName ?? "Aluno",
          activeNode: learner?.activeNode ?? null,
          overall: learner?.overall ?? 0,
          bugEvents: 0,
          hintEvents: 0,
          attemptStarts: 0,
          activeChallengeId: null,
          lastEventAt: null,
        };

      if (!signal.lastEventAt) {
        signal.lastEventAt = row.occurred_at ?? null;
      }

      if (!signal.activeChallengeId && row.challenge_id) {
        signal.activeChallengeId = row.challenge_id;
      }

      if (row.event_type === "bug_triggered") {
        signal.bugEvents += 1;
      }

      if (row.event_type === "hint_revealed") {
        signal.hintEvents += 1;
      }

      if (row.event_type === "practical_attempt_started") {
        signal.attemptStarts += 1;
      }

      learnerSignalMap.set(learnerId, signal);

      if (!row.challenge_id || !row.node_id) continue;

      const mission =
        missionMap.get(row.challenge_id) ?? {
          challengeId: row.challenge_id,
          nodeId: row.node_id as MissionFrictionSummary["nodeId"],
          attempts: 0,
          bugEvents: 0,
          hintEvents: 0,
          solveEvents: 0,
          avgHintsPerSolve: 0,
          completionRate: 0,
          lastEventAt: null,
        };

      if (!mission.lastEventAt) {
        mission.lastEventAt = row.occurred_at ?? null;
      }

      if (row.event_type === "practical_attempt_started") {
        mission.attempts += 1;
      }

      if (row.event_type === "bug_triggered") {
        mission.bugEvents += 1;
      }

      if (row.event_type === "hint_revealed") {
        mission.hintEvents += 1;
      }

      if (row.event_type === "practical_solved") {
        mission.solveEvents += 1;
      }

      missionMap.set(row.challenge_id, mission);
    }
  } finally {
    stmt.free();
  }

  const missionFriction = [...missionMap.values()]
    .map((mission) => ({
      ...mission,
      avgHintsPerSolve: Number(
        (mission.hintEvents / Math.max(1, mission.solveEvents)).toFixed(2),
      ),
      completionRate: Number(
        ((mission.solveEvents / Math.max(1, mission.attempts)) * 100).toFixed(0),
      ),
    }))
    .sort(
      (a, b) =>
        b.bugEvents + b.hintEvents + b.attempts - (a.bugEvents + a.hintEvents + a.attempts),
    )
    .slice(0, 6);

  const stuckLearners: StuckLearnerSummary[] = [...learnerSignalMap.values()]
    .filter(
      (learner) =>
        learner.bugEvents > 0 ||
        learner.hintEvents > 1 ||
        learner.attemptStarts > 2,
    )
    .map((learner) => ({
      learnerId: learner.learnerId,
      displayName: learner.displayName,
      activeNode: learner.activeNode,
      activeChallengeId: learner.activeChallengeId,
      overall: learner.overall,
      bugEvents: learner.bugEvents,
      hintEvents: learner.hintEvents,
      attemptStarts: learner.attemptStarts,
      lastEventAt: learner.lastEventAt,
      reason: describeInterventionReason(learner),
    }))
    .sort(
      (a, b) =>
        b.bugEvents + b.hintEvents + b.attemptStarts - (a.bugEvents + a.hintEvents + a.attemptStarts),
    )
    .slice(0, 5);

  return { missionFriction, stuckLearners };
}

function aggregateSnapshot(
  dashboard: CohortDashboard,
  snapshot: ITSProgressSnapshotContract,
) {
  for (const node of DOMAIN_NODES) {
    dashboard.proficiency[node.id].theory += snapshot.proficiency[node.id].theory;
    dashboard.proficiency[node.id].practical +=
      snapshot.proficiency[node.id].practical;
  }

  addMetricMap(dashboard.stats.bugCounts, snapshot.stats.bugCounts);
  addMetricMap(dashboard.stats.hintDraws, snapshot.stats.hintDraws);
  addMetricMap(dashboard.stats.attemptsPerNode, snapshot.stats.attemptsPerNode);
  addMetricMap(
    dashboard.stats.solvedPerChallenge,
    snapshot.stats.solvedPerChallenge,
  );
}

function addMetricMap(target: Record<string, number>, source: Record<string, number>) {
  for (const [key, value] of Object.entries(source)) {
    target[key] = (target[key] ?? 0) + value;
  }
}

function averageAggregatedProficiency(
  proficiency: CohortDashboard["proficiency"],
  classSize: number,
) {
  for (const node of DOMAIN_NODES) {
    proficiency[node.id].theory = roundAverage(
      proficiency[node.id].theory,
      classSize,
    );
    proficiency[node.id].practical = roundAverage(
      proficiency[node.id].practical,
      classSize,
    );
  }
}

function roundAverage(value: number, classSize: number) {
  return Number((value / Math.max(1, classSize)).toFixed(2));
}

function describeInterventionReason(learner: {
  bugEvents: number;
  hintEvents: number;
  attemptStarts: number;
}) {
  if (learner.bugEvents >= 3) {
    return "Repetiu erros conceituais várias vezes no terminal.";
  }

  if (learner.hintEvents >= 3) {
    return "Dependeu bastante de dicas para avançar nas missões.";
  }

  if (learner.attemptStarts >= 4) {
    return "Reiniciou tentativas várias vezes sem consolidar a solução.";
  }

  return "Vale acompanhar a próxima interação deste aluno.";
}
