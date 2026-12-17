import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_BOARD_STYLE } from "@/models/puzzle";
import { useDom } from "@testing/helpers/dom";
import { Board } from "./board";

const PIECES = [
  { key: "a", label: "A", color: "#ffee00" },
  { key: "b", label: "", color: "#223388" },
];

describe("when drawing a board", () => {
  useDom();
  let svg: SVGSVGElement;

  const draw = (cell: "round" | "square" = "round", layers = [["aa.", ".b."]]) => {
    const { container } = render(<Board layers={layers} style={{ ...DEFAULT_BOARD_STYLE, cell }} pieces={PIECES} title="demo" />);
    svg = container.querySelector("svg") as SVGSVGElement;
  };

  beforeEach(() => draw());

  it("should name the drawing after the puzzle", () => {
    expect(svg.getAttribute("aria-label")).toBe("demo");
  });

  it("should draw a circle for every position on a round board", () => {
    expect(svg.querySelectorAll("circle")).toHaveLength(6);
  });

  it("should fill empty positions with the hole colour", () => {
    expect(svg.querySelectorAll(`circle[fill="${DEFAULT_BOARD_STYLE.hole}"]`)).toHaveLength(3);
  });

  it("should fill a piece's cells with its colour", () => {
    expect(svg.querySelectorAll('circle[fill="#ffee00"]')).toHaveLength(2);
  });

  it("should join neighbouring cells of one piece", () => {
    expect(svg.querySelectorAll('line[stroke="#ffee00"]')).toHaveLength(1);
  });

  it("should label cells with the piece's label", () => {
    expect([...svg.querySelectorAll("text")].map((text) => text.textContent)).toEqual(["A", "A"]);
  });

  it("should pick label ink that contrasts with the piece", () => {
    expect(svg.querySelector("text")?.getAttribute("fill")).toBe("#000000");
  });

  describe("and the board uses square cells", () => {
    beforeEach(() => draw("square"));

    it("should draw no circles", () => {
      expect(svg.querySelectorAll("circle")).toHaveLength(0);
    });
  });

  describe("and the puzzle is a stack", () => {
    beforeEach(() => draw("round", [["a"], ["ab", ".b"]]));

    it("should draw one group per layer", () => {
      expect(svg.querySelectorAll("g[data-layer]")).toHaveLength(2);
    });
  });
});
