import { describe, expect, it } from "vitest";
import { CORNER, DOMINO, puzzleSection, SPARE, trackedPuzzle } from "@testing/helpers/fixtures";
import type { TrackerSnapshot } from "../model/tracker";
import { toPlaceOptions, findPuzzle, neighbour, remainingPieces, nextUnsolved, previousUnsolved, replacePuzzle, tally, visibleSections, allPuzzles } from "./tracker-view";

const image = { thumb: "/t", full: "/f", page: "/p" };

const snapshot: TrackerSnapshot = {
  sections: [
    puzzleSection({ puzzles: [trackedPuzzle({ name: "a", solved: true }), trackedPuzzle({ name: "b" })] }),
    puzzleSection({ id: "stacked", puzzles: [trackedPuzzle({ section: "stacked", name: "c" })] }),
    puzzleSection({ id: "photo-flat", puzzles: [trackedPuzzle({ section: "photo-flat", name: "001", solved: true, image })] }),
  ],
};

const names = (sections: { puzzles: { name: string }[] }[]) => sections.map((section) => section.puzzles.map((puzzle) => puzzle.name));

describe("when filtering what the page shows", () => {
  const cases = [
    { title: "show everything with no filters", filters: { status: "all", kind: "all", toPlace: null, toPlaceMode: "exactly" }, expected: [["a", "b"], ["c"], ["001"]] },
    { title: "show only solved puzzles", filters: { status: "solved", kind: "all", toPlace: null, toPlaceMode: "exactly" }, expected: [["a"], [], ["001"]] },
    { title: "show only unsolved puzzles", filters: { status: "unsolved", kind: "all", toPlace: null, toPlaceMode: "exactly" }, expected: [["b"], ["c"]] },
    { title: "show flat sections, photos included", filters: { status: "all", kind: "flat", toPlace: null, toPlaceMode: "exactly" }, expected: [["a", "b"], ["001"]] },
    { title: "show stacked sections", filters: { status: "all", kind: "stacked", toPlace: null, toPlaceMode: "exactly" }, expected: [["c"]] },
  ] as const;

  cases.forEach(({ title, filters, expected }) => {
    it(`should ${title}`, () => {
      expect(names(visibleSections(snapshot, filters))).toEqual(expected);
    });
  });

  it("should keep an emptied file section so its hints stay visible", () => {
    expect(visibleSections(snapshot, { status: "solved", kind: "all", toPlace: null, toPlaceMode: "exactly" }).map((section) => section.id)).toContain("stacked");
  });

  it("should drop a photo section with nothing left to show", () => {
    expect(visibleSections(snapshot, { status: "unsolved", kind: "all", toPlace: null, toPlaceMode: "exactly" }).map((section) => section.id)).not.toContain("photo-flat");
  });
});

describe("when counting progress", () => {
  it("should count solved puzzles against the total", () => {
    expect(tally(allPuzzles(snapshot))).toEqual({ solved: 2, total: 4 });
  });
});

describe("when moving between puzzles", () => {
  const cases = [
    { title: "step forward within a section", from: "a", delta: 1, expected: "b" },
    { title: "step forward into the next section", from: "b", delta: 1, expected: "c" },
    { title: "step back", from: "c", delta: -1, expected: "b" },
    { title: "stop at the first puzzle", from: "a", delta: -1, expected: undefined },
  ];

  cases.forEach(({ title, from, delta, expected }) => {
    it(`should ${title}`, () => {
      const section = from === "c" ? "stacked" : "flat";
      expect(neighbour(snapshot, { section, name: from }, delta)?.name).toBe(expected);
    });
  });

  it("should find nothing next to a puzzle that no longer exists", () => {
    expect(neighbour(snapshot, { section: "flat", name: "gone" }, 1)).toBeNull();
  });
});

describe("when looking for the next unsolved puzzle", () => {
  const cases = [
    { title: "start from the top when nothing is open", from: null, kind: "all", expected: "b" },
    { title: "skip past the open puzzle", from: { section: "flat", name: "b" }, kind: "all", expected: "c" },
    { title: "wrap around to the start", from: { section: "stacked", name: "c" }, kind: "all", expected: "b" },
    { title: "respect the kind filter", from: null, kind: "stacked", expected: "c" },
  ] as const;

  cases.forEach(({ title, from, kind, expected }) => {
    it(`should ${title}`, () => {
      expect(nextUnsolved(snapshot, from, { kind, toPlace: null, toPlaceMode: "exactly" })?.name).toBe(expected);
    });
  });

  it("should find nothing when everything is solved", () => {
    const done = { sections: [puzzleSection({ puzzles: [trackedPuzzle({ solved: true })] })] };
    expect(nextUnsolved(done, null, { kind: "all", toPlace: null, toPlaceMode: "exactly" })).toBeNull();
  });
});

