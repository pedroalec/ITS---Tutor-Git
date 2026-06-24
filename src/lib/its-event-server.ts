import { createServerFn } from "@tanstack/react-start";
import {
  learnerEventInputSchema,
  learnerEventQuerySchema,
} from "./its-event-contract";
import {
  listLearnerEvents,
  recordLearnerEvent,
} from "./server/its-event-repository";

export const saveLearnerEvent = createServerFn({ method: "POST" })
  .validator(learnerEventInputSchema)
  .handler(async ({ data }) => {
    await recordLearnerEvent(data);
    return { ok: true };
  });

export const loadLearnerEvents = createServerFn({ method: "GET" })
  .validator(learnerEventQuerySchema)
  .handler(async ({ data }) => {
    const events = await listLearnerEvents(data.learnerId, data.limit);
    return { events };
  });
