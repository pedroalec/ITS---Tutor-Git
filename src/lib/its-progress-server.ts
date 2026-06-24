import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  learnerIdSchema,
  learnerProgressPayloadSchema,
} from "./its-progress-contract";
import {
  getLearnerSnapshot,
  saveLearnerSnapshot,
} from "./server/its-progress-repository";
import { ensureLearnerProfile } from "./server/its-learner-repository";

export const loadLearnerProgress = createServerFn({ method: "GET" })
  .validator(z.object({ learnerId: learnerIdSchema }))
  .handler(async ({ data }) => {
    const snapshot = await getLearnerSnapshot(data.learnerId);
    return { snapshot };
  });

export const saveLearnerProgress = createServerFn({ method: "POST" })
  .validator(learnerProgressPayloadSchema)
  .handler(async ({ data }) => {
    await ensureLearnerProfile(data.learnerId);
    await saveLearnerSnapshot(data.learnerId, data.snapshot);
    return { savedAt: data.snapshot.savedAt };
  });
