const STUDENT_STORAGE_KEY = "gittutor:selected-student";
const TEACHER_SECRET_STORAGE_KEY = "gittutor:teacher-secret";

export function getStoredStudentLearnerId() {
  if (!canUseStorage()) return null;
  return window.localStorage.getItem(STUDENT_STORAGE_KEY);
}

export function setStoredStudentLearnerId(learnerId: string) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STUDENT_STORAGE_KEY, learnerId);
}

export function clearStoredStudentLearnerId() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(STUDENT_STORAGE_KEY);
}

export function getStoredTeacherSecret() {
  if (!canUseStorage()) return null;
  return window.localStorage.getItem(TEACHER_SECRET_STORAGE_KEY);
}

export function setStoredTeacherSecret(secret: string) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(TEACHER_SECRET_STORAGE_KEY, secret);
}

export function clearStoredTeacherSecret() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(TEACHER_SECRET_STORAGE_KEY);
}

function canUseStorage() {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}
