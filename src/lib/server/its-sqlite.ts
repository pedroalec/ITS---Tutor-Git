import "@tanstack/react-start/server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "gittutor.sqlite");

let sqlPromise: Promise<SqlJsStatic> | null = null;

export async function withITSDatabase<T>(
  action: (db: Database) => Promise<T> | T,
  options?: { persist?: boolean },
) {
  const SQL = await getSQL();
  const db = await openDatabase(SQL);

  try {
    ensureSchema(db);
    const result = await action(db);

    if (options?.persist) {
      await persistDatabase(db);
    }

    return result;
  } finally {
    db.close();
  }
}

function ensureSchema(db: Database) {
  db.run(`
    CREATE TABLE IF NOT EXISTS learner_progress (
      learner_id TEXT PRIMARY KEY,
      snapshot_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS learners (
      learner_id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      cohort TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS learner_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      node_id TEXT,
      challenge_id TEXT,
      question_id TEXT,
      bug_id TEXT,
      metadata_json TEXT NOT NULL,
      occurred_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_learner_events_learner_time
    ON learner_events (learner_id, occurred_at DESC)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_learner_events_challenge
    ON learner_events (challenge_id, occurred_at DESC)
  `);
}

async function getSQL() {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: (file) =>
        path.join(process.cwd(), "node_modules", "sql.js", "dist", file),
    });
  }

  return sqlPromise;
}

async function openDatabase(SQL: SqlJsStatic) {
  try {
    const file = await readFile(DB_PATH);
    return new SQL.Database(file);
  } catch (error) {
    if (!isNotFound(error)) throw error;
    return new SQL.Database();
  }
}

async function persistDatabase(db: Database) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DB_PATH, Buffer.from(db.export()));
}

function isNotFound(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
