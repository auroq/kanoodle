import { describe, expect, it } from "vitest";
import { splitGrids, splitLayers } from "./grid-text";

describe("when splitting the text of a grid file", () => {
  const cases = [
    { title: "name a single grid after the file", text: "ab\ncd\n", expected: [{ name: "file", rows: ["ab", "cd"] }] },
    {
      title: "separate grids on blank lines and number them",
      text: "ab\n\ncd\n",
      expected: [
        { name: "file-1", rows: ["ab"] },
        { name: "file-2", rows: ["cd"] },
      ],
    },
    { title: "take the name from a hash line", text: "# first\nab\n", expected: [{ name: "first", rows: ["ab"] }] },
    {
      title: "start a new grid at a hash line",
      text: "ab\n# next\ncd\n",
      expected: [
        { name: "file-1", rows: ["ab"] },
        { name: "next", rows: ["cd"] },
      ],
    },
    { title: "ignore surrounding whitespace", text: "\n\n  ab  \r\n\n\n", expected: [{ name: "file", rows: ["ab"] }] },
    { title: "find nothing in text without a grid", text: "# only a name\n\n", expected: [] },
  ];

  cases.forEach(({ title, text, expected }) => {
    it(`should ${title}`, () => {
      expect(splitGrids(text, "file")).toEqual(expected);
    });
  });
});

describe("when splitting a grid into layers", () => {
  const cases = [
    { title: "keep a grid without dashes as one layer", rows: ["ab", "cd"], expected: [["ab", "cd"]] },
    { title: "start a new layer at a line of dashes", rows: ["a", "-", "ab", ".b"], expected: [["a"], ["ab", ".b"]] },
    { title: "accept any number of dashes", rows: ["a", "-----", "b"], expected: [["a"], ["b"]] },
    { title: "leave an empty layer where dashes repeat", rows: ["a", "-", "-", "b"], expected: [["a"], [], ["b"]] },
  ];

  cases.forEach(({ title, rows, expected }) => {
    it(`should ${title}`, () => {
      expect(splitLayers(rows)).toEqual(expected);
    });
  });
});
