import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as listPuzzles } from "@/app/api/puzzles/route";
import { PUT as updatePuzzle } from "@/app/api/puzzles/[section]/[name]/route";
import { createContainer, setContainer } from "@/container";
import { HttpPuzzleApiClient, PuzzleApiError } from "@/features/puzzle-tracker/client/puzzle-api-client";
import type { TrackerSnapshot } from "@/features/puzzle-tracker/model/tracker";
import { makeTempDir, type TempDir, writeSamplePuzzles } from "@testing/helpers/temp-dir";

const ORIGIN = "http://tracker.test";

const routeFetch: typeof fetch = async (input, init) => {
  const request = new Request(new URL(String(input), ORIGIN), init);
  const [, , , section, name] = new URL(request.url).pathname.split("/");
  if (!section) return listPuzzles(request, undefined);
  return updatePuzzle(request, { params: Promise.resolve({ section, name: decodeURIComponent(name) }) });
};

describe("when the page's client talks to the real API routes", () => {
  let directory: TempDir;
  let client: HttpPuzzleApiClient;
  let snapshot: TrackerSnapshot;

  beforeEach(async () => {
    directory = await makeTempDir();
    await writeSamplePuzzles(directory);
    await directory.write("puzzles/flat/zz-odd.txt", "# name with spaces & a/slash\ndd..\n....\n....\n");
    setContainer(
      createContainer({
        puzzlesDir: path.join(directory.path, "puzzles"),
        databasePath: path.join(directory.path, "progress.db"),
        photosDir: null,
      }),
    );
    client = new HttpPuzzleApiClient(routeFetch);
    snapshot = await client.fetchSnapshot();
  });

  afterEach(async () => {
    setContainer(undefined);
    await directory.remove();
  });

  it("should receive the flat and stacked sections", () => {
    expect(snapshot.sections.map((section) => section.id)).toEqual(["flat", "stacked"]);
  });

  it("should receive each puzzle's cells", () => {
    expect(snapshot.sections[1].puzzles[0].layers).toEqual([["a"], ["ab", ".b"]]);
  });

  it("should receive the piece styles needed to draw them", () => {
    expect(snapshot.sections[0].pieces[0]).toEqual({ key: "l", label: "L", color: "#ff8800", shape: ["#.", "##"] });
  });

  describe("and it marks a puzzle solved", () => {
    beforeEach(async () => {
      await client.updatePuzzle({ section: "flat", name: "first" }, { solved: true, note: "done" });
      snapshot = await client.fetchSnapshot();
    });

    it("should see it solved on the next load", () => {
      expect(snapshot.sections[0].puzzles[0].solved).toBe(true);
    });

    it("should see its note on the next load", () => {
      expect(snapshot.sections[0].puzzles[0].note).toBe("done");
    });

    it("should see it unsolved again once its file changes", async () => {
      await directory.write("puzzles/flat/one.txt", "# first\n..dd\nl...\nll..\n");
      expect((await client.fetchSnapshot()).sections[0].puzzles[0].solved).toBe(false);
    });
  });

  describe("and the puzzle's name needs escaping", () => {
    it("should still reach the puzzle", async () => {
      const updated = await client.updatePuzzle({ section: "flat", name: "name with spaces & a/slash" }, { solved: true });
      expect(updated.solved).toBe(true);
    });
  });

  describe("and the API refuses the request", () => {
    const cases = [
      { title: "an unknown puzzle", ref: { section: "flat", name: "nope" }, update: { solved: true }, status: 404 },
      { title: "an invalid update", ref: { section: "flat", name: "first" }, update: { solved: "yes" }, status: 400 },
    ] as const;

    cases.forEach(({ title, ref, update, status }) => {
      it(`should raise an error carrying the status for ${title}`, async () => {
        const error = await client.updatePuzzle(ref, update as never).catch((caught: unknown) => caught);
        expect((error as PuzzleApiError).status).toBe(status);
      });
    });
  });
});
