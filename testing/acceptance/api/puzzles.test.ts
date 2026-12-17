import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type AppServer, startApp } from "@testing/helpers/app-server";
import { makeTempDir, type TempDir, writeSamplePuzzles } from "@testing/helpers/temp-dir";

interface Puzzle {
  name: string;
  solved: boolean;
  solvedAt: string | null;
  note: string;
  digest: string;
  image: { thumb: string } | null;
}

interface Section {
  id: string;
  problems: string[];
  puzzles: Puzzle[];
}

describe("when someone uses the tracker over HTTP", () => {
  let directory: TempDir;
  let app: AppServer;

  const sections = async (): Promise<Section[]> => ((await (await fetch(`${app.url}/api/puzzles`)).json()) as { sections: Section[] }).sections;
  const section = async (id: string) => (await sections()).find((candidate) => candidate.id === id) as Section;
  const put = (target: string, body: unknown) =>
    fetch(`${app.url}/api/puzzles/${target}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  beforeAll(async () => {
    directory = await makeTempDir();
    await writeSamplePuzzles(directory);
    await directory.write("puzzles/flat/broken.txt", "zz..\n....\n....\n");
    await directory.write("photos/catalog.json", JSON.stringify({ puzzles: [{ number: 7, kind: "2d", spread: 1 }, { number: 181, kind: "3d", spread: 16 }] }));
    await directory.write("photos/thumbs/007.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
    await directory.write("photos/private.jpg", "private");

    const databasePath = path.join(directory.path, "progress.db");
    const legacy = new DatabaseSync(databasePath);
    legacy.exec("CREATE TABLE progress (number INTEGER PRIMARY KEY, solved_at TEXT, note TEXT NOT NULL DEFAULT '')");
    legacy.exec("INSERT INTO progress VALUES (7, '2026-12-16T22:13:54+00:00', 'from before')");
    legacy.close();

    app = await startApp({ puzzlesDir: path.join(directory.path, "puzzles"), databasePath, photosDir: path.join(directory.path, "photos") });
  });

  afterAll(async () => {
    await app?.stop();
    await directory.remove();
  });

  it("should serve the page", async () => {
    expect(await (await fetch(app.url)).text()).toContain("Puzzle tracker");
  });

  it("should list the puzzles found in the flat directory", async () => {
    expect((await section("flat")).puzzles.map((puzzle) => puzzle.name)).toEqual(["first", "second"]);
  });

  it("should list the puzzles found in the stacked directory", async () => {
    expect((await section("stacked")).puzzles.map((puzzle) => puzzle.name)).toEqual(["tower"]);
  });

  it("should report a file it could not use", async () => {
    expect((await section("flat")).problems).toEqual(['broken.txt: puzzle "broken" uses "z", which is not a piece in pieces.toml']);
  });

  it("should not let responses be cached", async () => {
    expect((await fetch(`${app.url}/api/puzzles`)).headers.get("cache-control")).toBe("no-store");
  });

  describe("and a puzzle is marked solved", () => {
    beforeAll(async () => {
      await put("stacked/tower", { solved: true, note: "took a while" });
    });

    it("should list it as solved", async () => {
      expect((await section("stacked")).puzzles[0].solved).toBe(true);
    });

    it("should keep its note", async () => {
      expect((await section("stacked")).puzzles[0].note).toBe("took a while");
    });

    it("should leave other puzzles unsolved", async () => {
      expect((await section("flat")).puzzles.some((puzzle) => puzzle.solved)).toBe(false);
    });
  });

  describe("and a solved puzzle's file is edited", () => {
    let before: Puzzle;
    let after: Puzzle[];

    beforeAll(async () => {
      await put("flat/first", { solved: true });
      await put("flat/second", { solved: true, note: "keep" });
      before = (await section("flat")).puzzles[1];
      await directory.write("puzzles/flat/one.txt", "# first\nl.dd\nll..\n....\n\n# second\nll..\n.l..\n....\n");
      after = (await section("flat")).puzzles;
    });

    it("should mark the changed puzzle unsolved", () => {
      expect(after[1].solved).toBe(false);
    });

    it("should give the changed puzzle a new hash", () => {
      expect(after[1].digest).not.toBe(before.digest);
    });

    it("should keep the changed puzzle's note", () => {
      expect(after[1].note).toBe("keep");
    });

    it("should leave the unchanged puzzle in the same file solved", () => {
      expect(after[0].solved).toBe(true);
    });
  });

  describe("and an update cannot be applied", () => {
    const cases = [
      { title: "an unknown puzzle", target: "flat/nope", body: { solved: true }, status: 404 },
      { title: "an unknown section", target: "sideways/first", body: { solved: true }, status: 404 },
      { title: "a solved flag that is not a boolean", target: "flat/first", body: { solved: "yes" }, status: 400 },
      { title: "a body that is not JSON", target: "flat/first", body: "{nope", status: 400 },
      { title: "an empty update", target: "flat/first", body: {}, status: 400 },
    ];

    cases.forEach(({ title, target, body, status }) => {
      it(`should answer ${status} for ${title}`, async () => {
        expect((await put(target, body)).status).toBe(status);
      });
    });

    it("should explain the refusal", async () => {
      expect(await (await put("flat/nope", { solved: true })).json()).toEqual({ error: 'no puzzle called "nope" in flat' });
    });
  });

  describe("and booklet photos are turned on", () => {
    it("should list the photo sections after the file sections", async () => {
      expect((await sections()).map((candidate) => candidate.id)).toEqual(["flat", "stacked", "photo-flat", "photo-stacked"]);
    });

    it("should carry over progress saved by the earlier version", async () => {
      expect((await section("photo-flat")).puzzles[0]).toMatchObject({ name: "007", solved: true, note: "from before" });
    });

    it("should serve a photo", async () => {
      expect((await fetch(`${app.url}/api/photos/thumbs/007.jpg`)).headers.get("content-type")).toBe("image/jpeg");
    });

    const refused = [
      { title: "a photo that does not exist", target: "thumbs/999.jpg" },
      { title: "a file outside the photo groups", target: "thumbs/..%2Fprivate.jpg" },
      { title: "the catalog itself", target: "thumbs/catalog.json" },
    ];

    refused.forEach(({ title, target }) => {
      it(`should answer 404 for ${title}`, async () => {
        expect((await fetch(`${app.url}/api/photos/${target}`)).status).toBe(404);
      });
    });
  });
});
