import { describe, expect, it } from "vitest";
import { parseDefinitions } from "./definitions";
import { PuzzleFilesError } from "./puzzle-files-error";

const FULL = `
[board]
cols = 6
rows = 4
cell = "square"
background = "#000000"

[pieces.t]
label = "T"
color = "#7b4fd6"
shape = ["###", ".#."]

[pieces.x]
`;

describe("when reading a pieces file", () => {
  const definitions = parseDefinitions(FULL);

  it("should read the board size", () => {
    expect([definitions.board.cols, definitions.board.rows]).toEqual([6, 4]);
  });

  it("should read the board styling and default what is missing", () => {
    expect(definitions.board.style).toEqual({ cell: "square", background: "#000000", hole: "#f4f2ee" });
  });

  it("should read a piece with its label, colour and shape", () => {
    expect(definitions.pieces[0]).toEqual({ key: "t", label: "T", color: "#7b4fd6", shape: ["###", ".#."] });
  });

  it("should default a bare piece to its key, grey and no shape", () => {
    expect(definitions.pieces[1]).toEqual({ key: "x", label: "x", color: "#888888", shape: null });
  });

  describe("and the file leaves the board out", () => {
    it("should leave the size unset", () => {
      expect(parseDefinitions("[pieces.a]\n").board.cols).toBeNull();
    });
  });

  describe("and the file is not usable", () => {
    const cases = [
      { title: "broken TOML", source: "[board\n", message: /pieces\.toml: line 1/ },
      { title: "a board size that is not a whole number", source: "[board]\ncols = 2.5\n", message: /cols must be a whole number/ },
      { title: "an unknown cell style", source: '[board]\ncell = "hex"\n', message: /cell must be "round" or "square"/ },
      { title: "a piece key longer than one character", source: "[pieces.ab]\n", message: /single character/ },
      { title: "a reserved piece key", source: '[pieces."."]\n', message: /cannot be a piece key/ },
      { title: "a shape that is not a list of rows", source: '[pieces.a]\nshape = "##"\n', message: /shape must be a list of text rows/ },
      { title: "a colour that is not text", source: "[pieces.a]\ncolor = 5\n", message: /color must be text/ },
    ];

    cases.forEach(({ title, source, message }) => {
      it(`should reject ${title}`, () => {
        expect(() => parseDefinitions(source)).toThrow(message);
      });
    });

    it("should raise the adapter's own error type", () => {
      expect(() => parseDefinitions("[board\n")).toThrow(PuzzleFilesError);
    });
  });
});
