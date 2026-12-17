import { describe, expect, it } from "vitest";
import { type Cell, formsPiece, orientations, cellsFromShape, shapeProblem } from "./pieces";

const CORNER = ["#.", "##"];

describe("when checking whether cells form a piece", () => {
  const cases: { title: string; cells: Cell[]; expected: boolean }[] = [
    { title: "accept the shape as drawn", cells: [[0, 0], [0, 1], [1, 1]], expected: true },
    { title: "accept the shape anywhere on the board", cells: [[4, 7], [4, 8], [5, 8]], expected: true },
    { title: "accept a quarter turn", cells: [[0, 0], [1, 0], [0, 1]], expected: true },
    { title: "accept a mirror image", cells: [[1, 0], [0, 1], [1, 1]], expected: true },
    { title: "reject a straight line", cells: [[0, 0], [1, 0], [2, 0]], expected: false },
    { title: "reject too few cells", cells: [[0, 0], [0, 1]], expected: false },
    { title: "reject cells that are not connected the same way", cells: [[0, 0], [2, 1], [1, 1]], expected: false },
  ];

  cases.forEach(({ title, cells, expected }) => {
    it(`should ${title}`, () => {
      expect(formsPiece(cells, CORNER)).toBe(expected);
    });
  });
});

describe("when checking a piece that looks different in the mirror", () => {
  const HOOK = ["#.", "#.", "##"];
  const cases: { title: string; rows: string[] }[] = [
    { title: "as drawn", rows: ["#.", "#.", "##"] },
    { title: "flipped left to right", rows: [".#", ".#", "##"] },
    { title: "flipped top to bottom", rows: ["##", "#.", "#."] },
    { title: "flipped both ways", rows: ["##", ".#", ".#"] },
    { title: "turned a quarter", rows: ["###", "#.."] },
    { title: "turned a quarter and flipped left to right", rows: ["###", "..#"] },
    { title: "turned a quarter and flipped top to bottom", rows: ["#..", "###"] },
    { title: "turned a quarter and flipped both ways", rows: ["..#", "###"] },
  ];

  cases.forEach(({ title, rows }) => {
    it(`should accept it ${title}`, () => {
      expect(formsPiece(cellsFromShape(rows), HOOK)).toBe(true);
    });
  });

  it("should still reject a different piece of the same size", () => {
    expect(formsPiece(cellsFromShape(["##", "##"]), HOOK)).toBe(false);
  });
});

describe("when listing the orientations of a piece", () => {
  const cases = [
    { title: "find one for a square", shape: ["##", "##"], expected: 1 },
    { title: "find two for a straight line", shape: ["###"], expected: 2 },
    { title: "find four for a corner", shape: CORNER, expected: 4 },
    { title: "find eight for a piece with no symmetry", shape: ["#.", "#.", "##"], expected: 8 },
  ];

  cases.forEach(({ title, shape, expected }) => {
    it(`should ${title}`, () => {
      expect(orientations(cellsFromShape(shape)).size).toBe(expected);
    });
  });
});

describe("when validating a piece shape", () => {
  const cases = [
    { title: "accept filled and empty cells", shape: ["#.", "##"], expected: null },
    { title: "reject other characters", shape: ["#x"], expected: 'shape may only use "#" and ".", found "x"' },
    { title: "reject a shape with nothing filled", shape: ["..", ".."], expected: "shape has no filled cells" },
  ];

  cases.forEach(({ title, shape, expected }) => {
    it(`should ${title}`, () => {
      expect(shapeProblem(shape)).toBe(expected);
    });
  });
});
