import { describe, expect, it } from "vitest";
import { contrast, inkFor, layoutBoard } from "./board-geometry";

describe("when laying out a board", () => {
  const flat = layoutBoard([["aa.", ".b."]]);
  const stack = layoutBoard([["a"], ["ab", ".b"]]);

  it("should size a flat board from its columns", () => {
    expect(flat.width).toBe(3 * 48 + 28);
  });

  it("should size a flat board from its rows", () => {
    expect(flat.height).toBe(2 * 48 + 28);
  });

  it("should make one cell for every position", () => {
    expect(flat.layers[0].cells).toHaveLength(6);
  });

  it("should leave empty positions without a piece", () => {
    expect(flat.layers[0].cells[2].key).toBeNull();
  });

  it("should link neighbouring cells of the same piece", () => {
    expect(flat.layers[0].links).toEqual([{ key: "a", x1: 38, y1: 38, x2: 86, y2: 38 }]);
  });

  it("should not link neighbouring cells of different pieces", () => {
    expect(flat.layers[0].links.some((link) => link.key === "b")).toBe(false);
  });

  it("should be as wide as the widest layer of a stack", () => {
    expect(stack.width).toBe(2 * 48 + 28);
  });

  it("should centre a narrower layer", () => {
    expect(stack.layers[0].x).toBe(24);
  });

  it("should put each layer below the one before it", () => {
    expect(stack.layers[1].y).toBe(48 + 28 + 12);
  });

  it("should be as tall as all layers and the gaps between them", () => {
    expect(stack.height).toBe(48 + 28 + 12 + 2 * 48 + 28);
  });

  it("should give a photo puzzle with no cells an empty layout", () => {
    expect(layoutBoard([])).toEqual({ width: 0, height: 0, layers: [] });
  });
});

describe("when choosing the label colour for every colour there is to choose from", () => {
  const samples = Array.from({ length: 216 }, (_, index) =>
    `#${[36, 6, 1].map((step) => (Math.floor(index / step) % 6) * 51).map((channel) => channel.toString(16).padStart(2, "0")).join("")}`,
  );

  it("should always reach the contrast needed for normal text", () => {
    expect(Math.min(...samples.map((color) => contrast(color, inkFor(color))))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("when choosing the label colour for a piece", () => {
  const cases = [
    { title: "dark ink on a light piece", color: "#ffee00", expected: "#000000" },
    { title: "light ink on a dark piece", color: "#223388", expected: "#ffffff" },
    { title: "dark ink on a light three-digit colour", color: "#fff", expected: "#000000" },
    { title: "light ink when the colour is not hex", color: "rebeccapurple", expected: "#ffffff" },
    { title: "dark ink on a light colour written with an alpha channel", color: "#DCD6D6FF", expected: "#000000" },
    { title: "light ink on a dark colour written with an alpha channel", color: "#493B76FF", expected: "#ffffff" },
    { title: "dark ink on a light four-digit colour", color: "#fffa", expected: "#000000" },
    { title: "dark ink on a mid-tone where it contrasts better than white", color: "#86A9BF", expected: "#000000" },
  ];

  cases.forEach(({ title, color, expected }) => {
    it(`should use ${title}`, () => {
      expect(inkFor(color)).toBe(expected);
    });
  });
});
