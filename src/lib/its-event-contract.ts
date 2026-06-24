import { z } from "zod";
import { learnerIdSchema, nodeIdSchema } from "./its-progress-contract";

export const learnerEventTypeSchema = z.enum([
  "lesson_completed",
  "theory_answered",
  "practical_attempt_started",
  "practical_solved",
  "bug_triggered",
  "hint_revealed",
]);

export const learnerEventInputSchema = z.object({
  learnerId: learnerIdSchema,
  type: learnerEventTypeSchema,
  nodeId: nodeIdSchema.optional().nullable(),
  challengeId: z.string().trim().min(1).max(64).optional().nullable(),
  questionId: z.string().trim().min(1).max(64).optional().nullable(),
  bugId: z.string().trim().min(1).max(64).optional().nullable(),
  occurredAt: z.string().datetime().optional(),
  metadata: z.record(z.unknown()).default({}),
});

export const learnerEventRecordSchema = learnerEventInputSchema.extend({
  id: z.string().min(1),
  occurredAt: z.string(),
});

export const learnerEventQuerySchema = z.object({
  learnerId: learnerIdSchema,
  limit: z.number().int().min(1).max(50).default(12),
});

export type LearnerEventInput = z.infer<typeof learnerEventInputSchema>;
export type LearnerEventRecord = z.infer<typeof learnerEventRecordSchema>;
