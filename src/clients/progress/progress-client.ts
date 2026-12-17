import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { photoDigest, photoName } from "@/domain/photo-identity";
import type { ProgressRecord, SectionId } from "@/models/puzzle";

export interface IProgressClient {
  list(section: SectionId): Promise<ProgressRecord[]>;
  find(section: SectionId, name: string): Promise<ProgressRecord | null>;
  save(record: ProgressRecord): Promise<void>;
}

export class ProgressStoreError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ProgressStoreError";
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS puzzle_progress (
  section   TEXT NOT NULL,
  name      TEXT NOT NULL,
  digest    TEXT NOT NULL,
  solved_at TEXT,
  note      TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (section, name)
)`;

const LEGACY_PHOTO_LIMIT = 180;

interface Row {
  section: string;
  name: string;
  digest: string;
  solved_at: string | null;
  note: string;
}

function toRecord(row: Row): ProgressRecord {
  return {
    section: row.section as SectionId,
    name: row.name,
    digest: row.digest,
    solvedAt: row.solved_at,
    note: row.note,
  };
}

export class SqliteProgressClient implements IProgressClient {
  private database: DatabaseSync | null = null;

  constructor(private readonly file: string) {}

  async list(section: SectionId): Promise<ProgressRecord[]> {
    return this.run((database) =>
      (database.prepare("SELECT * FROM puzzle_progress WHERE section = ? ORDER BY name").all(section) as unknown as Row[]).map(toRecord),
    );
  }

  async find(section: SectionId, name: string): Promise<ProgressRecord | null> {
    return this.run((database) => {
      const row = database.prepare("SELECT * FROM puzzle_progress WHERE section = ? AND name = ?").get(section, name);
      return row ? toRecord(row as unknown as Row) : null;
    });
  }

  async save(record: ProgressRecord): Promise<void> {
    this.run((database) =>
      database
        .prepare(
          `INSERT INTO puzzle_progress (section, name, digest, solved_at, note) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (section, name) DO UPDATE SET digest = excluded.digest, solved_at = excluded.solved_at, note = excluded.note`,
        )
        .run(record.section, record.name, record.digest, record.solvedAt, record.note),
    );
  }

  close(): void {
    this.database?.close();
    this.database = null;
  }

  private run<T>(action: (database: DatabaseSync) => T): T {
    try {
      return action(this.open());
    } catch (error) {
      throw new ProgressStoreError(`${this.file}: ${(error as Error).message}`, { cause: error });
    }
  }

  private open(): DatabaseSync {
    if (this.database) return this.database;
    if (this.file !== ":memory:") mkdirSync(path.dirname(this.file), { recursive: true });
    const database = new DatabaseSync(this.file);
    database.exec("PRAGMA busy_timeout = 2000");
    const isNew = !database.prepare("SELECT 1 FROM sqlite_master WHERE name = 'puzzle_progress'").get();
    database.exec(SCHEMA);
    if (isNew) this.importLegacy(database);
    this.database = database;
    return database;
  }

  private importLegacy(database: DatabaseSync): void {
    if (!database.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'progress'").get()) return;
    const rows = database.prepare("SELECT number, solved_at, note FROM progress").all() as unknown as {
      number: number;
      solved_at: string | null;
      note: string;
    }[];
    const insert = database.prepare(
      "INSERT OR IGNORE INTO puzzle_progress (section, name, digest, solved_at, note) VALUES (?, ?, ?, ?, ?)",
    );
    for (const row of rows) {
      const section: SectionId = row.number <= LEGACY_PHOTO_LIMIT ? "photo-flat" : "photo-stacked";
      insert.run(section, photoName(row.number), photoDigest(row.number), row.solved_at, row.note ?? "");
    }
  }
}
