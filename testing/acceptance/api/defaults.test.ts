import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type AppServer, startApp } from "@testing/helpers/app-server";
import { makeTempDir, type TempDir } from "@testing/helpers/temp-dir";

describe("when the tracker starts with nothing configured beyond empty directories", () => {
  let directory: TempDir;
  let app: AppServer;
  let sections: { id: string; puzzles: unknown[]; problems: string[] }[];

  beforeAll(async () => {
    directory = await makeTempDir();
    app = await startApp({ puzzlesDir: path.join(directory.path, "missing"), databasePath: path.join(directory.path, "progress.db") });
    sections = ((await (await fetch(`${app.url}/api/puzzles`)).json()) as { sections: typeof sections }).sections;
  });

  afterAll(async () => {
    await app?.stop();
    await directory.remove();
  });

  it("should offer only the flat and stacked sections, with no photos", () => {
    expect(sections.map((section) => section.id)).toEqual(["flat", "stacked"]);
  });

  it("should list no puzzles", () => {
    expect(sections.flatMap((section) => section.puzzles)).toEqual([]);
  });

  it("should report no problems", () => {
    expect(sections.flatMap((section) => section.problems)).toEqual([]);
  });

  it("should serve no photos", async () => {
    expect((await fetch(`${app.url}/api/photos/thumbs/001.jpg`)).status).toBe(404);
  });
});
