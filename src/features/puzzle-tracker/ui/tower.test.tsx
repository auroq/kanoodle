import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDom } from "@testing/helpers/dom";
import { DEFAULT_BOARD_STYLE, type PieceStyle } from "@/models/puzzle";
import { projectTower, Tower } from "./tower";

const PIECES: PieceStyle[] = [
  { key: "a", label: "A", color: "#d97706" },
  { key: "b", label: "B", color: "#2563eb" },
];

describe("when showing a 3D tower", () => {
  useDom();

  it("should project centered cells from top to bottom and sort them by depth", () => {
    const cells = projectTower([["a."], ["bb", "b."]], 0, 0);
    const top = cells.find((cell) => cell.layer === 0 && cell.col === 0 && cell.row === 0);
    const bottom = cells.find((cell) => cell.layer === 1 && cell.col === 0 && cell.row === 0);

    expect(top).toMatchObject({ key: "a", x: -0.5, y: -0.82 });
    expect(bottom).toMatchObject({ key: "b", x: -0.5 });
    expect(bottom?.y).toBeCloseTo(0);
    expect(cells.find((cell) => cell.layer === 0 && cell.col === 1)?.key).toBeNull();
    expect(cells.map((cell) => cell.depth)).toEqual([...cells.map((cell) => cell.depth)].sort((a, b) => a - b));
  });

  it("should show colored beads and subdued empty cells", () => {
    render(<Tower layers={[["a.", "bb"]]} style={DEFAULT_BOARD_STYLE} pieces={PIECES} />);

    const svg = screen.getByRole("img", { name: "Rotatable 3D tower" });
    expect(svg.querySelector('[data-cell="0-0-0"]')?.getAttribute("data-piece")).toBe("a");
    expect(svg.querySelector('[data-cell="0-0-0"] circle')?.getAttribute("fill")).toMatch(/^url\(#tower-bead-/);
    expect(svg.querySelector('[data-cell="0-1-0"]')?.getAttribute("data-piece")).toBe("empty");
    expect(svg.querySelector('[data-cell="0-1-0"]')?.getAttribute("stroke-opacity")).toBe("0.38");
    expect(svg.querySelector("radialGradient stop[offset='32%']")?.getAttribute("stop-color")).toBe("#d97706");
  });

  it("should rotate by dragging and reset from the keyboard or controls", () => {
    render(<Tower layers={[["a"]]} style={DEFAULT_BOARD_STYLE} pieces={PIECES} />);

    const svg = screen.getByRole("img", { name: "Rotatable 3D tower" });
    const viewer = svg.parentElement as HTMLDivElement;
    const initialYaw = viewer.dataset.yaw;
    fireEvent.pointerDown(svg, { pointerId: 7, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(svg, { pointerId: 7, clientX: 40, clientY: 20 });
    fireEvent.pointerUp(svg, { pointerId: 7, clientX: 40, clientY: 20 });
    expect(viewer.dataset.yaw).not.toBe(initialYaw);

    fireEvent.keyDown(svg, { key: "ArrowLeft" });
    expect(viewer.dataset.yaw).not.toBe(initialYaw);
    fireEvent.keyDown(svg, { key: "Home" });
    expect(viewer.dataset.yaw).toBe(initialYaw);
    fireEvent.click(screen.getByRole("button", { name: "Rotate tower right" }));
    expect(viewer.dataset.yaw).not.toBe(initialYaw);
    fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
    expect(viewer.dataset.yaw).toBe(initialYaw);
  });
});