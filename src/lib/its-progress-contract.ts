import { z } from "zod";

export const nodeIdSchema = z.enum(["A", "B", "C", "D"]);
export const tabSchema = z.enum(["lesson", "theory", "practical"]);
export const viewSchema = z.enum(["student", "teacher"]);

export const proficiencyMapSchema = z.object({
  A: z.object({ theory: z.number(), practical: z.number() }),
  B: z.object({ theory: z.number(), practical: z.number() }),
  C: z.object({ theory: z.number(), practical: z.number() }),
  D: z.object({ theory: z.number(), practical: z.number() }),
});

export const lessonCompletionSchema = z.object({
  A: z.boolean(),
  B: z.boolean(),
  C: z.boolean(),
  D: z.boolean(),
});

export const lessonProgressSchema = z.object({
  A: z.object({ readCount: z.number(), total: z.number() }),
  B: z.object({ readCount: z.number(), total: z.number() }),
  C: z.object({ readCount: z.number(), total: z.number() }),
  D: z.object({ readCount: z.number(), total: z.number() }),
});

export const classStatsSchema = z.object({
  bugCounts: z.record(z.string(), z.number()),
  hintDraws: z.record(z.string(), z.number()),
  attemptsPerNode: z.record(z.string(), z.number()),
  solvedPerChallenge: z.record(z.string(), z.number()),
});

export const itsProgressSnapshotSchema = z.object({
  version: z.literal(1),
  savedAt: z.string(),
  view: viewSchema,
  active: nodeIdSchema,
  tab: tabSchema,
  practicalIdx: z.number().int().min(0),
  proficiency: proficiencyMapSchema,
  theoryScores: z.record(z.string(), z.number()),
  lessonCompleted: lessonCompletionSchema,
  lessonProgress: lessonProgressSchema,
  challengeScores: z.record(z.string(), z.number()),
  stats: classStatsSchema,
});

export const learnerIdSchema = z
  .string()
  .min(8)
  .max(64)
  .regex(/^[a-z0-9-]+$/i);

export const learnerProgressPayloadSchema = z.object({
  learnerId: learnerIdSchema,
  snapshot: itsProgressSnapshotSchema,
});

export type ITSProgressSnapshotContract = z.infer<
  typeof itsProgressSnapshotSchema
>;
