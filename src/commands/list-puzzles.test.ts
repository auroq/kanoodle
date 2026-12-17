import { beforeEach, describe, expect, it } from "vitest";
import { PuzzleFilesError } from "@/clients/puzzle-files";
import { photoDigest } from "@/domain/photo-identity";
import type { PuzzleSection, TrackerSnapshot } from "@/models/puzzle";
import { FakePhotos, FakeProgress, FakePuzzleFiles } from "@testing/helpers/fakes";
import { flatSource, stackedSource } from "@testing/helpers/fixtures";
import { ListPuzzlesCommand } from "./list-puzzles";

const FIRST = "l.dd\nll..\n....";
const SOLVED_AT = "2026-01-02T03:04:05.000Z";

describe("when listing the puzzles", () => {
  let files: FakePuzzleFiles;
  let progress: FakeProgress;
  let photos: FakePhotos;
  let snapshot: TrackerSnapshot;
  let flat: PuzzleSection;

  const list = async () => {
    snapshot = await new ListPuzzlesCommand(files, progress, photos).execute();
    flat = snapshot.sections[0];
  };

  beforeEach(async () => {
    files = new FakePuzzleFiles();
    progress = new FakeProgress();
    photos = new FakePhotos();
    files.sources.flat = flatSource({ "one.txt": `# first\n${FIRST}\n\n# second\n....\n..ll\n...l\n` });
    files.sources.stacked = stackedSource({ "towers.txt": "# tower\na\n-\nab\n.b\n" });
    await list();
  });

  it("should return the flat and stacked sections in that order", () => {
    expect(snapshot.sections.map((section) => section.id)).toEqual(["flat", "stacked"]);
  });

  it("should list every puzzle as unsolved", () => {
    expect(flat.puzzles.map((puzzle) => [puzzle.name, puzzle.solved])).toEqual([["first", false], ["second", false]]);
  });

  it("should pass along the pieces with their styles and shapes", () => {
    expect(flat.pieces[0]).toEqual({ key: "l", label: "L", color: "#ff8800", shape: ["#.", "##"] });
  });

  it("should say which directory the section was read from", () => {
    expect(flat.directory).toBe("/puzzles/flat");
  });

  describe("and a puzzle was solved with its current cells", () => {
    beforeEach(async () => {
      progress.records = [{ section: "flat", name: "first", digest: flat.puzzles[0].digest, solvedAt: SOLVED_AT, note: "mine" }];
      await list();
    });

    it("should report it as solved", () => {
      expect(flat.puzzles[0].solved).toBe(true);
    });

    it("should report when it was solved", () => {
      expect(flat.puzzles[0].solvedAt).toBe(SOLVED_AT);
    });

    it("should include its note", () => {
      expect(flat.puzzles[0].note).toBe("mine");
    });
  });

  describe("and a solved puzzle's cells have changed since", () => {
    beforeEach(async () => {
      progress.records = [{ section: "flat", name: "first", digest: "hash-of-the-old-cells", solvedAt: SOLVED_AT, note: "mine" }];
      await list();
    });

    it("should report it as unsolved", () => {
      expect(flat.puzzles[0].solved).toBe(false);
    });

    it("should clear the solved time", () => {
      expect(flat.puzzles[0].solvedAt).toBeNull();
    });

    it("should keep its note", () => {
      expect(flat.puzzles[0].note).toBe("mine");
    });
  });

  describe("and a puzzle with the same name was solved in the other section", () => {
    beforeEach(async () => {
      progress.records = [{ section: "stacked", name: "first", digest: flat.puzzles[0].digest, solvedAt: SOLVED_AT, note: "" }];
      await list();
    });

    it("should leave the flat puzzle unsolved", () => {
      expect(flat.puzzles[0].solved).toBe(false);
    });
  });

  describe("and some puzzle files have mistakes", () => {
    beforeEach(async () => {
      files.sources.flat = flatSource({ "one.txt": `# first\n${FIRST}\n\n# broken\nzz..\n....\n....\n` });
      await list();
    });

    it("should report the mistakes", () => {
      expect(flat.problems).toEqual(['one.txt: puzzle "broken" uses "z", which is not a piece in pieces.toml']);
    });

    it("should still list the puzzles that are fine", () => {
      expect(flat.puzzles.map((puzzle) => puzzle.name)).toEqual(["first"]);
    });
  });

  describe("and a section's files cannot be read", () => {
    beforeEach(async () => {
      files.sources.flat = new PuzzleFilesError("pieces.toml: line 1: broken");
      await list();
    });

    it("should report the failure as that section's problem", () => {
      expect(flat.problems).toEqual(["pieces.toml: line 1: broken"]);
    });

    it("should still list the other section", () => {
      expect(snapshot.sections[1].puzzles.map((puzzle) => puzzle.name)).toEqual(["tower"]);
    });
  });

  describe("and the failure is not one the files adapter describes", () => {
    it("should let it surface", async () => {
      files.sources.flat = new Error("boom");
      await expect(new ListPuzzlesCommand(files, progress, photos).execute()).rejects.toThrow("boom");
    });
  });

  describe("and photos are turned off", () => {
    it("should leave the photo sections out", () => {
      expect(snapshot.sections).toHaveLength(2);
    });
  });

  describe("and photos are turned on", () => {
    const image = { thumb: "/t", full: "/f", page: "/p" };

    beforeEach(async () => {
      photos.puzzles = [
        { number: 1, section: "photo-flat", image },
        { number: 181, section: "photo-stacked", image },
      ];
      progress.records = [{ section: "photo-flat", name: "001", digest: photoDigest(1), solvedAt: SOLVED_AT, note: "" }];
      await list();
    });

    it("should add the photo sections after the file sections", () => {
      expect(snapshot.sections.map((section) => section.id)).toEqual(["flat", "stacked", "photo-flat", "photo-stacked"]);
    });

    it("should name photo puzzles by their zero-padded number", () => {
      expect(snapshot.sections[3].puzzles[0].name).toBe("181");
    });

    it("should attach the image to each photo puzzle", () => {
      expect(snapshot.sections[2].puzzles[0].image).toEqual(image);
    });

    it("should carry over photo puzzles that were already solved", () => {
      expect(snapshot.sections[2].puzzles[0].solved).toBe(true);
    });
  });
});
