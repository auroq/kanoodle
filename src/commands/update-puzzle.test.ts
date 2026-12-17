import { beforeEach, describe, expect, it } from "vitest";
import { BadRequestError, NotFoundError } from "@/models/errors";
import type { TrackedPuzzle } from "@/models/puzzle";
import { FakeProgress } from "@testing/helpers/fakes";
import { puzzleSection, trackedPuzzle } from "@testing/helpers/fixtures";
import { UpdatePuzzleCommand } from "./update-puzzle";

const NOW = "2026-05-06T07:08:09.000Z";
const EARLIER = "2026-01-02T03:04:05.000Z";

describe("when updating a puzzle", () => {
  let progress: FakeProgress;
  let puzzle: TrackedPuzzle;
  let command: UpdatePuzzleCommand;
  let result: TrackedPuzzle;

  beforeEach(() => {
    progress = new FakeProgress();
    puzzle = trackedPuzzle();
    const puzzles = { execute: async () => ({ sections: [puzzleSection({ puzzles: [puzzle] })] }) };
    command = new UpdatePuzzleCommand(puzzles, progress, () => new Date(NOW));
  });

  describe("and it is marked solved", () => {
    beforeEach(async () => {
      result = await command.execute("flat", "first", { solved: true });
    });

    it("should return it as solved", () => {
      expect(result.solved).toBe(true);
    });

    it("should stamp it with the current time", () => {
      expect(result.solvedAt).toBe(NOW);
    });

    it("should store the hash of the cells it was solved with", () => {
      expect(progress.records[0].digest).toBe("digest-first");
    });
  });

  describe("and it is marked solved when it already was", () => {
    beforeEach(async () => {
      puzzle.solved = true;
      puzzle.solvedAt = EARLIER;
      result = await command.execute("flat", "first", { solved: true });
    });

    it("should keep the original solved time", () => {
      expect(result.solvedAt).toBe(EARLIER);
    });
  });

  describe("and it is marked unsolved", () => {
    beforeEach(async () => {
      puzzle.solved = true;
      puzzle.solvedAt = EARLIER;
      puzzle.note = "keep me";
      result = await command.execute("flat", "first", { solved: false });
    });

    it("should clear the solved time", () => {
      expect(progress.records[0].solvedAt).toBeNull();
    });

    it("should keep the note", () => {
      expect(progress.records[0].note).toBe("keep me");
    });
  });

  describe("and only a note is given", () => {
    beforeEach(async () => {
      puzzle.solved = true;
      puzzle.solvedAt = EARLIER;
      result = await command.execute("flat", "first", { note: "tricky corner" });
    });

    it("should store the note", () => {
      expect(progress.records[0].note).toBe("tricky corner");
    });

    it("should leave the solved time alone", () => {
      expect(progress.records[0].solvedAt).toBe(EARLIER);
    });
  });

  describe("and the puzzle cannot be found", () => {
    const cases = [
      { title: "an unknown puzzle name", section: "flat", name: "nope" },
      { title: "a section with no such puzzle", section: "stacked", name: "first" },
      { title: "an unknown section", section: "sideways", name: "first" },
    ];

    cases.forEach(({ title, section, name }) => {
      it(`should refuse ${title}`, async () => {
        await expect(command.execute(section, name, { solved: true })).rejects.toBeInstanceOf(NotFoundError);
      });
    });

    it("should store nothing", async () => {
      await command.execute("flat", "nope", { solved: true }).catch(() => undefined);
      expect(progress.records).toEqual([]);
    });
  });

  describe("and the update is not valid", () => {
    const cases = [
      { title: "a solved flag that is not a boolean", update: { solved: "yes" } },
      { title: "a note that is not text", update: { note: 5 } },
      { title: "a note that is too long", update: { note: "x".repeat(2001) } },
      { title: "an update with nothing in it", update: {} },
      { title: "an update that is a list", update: [true] },
      { title: "an update that is not an object", update: "solved" },
    ];

    cases.forEach(({ title, update }) => {
      it(`should refuse ${title}`, async () => {
        await expect(command.execute("flat", "first", update)).rejects.toBeInstanceOf(BadRequestError);
      });
    });
  });
});
