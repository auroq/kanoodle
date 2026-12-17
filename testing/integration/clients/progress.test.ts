import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ProgressStoreError, SqliteProgressClient } from "@/clients/progress";
import { photoDigest } from "@/domain/photo-identity";
import type { ProgressRecord } from "@/models/puzzle";
import { makeTempDir, type TempDir } from "@testing/helpers/temp-dir";

const RECORD: ProgressRecord = { section: "flat", name: "first", digest: "abc", solvedAt: "2026-01-02T03:04:05.000Z", note: "mine" };

describe("when storing progress in a SQLite file", () => {
  let directory: TempDir;
  let file: string;
  let client: SqliteProgressClient;

  beforeEach(async () => {
    directory = await makeTempDir();
    file = path.join(directory.path, "nested", "progress.db");
    client = new SqliteProgressClient(file);
  });

  afterEach(async () => {
    client.close();
    await directory.remove();
  });

  it("should start with nothing stored", async () => {
    expect(await client.list("flat")).toEqual([]);
  });

  it("should find nothing for a puzzle that was never saved", async () => {
    expect(await client.find("flat", "first")).toBeNull();
  });

  describe("and a record is saved", () => {
    beforeEach(async () => {
      await client.save(RECORD);
    });

    it("should return it when listing its section", async () => {
      expect(await client.list("flat")).toEqual([RECORD]);
    });

    it("should find it by section and name", async () => {
      expect(await client.find("flat", "first")).toEqual(RECORD);
    });

    it("should keep it out of other sections", async () => {
      expect(await client.list("stacked")).toEqual([]);
    });

    it("should still have it after the file is reopened", async () => {
      client.close();
      const reopened = new SqliteProgressClient(file);
      const records = await reopened.list("flat");
      reopened.close();
      expect(records).toEqual([RECORD]);
    });

    it("should replace it when saved again", async () => {
      await client.save({ ...RECORD, digest: "def", solvedAt: null });
      expect(await client.list("flat")).toEqual([{ ...RECORD, digest: "def", solvedAt: null }]);
    });

    it("should store the same name separately in another section", async () => {
      await client.save({ ...RECORD, section: "stacked", note: "other" });
      expect((await client.find("flat", "first"))?.note).toBe("mine");
    });
  });

  describe("and the file already holds progress from the earlier version", () => {
    beforeEach(async () => {
      const legacyFile = path.join(directory.path, "legacy.db");
      const legacy = new DatabaseSync(legacyFile);
      legacy.exec("CREATE TABLE progress (number INTEGER PRIMARY KEY, solved_at TEXT, note TEXT NOT NULL DEFAULT '')");
      legacy.exec("INSERT INTO progress VALUES (7, '2026-12-16T22:13:54+00:00', 'old note'), (200, NULL, '')");
      legacy.close();
      client = new SqliteProgressClient(legacyFile);
    });

    it("should carry a flat booklet puzzle over to the flat photo section", async () => {
      expect(await client.find("photo-flat", "007")).toEqual({
        section: "photo-flat",
        name: "007",
        digest: photoDigest(7),
        solvedAt: "2026-12-16T22:13:54+00:00",
        note: "old note",
      });
    });

    it("should carry a pyramid booklet puzzle over to the stacked photo section", async () => {
      expect((await client.find("photo-stacked", "200"))?.digest).toBe(photoDigest(200));
    });
  });

  describe("and the file cannot be used as a database", () => {
    it("should raise the adapter's error", async () => {
      const notADatabase = await directory.write("broken.db", "this is not sqlite ".repeat(200));
      client = new SqliteProgressClient(notADatabase);
      await expect(client.list("flat")).rejects.toBeInstanceOf(ProgressStoreError);
    });
  });
});