describe("when looking for the previous unsolved puzzle", () => {
  const cases = [
    { title: "start from the bottom when nothing is open", from: null, kind: "all", expected: "c" },
    { title: "skip past the open puzzle", from: { section: "stacked", name: "c" }, kind: "all", expected: "b" },
    { title: "wrap around to the end", from: { section: "flat", name: "b" }, kind: "all", expected: "c" },
    { title: "respect the kind filter", from: { section: "flat", name: "b" }, kind: "stacked", expected: "c" },
  ] as const;

  cases.forEach(({ title, from, kind, expected }) => {
    it(`should ${title}`, () => {
      expect(previousUnsolved(snapshot, from, { kind, toPlace: null, toPlaceMode: "exactly" })?.name).toBe(expected);
    });
  });

  it("should find nothing when the current puzzle is the only unsolved match", () => {
    const onlyOne = { sections: [puzzleSection({ puzzles: [trackedPuzzle({ name: "only" })] })] };
    expect(previousUnsolved(onlyOne, { section: "flat", name: "only" }, { kind: "all", toPlace: null, toPlaceMode: "exactly" })).toBeNull();
  });
});

describe("when working out which pieces still need placing", () => {
  const pieces = [CORNER, DOMINO, SPARE];
  const cases = [
    { title: "list every piece for an empty board", layers: [["....", "...."]], expected: ["l", "d", "s"] },
    { title: "leave out pieces already on the board", layers: [["l.dd", "ll.."]], expected: ["s"] },
    { title: "look at every layer of a stack", layers: [["l"], ["ls", ".s"]], expected: ["d"] },
    { title: "list nothing when every piece is placed", layers: [["ldds"]], expected: [] },
  ];

  cases.forEach(({ title, layers, expected }) => {
    it(`should ${title}`, () => {
      expect(remainingPieces(trackedPuzzle({ layers }), pieces).map((piece) => piece.key)).toEqual(expected);
    });
  });
});

describe("when filtering by how many pieces are left to place", () => {
  const counted: TrackerSnapshot = {
    sections: [
      puzzleSection({
        puzzles: [
          trackedPuzzle({ name: "none left", layers: [["ldds"]], solved: true }),
          trackedPuzzle({ name: "one left", layers: [["l.dd"]] }),
          trackedPuzzle({ name: "also one left", layers: [["dd.s"]] }),
          trackedPuzzle({ name: "all left", layers: [["...."]] }),
        ],
      }),
      puzzleSection({ id: "photo-flat", pieces: [], puzzles: [trackedPuzzle({ section: "photo-flat", name: "001", layers: [], image })] }),
    ],
  };

  it("should offer each count that occurs, smallest first", () => {
    expect(toPlaceOptions(counted)).toEqual([0, 1, 3]);
  });

  it("should show only the puzzles with that many pieces left", () => {
    expect(names(visibleSections(counted, { status: "all", kind: "all", toPlace: 1, toPlaceMode: "exactly" }))).toEqual([["one left", "also one left"]]);
  });

  const modes = [
    { title: "at most that many, the number itself included", mode: "atMost", toPlace: 1, expected: [["none left", "one left", "also one left"]] },
    { title: "at least that many, the number itself included", mode: "atLeast", toPlace: 1, expected: [["one left", "also one left", "all left"]] },
    { title: "exactly that many", mode: "exactly", toPlace: 3, expected: [["all left"]] },
    { title: "at most a number between the counts that occur", mode: "atMost", toPlace: 2, expected: [["none left", "one left", "also one left"]] },
  ] as const;

  modes.forEach(({ title, mode, toPlace, expected }) => {
    it(`should show puzzles with ${title}`, () => {
      expect(names(visibleSections(counted, { status: "all", kind: "all", toPlace, toPlaceMode: mode }))).toEqual(expected);
    });
  });

  it("should make the next unsolved puzzle respect the mode", () => {
    expect(nextUnsolved(counted, null, { kind: "all", toPlace: 2, toPlaceMode: "atLeast" })?.name).toBe("all left");
  });

  it("should combine with the status filter", () => {
    expect(names(visibleSections(counted, { status: "solved", kind: "all", toPlace: 1, toPlaceMode: "exactly" }))).toEqual([[]]);
  });

  it("should leave photo puzzles out, since they have no cells to count", () => {
    expect(visibleSections(counted, { status: "all", kind: "all", toPlace: 0, toPlaceMode: "exactly" }).map((section) => section.id)).toEqual(["flat"]);
  });

  it("should make the next unsolved puzzle respect the count", () => {
    expect(nextUnsolved(counted, null, { kind: "all", toPlace: 3, toPlaceMode: "exactly" })?.name).toBe("all left");
  });

  it("should make the previous unsolved puzzle respect the count", () => {
    expect(previousUnsolved(counted, null, { kind: "all", toPlace: 1, toPlaceMode: "exactly" })?.name).toBe("also one left");
  });
});

describe("when a puzzle changes", () => {
  const updated = trackedPuzzle({ name: "b", solved: true });

  it("should swap it into its section", () => {
    expect(findPuzzle(replacePuzzle(snapshot, updated), { section: "flat", name: "b" })?.solved).toBe(true);
  });

  it("should leave a puzzle with the same name in another section alone", () => {
    const twin = replacePuzzle(snapshot, trackedPuzzle({ section: "stacked", name: "a", solved: false }));
    expect(findPuzzle(twin, { section: "flat", name: "a" })?.solved).toBe(true);
  });
});
