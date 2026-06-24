import "@tanstack/react-start/server-only";

import {
  learnerEventInputSchema,
  learnerEventQuerySchema,
  learnerEventRecordSchema,
  type LearnerEventInput,
  type LearnerEventRecord,
} from "@/lib/its-event-contract";
import { ensureLearnerProfile } from "./its-learner-repository";
import { withITSDatabase } from "./its-sqlite";

export async function recordLearnerEvent(input: LearnerEventInput) {
  const safeInput = learnerEventInputSchema.parse(input);
  await ensureLearnerProfile(safeInput.learnerId);

  await withITSDatabase((db) => {
    db.run(
      `
        INSERT INTO learner_events (
          learner_id,
          event_type,
          node_id,
          challenge_id,
          question_id,
          bug_id,
          metadata_json,
          occurred_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        safeInput.learnerId,
        safeInput.type,
        safeInput.nodeId ?? null,
        safeInput.challengeId ?? null,
        safeInput.questionId ?? null,
        safeInput.bugId ?? null,
        JSON.stringify(safeInput.metadata),
        safeInput.occurredAt ?? new Date().toISOString(),
      ],
    );
  }, { persist: true });
}

type LearnerEventRow = {
  id?: number;
  learner_id?: string;
  event_type?: LearnerEventRecord["type"];
  node_id?: LearnerEventRecord["nodeId"];
  challenge_id?: string | null;
  question_id?: string | null;
  bug_id?: string | null;
  metadata_json?: string;
  occurred_at?: string;
};

export async function listLearnerEvents(
  learnerId: string,
  limit = 12,
): Promise<LearnerEventRecord[]> {
  const query = learnerEventQuerySchema.parse({ learnerId, limit });
  await ensureLearnerProfile(query.learnerId);

  return withITSDatabase((db) => {
    const stmt = db.prepare(
      `
        SELECT
          id,
          learner_id,
          event_type,
          node_id,
          challenge_id,
          question_id,
          bug_id,
          metadata_json,
          occurred_at
        FROM learner_events
        WHERE learner_id = ?
        ORDER BY occurred_at DESC, id DESC
        LIMIT ?
      `,
    );

    const events: LearnerEventRecord[] = [];

    try {
      stmt.bind([query.learnerId, query.limit]);

      while (stmt.step()) {
        const row = stmt.getAsObject() as LearnerEventRow;
        events.push(
          learnerEventRecordSchema.parse({
            id: String(row.id ?? ""),
            learnerId: row.learner_id,
            type: row.event_type,
            nodeId: row.node_id ?? null,
            challengeId: row.challenge_id ?? null,
            questionId: row.question_id ?? null,
            bugId: row.bug_id ?? null,
            occurredAt: row.occurred_at,
            metadata: parseMetadata(row.metadata_json),
          }),
        );
      }
    } finally {
      stmt.free();
    }

    return events;
  });
}

function parseMetadata(metadataJson?: string) {
  if (!metadataJson) return {};

  try {
    const parsed = JSON.parse(metadataJson);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}
