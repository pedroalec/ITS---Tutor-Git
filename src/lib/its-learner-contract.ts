import { z } from "zod";
import {
  classStatsSchema,
  learnerIdSchema,
  nodeIdSchema,
  proficiencyMapSchema,
} from "./its-progress-contract";

export const cohortSchema = z.string().trim().min(2).max(48);
export const displayNameSchema = z.string().trim().min(2).max(48);
export const learnerRoleSchema = z.enum(["student", "teacher"]);

export const learnerProfileSchema = z.object({
  learnerId: learnerIdSchema,
  displayName: displayNameSchema,
  cohort: cohortSchema,
  role: learnerRoleSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const learnerProfileInputSchema = z.object({
  learnerId: learnerIdSchema,
  displayName: displayNameSchema,
  cohort: cohortSchema,
});

export const learnerBootstrapSchema = z.object({
  learnerId: learnerIdSchema,
});

export const teacherPasswordSchema = z.string().min(4).max(128);

export const cohortDashboardQuerySchema = z.object({
  cohort: cohortSchema,
  teacherPassword: teacherPasswordSchema,
});

export const studentRosterQuerySchema = z.object({
  cohort: cohortSchema.optional(),
});

export const teacherAuthSchema = z.object({
  password: teacherPasswordSchema,
});

export const studentRegistrationSchema = z.object({
  displayName: displayNameSchema,
  cohort: cohortSchema,
  teacherPassword: teacherPasswordSchema,
});

export const cohortLearnerSummarySchema = z.object({
  learnerId: learnerIdSchema,
  displayName: z.string(),
  cohort: cohortSchema,
  overall: z.number(),
  activeNode: nodeIdSchema.nullable(),
  masteredCount: z.number().int().min(0).max(4),
  hasProgress: z.boolean(),
  updatedAt: z.string(),
});

export const stuckLearnerSchema = z.object({
  learnerId: learnerIdSchema,
  displayName: z.string(),
  activeNode: nodeIdSchema.nullable(),
  activeChallengeId: z.string().nullable(),
  overall: z.number(),
  bugEvents: z.number().int().min(0),
  hintEvents: z.number().int().min(0),
  attemptStarts: z.number().int().min(0),
  lastEventAt: z.string().nullable(),
  reason: z.string(),
});

export const missionFrictionSchema = z.object({
  challengeId: z.string(),
  nodeId: nodeIdSchema,
  attempts: z.number().int().min(0),
  bugEvents: z.number().int().min(0),
  hintEvents: z.number().int().min(0),
  solveEvents: z.number().int().min(0),
  avgHintsPerSolve: z.number(),
  completionRate: z.number(),
  lastEventAt: z.string().nullable(),
});

export const cohortDashboardSchema = z.object({
  cohort: cohortSchema,
  classSize: z.number().int().min(0),
  activeLearners: z.number().int().min(0),
  proficiency: proficiencyMapSchema,
  stats: classStatsSchema,
  learners: z.array(cohortLearnerSummarySchema),
  stuckLearners: z.array(stuckLearnerSchema),
  missionFriction: z.array(missionFrictionSchema),
});

export type LearnerProfile = z.infer<typeof learnerProfileSchema>;
export type LearnerProfileInput = z.infer<typeof learnerProfileInputSchema>;
export type CohortDashboard = z.infer<typeof cohortDashboardSchema>;
export type CohortLearnerSummary = z.infer<typeof cohortLearnerSummarySchema>;
export type StuckLearnerSummary = z.infer<typeof stuckLearnerSchema>;
export type MissionFrictionSummary = z.infer<typeof missionFrictionSchema>;
