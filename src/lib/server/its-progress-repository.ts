import {
  itsProgressSnapshotSchema,
  learnerIdSchema,
  type ITSProgressSnapshotContract,
} from "@/lib/its-progress-contract";
import { withITSDatabase } from "./its-sqlite";

export async function getLearnerSnapshot(
  learnerId: string,
): Promise<ITSProgressSnapshotContract | null> {
  const safeLearnerId = learnerIdSchema.parse(learnerId);

  return withITSDatabase((db) => {
    const stmt = db.prepare(
      "SELECT snapshot_json FROM learner_progress WHERE learner_id = ? LIMIT 1",
    );

    try {
      stmt.bind([safeLearnerId]);

      if (!stmt.step()) return null;

      const row = stmt.getAsObject() as { snapshot_json?: string };
      if (!row.snapshot_json) return null;

      return itsProgressSnapshotSchema.parse(JSON.parse(row.snapshot_json));
    } finally {
      stmt.free();
    }
  });
}

export async function saveLearnerSnapshot(
  learnerId: string,
  snapshot: ITSProgressSnapshotContract,
) {
  const safeLearnerId = learnerIdSchema.parse(learnerId);
  const safeSnapshot = itsProgressSnapshotSchema.parse(snapshot);

  await withITSDatabase((db) => {
    db.run(
      `
        INSERT INTO learner_progress (learner_id, snapshot_json, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(learner_id)
        DO UPDATE SET
          snapshot_json = excluded.snapshot_json,
          updated_at = excluded.updated_at
      `,
      [safeLearnerId, JSON.stringify(safeSnapshot), safeSnapshot.savedAt],
    );
  }, { persist: true });
}
