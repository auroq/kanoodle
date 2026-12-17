import { describe, expect, it } from "vitest";
import { DEFAULT_BOARD_STYLE } from "@/models/puzzle";
import { flatSource, stackedSource } from "@testing/helpers/fixtures";
import { parseFlatPuzzles, parseStackedPuzzles } from "./puzzle-parser";

describe("when parsing flat puzzle files", () => {
  const parsed = parseFlatPuzzles(
    flatSource({ "one.txt": "# first\nl.dd\nll..\n....\n\n# second\n....\n..ll\n...l\n", "two.txt": "dd..\n....\n....\n" }),
  );

  it("should find every puzzle in file order", () => {
    expect(parsed.puzzles.map((puzzle) => puzzle.name)).toEqual(["first", "second", "two"]);
  });

  it("should keep the cells as a single layer", () => {
    expect(parsed.puzzles[0].layers).toEqual([["l.dd", "ll..", "...."]]);
  });

  it("should give each puzzle its own hash", () => {
    expect(new Set(parsed.puzzles.map((puzzle) => puzzle.digest)).size).toBe(3);
  });

  it("should report no problems", () => {
    expect(parsed.problems).toEqual([]);
  });

  describe("and a puzzle cannot be used", () => {
    const cases = [
      { title: "the wrong number of rows", text: "....\n....\n", problem: 'bad.txt: puzzle "bad" must be 3 rows of 4 characters' },
      { title: "a row of the wrong length", text: ".....\n....\n....\n", problem: 'bad.txt: puzzle "bad" must be 3 rows of 4 characters' },
      { title: "an unknown letter", text: "zz..\n....\n....\n", problem: 'bad.txt: puzzle "bad" uses "z", which is not a piece in pieces.toml' },
      { title: "cells that do not form the piece", text: "l...\n....\nl..l\n", problem: 'bad.txt: puzzle "bad" has cells marked "l" that do not form piece "l" in any rotation or flip' },
      { title: "a piece drawn with the wrong number of cells", text: "ll..\nll..\n....\n", problem: 'bad.txt: puzzle "bad" has 4 cells marked "l", but the shape of piece "l" has 3' },
      { title: "layers", text: "....\n-\n....\n", problem: 'bad.txt: puzzle "bad" has layers, which only stacked puzzles can have' },
      { title: "no grid at all", text: "# just a name\n", problem: "bad.txt: no grid found" },
    ];

    cases.forEach(({ title, text, problem }) => {
      it(`should report ${title}`, () => {
        expect(parseFlatPuzzles(flatSource({ "bad.txt": text })).problems).toEqual([problem]);
      });
    });

    it("should still return the puzzles that are fine", () => {
      const mixed = parseFlatPuzzles(flatSource({ "mix.txt": "# good\ndd..\n....\n....\n\n# bad\nzz..\n....\n....\n" }));
      expect(mixed.puzzles.map((puzzle) => puzzle.name)).toEqual(["good"]);
    });

    it("should skip a second puzzle with the same name", () => {
      const twice = parseFlatPuzzles(flatSource({ "a.txt": "# same\ndd..\n....\n....\n\n# same\n....\ndd..\n....\n" }));
      expect(twice.problems).toEqual(['a.txt: puzzle "same" the name is already used by another puzzle']);
    });
  });

  describe("and the definitions are incomplete", () => {
    it("should report a board without a size", () => {
      const source = flatSource({ "a.txt": "dd..\n" }, { board: { cols: null, rows: null, style: DEFAULT_BOARD_STYLE } });
      expect(parseFlatPuzzles(source).problems).toEqual(["pieces.toml: [board] needs cols and rows for flat puzzles"]);
    });

    it("should report a piece whose shape is not usable", () => {
      const source = flatSource({}, { pieces: [{ key: "x", label: "x", color: "#000", shape: ["#?"] }] });
      expect(parseFlatPuzzles(source).problems).toEqual(['pieces.toml: piece "x" shape may only use "#" and ".", found "?"']);
    });

    it("should accept any arrangement of a piece that has no shape", () => {
      const source = flatSource({ "a.txt": "x..x\n....\n.x..\n" }, { pieces: [{ key: "x", label: "x", color: "#000", shape: null }] });
      expect(parseFlatPuzzles(source).puzzles.map((puzzle) => puzzle.name)).toEqual(["a"]);
    });

    it("should refuse a puzzle that uses a piece whose shape is not usable", () => {
      const source = flatSource({ "a.txt": "x...\n....\n....\n" }, { pieces: [{ key: "x", label: "x", color: "#000", shape: ["#?"] }] });
      expect(parseFlatPuzzles(source).problems).toContain('a.txt: puzzle "a" uses piece "x", whose shape is not usable');
    });

    it("should stay quiet when the directory is simply empty", () => {
      const source = flatSource({}, { pieces: [], board: { cols: null, rows: null, style: DEFAULT_BOARD_STYLE } });
      expect(parseFlatPuzzles(source).problems).toEqual([]);
    });
  });
});

describe("when parsing stacked puzzle files", () => {
  const parsed = parseStackedPuzzles(stackedSource({ "towers.txt": "# tower\na\n-\nab\n.b\n" }));

  it("should split each puzzle into layers from top to bottom", () => {
    expect(parsed.puzzles[0].layers).toEqual([["a"], ["ab", ".b"]]);
  });

  it("should report no problems", () => {
    expect(parsed.problems).toEqual([]);
  });

  describe("and a stack cannot be used", () => {
    const cases = [
      { title: "an unknown letter", text: "z\n", problem: 'bad.txt: puzzle "bad" uses "z", which is not a piece in pieces.toml' },
      { title: "an empty layer", text: "a\n-\n-\nb\n", problem: 'bad.txt: puzzle "bad" has an empty layer (layer 2)' },
      { title: "a leading separator", text: "-\na\n", problem: 'bad.txt: puzzle "bad" has an empty layer (layer 1)' },
      { title: "a ragged layer", text: "a\n-\nab\na\n", problem: 'bad.txt: puzzle "bad" has rows of different lengths in layer 2' },
    ];

    cases.forEach(({ title, text, problem }) => {
      it(`should report ${title}`, () => {
        expect(parseStackedPuzzles(stackedSource({ "bad.txt": text })).problems).toEqual([problem]);
      });
    });
  });
});
