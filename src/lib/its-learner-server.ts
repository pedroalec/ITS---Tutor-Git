import { createServerFn } from "@tanstack/react-start";
import {
  cohortDashboardQuerySchema,
  learnerBootstrapSchema,
  learnerProfileInputSchema,
  studentRegistrationSchema,
  studentRosterQuerySchema,
  teacherAuthSchema,
} from "./its-learner-contract";
import {
  assertTeacherPassword,
  createStudentProfile,
  ensureLearnerProfile,
  getCohortDashboard,
  listStudentProfiles,
  saveLearnerProfile,
} from "./server/its-learner-repository";

export const bootstrapLearnerProfile = createServerFn({ method: "POST" })
  .validator(learnerBootstrapSchema)
  .handler(async ({ data }) => {
    const profile = await ensureLearnerProfile(data.learnerId);
    return { profile };
  });

export const updateLearnerProfile = createServerFn({ method: "POST" })
  .validator(learnerProfileInputSchema)
  .handler(async ({ data }) => {
    const profile = await saveLearnerProfile(data);
    return { profile };
  });

export const loadCohortDashboard = createServerFn({ method: "GET" })
  .validator(cohortDashboardQuerySchema)
  .handler(async ({ data }) => {
    assertTeacherPassword(data.teacherPassword);
    const dashboard = await getCohortDashboard(data.cohort);
    return { dashboard };
  });

export const loadStudentRoster = createServerFn({ method: "GET" })
  .validator(studentRosterQuerySchema)
  .handler(async ({ data }) => {
    const students = await listStudentProfiles(data.cohort);
    return { students };
  });

export const authenticateTeacher = createServerFn({ method: "POST" })
  .validator(teacherAuthSchema)
  .handler(async ({ data }) => {
    assertTeacherPassword(data.password);
    return { ok: true };
  });

export const registerStudent = createServerFn({ method: "POST" })
  .validator(studentRegistrationSchema)
  .handler(async ({ data }) => {
    assertTeacherPassword(data.teacherPassword);
    const profile = await createStudentProfile({
      displayName: data.displayName,
      cohort: data.cohort,
    });
    return { profile };
  });
