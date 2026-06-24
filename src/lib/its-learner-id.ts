const LEARNER_ID_STORAGE_KEY = "gittutor:learner-id";

export function getOrCreateLearnerId() {
  if (!canUseStorage()) return "anonymous-browser";

  const existing = window.localStorage.getItem(LEARNER_ID_STORAGE_KEY);
  if (existing) return existing;

  const generated = `learner-${crypto.randomUUID()}`;
  window.localStorage.setItem(LEARNER_ID_STORAGE_KEY, generated);
  return generated;
}

function canUseStorage() {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}
