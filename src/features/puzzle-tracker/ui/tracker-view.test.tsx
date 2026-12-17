import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { useDom } from "@testing/helpers/dom";
import { fakeTracker } from "@testing/helpers/fake-tracker";
import { puzzleSection, trackedPuzzle } from "@testing/helpers/fixtures";
import type { PuzzleTracker } from "../commands/use-puzzle-tracker";
import { TrackerView } from "./tracker-view";

describe("when the tracker page is shown", () => {
  useDom();
  let tracker: PuzzleTracker;

  const show = (overrides: Partial<PuzzleTracker> = {}) => {
    tracker = fakeTracker(overrides);
    render(<TrackerView tracker={tracker} />);
  };

  describe("and puzzles have loaded", () => {
    beforeEach(() =>
      show({
        tally: { solved: 1, total: 2 },
        sections: [puzzleSection({ puzzles: [trackedPuzzle({ name: "a", solved: true }), trackedPuzzle({ name: "b" })] })],
      }),
    );

    it("should show how many are solved", () => {
      expect(document.querySelector(".tally")?.textContent).toBe("1 of 2 solved");
    });

    it("should report progress as a percentage", () => {
      expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("50");
    });

    it("should show a card for each puzzle", () => {
      expect(screen.getAllByRole("button", { name: /, (un)?solved$/ })).toHaveLength(2);
    });

    it("should say on the card that a puzzle is solved", () => {
      expect(screen.getByRole("button", { name: "a, solved" })).toBeTruthy();
    });

    it("should show where the section's files live", () => {
      expect(screen.getByText("/puzzles/flat")).toBeTruthy();
    });

    it("should offer no way to choose a directory or upload a file", () => {
      expect(document.querySelectorAll("input, form")).toHaveLength(0);
    });

    it("should open a puzzle when its card is clicked", async () => {
      await userEvent.click(screen.getByRole("button", { name: "b, unsolved" }));
      expect(tracker.open).toHaveBeenCalledWith({ section: "flat", name: "b" });
    });

    it("should change the status filter", async () => {
      await userEvent.click(screen.getByRole("button", { name: "Unsolved" }));
      expect(tracker.setStatusFilter).toHaveBeenCalledWith("unsolved");
    });

    it("should change the kind filter", async () => {
      await userEvent.click(screen.getByRole("button", { name: "Stacked" }));
      expect(tracker.setKindFilter).toHaveBeenCalledWith("stacked");
    });

    it("should offer the piece counts that occur", () => {
      expect(within(screen.getByRole("combobox", { name: "Number of pieces to place" })).getAllByRole("option").map((option) => option.textContent)).toEqual(["Any", "0", "1", "2"]);
    });

    it("should filter by the chosen piece count", async () => {
      await userEvent.selectOptions(screen.getByRole("combobox", { name: "Number of pieces to place" }), "2");
      expect(tracker.setToPlaceFilter).toHaveBeenCalledWith(2);
    });

    it("should offer exact, up to and at least matching", () => {
      expect(within(screen.getByRole("combobox", { name: "Match pieces to place" })).getAllByRole("option").map((option) => option.textContent)).toEqual(["exactly", "up to", "at least"]);
    });

    it("should change how the count is matched", async () => {
      await userEvent.selectOptions(screen.getByRole("combobox", { name: "Match pieces to place" }), "at least");
      expect(tracker.setToPlaceMode).toHaveBeenCalledWith("atLeast");
    });

    it("should clear the piece count filter when any is chosen", async () => {
      await userEvent.selectOptions(screen.getByRole("combobox", { name: "Number of pieces to place" }), "");
      expect(tracker.setToPlaceFilter).toHaveBeenCalledWith(null);
    });

    it("should reload the files on request", async () => {
      await userEvent.click(screen.getByRole("button", { name: "Reload files" }));
      expect(tracker.reload).toHaveBeenCalledOnce();
    });

    it("should jump to the next unsolved puzzle on request", async () => {
      await userEvent.click(screen.getByRole("button", { name: "Next unsolved" }));
      expect(tracker.goToNextUnsolved).toHaveBeenCalledOnce();
    });
  });

  describe("and a section has problems", () => {
    beforeEach(() => show({ sections: [puzzleSection({ problems: ['one.txt: puzzle "x" is broken'], puzzles: [] })] }));

    it("should list them", () => {
      expect(within(screen.getByRole("list", { name: "Problems in Flat puzzles" })).getByText('one.txt: puzzle "x" is broken')).toBeTruthy();
    });

    it("should explain how to add puzzles when there are none", () => {
      expect(screen.getByText(/Add a pieces\.toml/)).toBeTruthy();
    });
  });

  describe("and a section has a great many problems", () => {
    beforeEach(() => show({ sections: [puzzleSection({ problems: Array.from({ length: 30 }, (_, index) => `problem ${index + 1}`) })] }));

    it("should show the first few and count the rest", () => {
      expect(within(screen.getByRole("list", { name: "Problems in Flat puzzles" })).getAllByRole("listitem").at(-1)?.textContent).toBe("…and 22 more");
    });
  });

  describe("and a filter hides every puzzle in a section", () => {
    beforeEach(() => show({ filters: { status: "solved", kind: "all", toPlace: null, toPlaceMode: "exactly" }, sections: [puzzleSection({ puzzles: [] })] }));

    it("should say nothing matches", () => {
      expect(screen.getByText("Nothing here matches the filter.")).toBeTruthy();
    });
  });

  describe("and the chosen piece count no longer occurs after a reload", () => {
    beforeEach(() => show({ filters: { status: "all", kind: "all", toPlace: 7, toPlaceMode: "exactly" } }));

    it("should keep showing the chosen count", () => {
      expect((screen.getByRole("combobox", { name: "Number of pieces to place" }) as HTMLSelectElement).value).toBe("7");
    });

    it("should say nothing matches rather than how to add puzzles", () => {
      expect(screen.queryByText(/Add a pieces\.toml/)).toBeNull();
    });
  });

  describe("and everything is solved", () => {
    beforeEach(() => show({ hasUnsolved: false }));

    it("should disable the next unsolved button", () => {
      expect((screen.getByRole("button", { name: "Next unsolved" }) as HTMLButtonElement).disabled).toBe(true);
    });
  });

  describe("and loading failed", () => {
    beforeEach(() => show({ status: "failed", loadError: "could not reach the tracker", sections: [] }));

    it("should explain the failure", () => {
      expect(screen.getByRole("alert").textContent).toBe("Could not load the puzzles: could not reach the tracker");
    });
  });

  describe("and a puzzle is open", () => {
    const open = (overrides: Partial<PuzzleTracker> = {}, puzzle = trackedPuzzle({ note: "old note" })) =>
      show({ selected: puzzle, sections: [puzzleSection({ id: puzzle.section, puzzles: [puzzle] })], hasNext: true, hasPreviousUnsolved: true, hasNextUnsolved: true, ...overrides });

    const dialog = () => within(screen.getByRole("dialog", { name: /^Puzzle /, hidden: true }));

    it("should keep the selected puzzle visible when its section is filtered out", () => {
      const selected = trackedPuzzle({ name: "hidden" });
      show({
        filters: { status: "all", kind: "stacked", toPlace: null, toPlaceMode: "exactly" },
        selected,
        sections: [puzzleSection({ id: "stacked", puzzles: [] })],
        selectedSection: puzzleSection({ puzzles: [selected] }),
      });

      expect(dialog().getByRole("img", { name: "Starting position of hidden", hidden: true })).toBeTruthy();
      expect(dialog().getByRole("region", { name: "Pieces to place", hidden: true })).toBeTruthy();
    });

    describe("and it is unsolved", () => {
      beforeEach(() => open());

      it("should draw its starting position", () => {
        expect(dialog().getByRole("img", { name: "Starting position of first", hidden: true })).toBeTruthy();
      });

      it("should separate fixed pieces from pieces to place", () => {
        expect(within(dialog().getByRole("region", { name: "Pieces to place", hidden: true })).getAllByRole("listitem", { hidden: true }).map((item) => item.getAttribute("aria-label"))).toEqual([
          "Piece S",
        ]);
        expect(within(dialog().getByRole("region", { name: "Fixed pieces", hidden: true })).getAllByRole("listitem", { hidden: true }).map((item) => item.getAttribute("aria-label"))).toEqual([
          "Piece L, fixed on the board",
          "Piece d, fixed on the board",
        ]);
      });

      it("should mark it solved on request", async () => {
        await userEvent.click(dialog().getByRole("button", { name: "Mark solved", hidden: true }));
        expect(tracker.setSolved).toHaveBeenCalledWith({ section: "flat", name: "first" }, true);
      });

      it("should disable previous at the first puzzle", () => {
        expect((dialog().getByRole("button", { name: "← Previous", hidden: true }) as HTMLButtonElement).disabled).toBe(true);
      });

      it("should move to the next puzzle on request", async () => {
        await userEvent.click(dialog().getByRole("button", { name: "Next →", hidden: true }));
        expect(tracker.step).toHaveBeenCalledWith(1);
      });

      it("should offer both unsolved navigation directions", async () => {
        await userEvent.click(dialog().getByRole("button", { name: "← Previous unsolved", hidden: true }));
        await userEvent.click(dialog().getByRole("button", { name: "Next unsolved →", hidden: true }));

        expect(tracker.goToPreviousUnsolved).toHaveBeenCalledOnce();
        expect(tracker.goToNextUnsolved).toHaveBeenCalledOnce();
      });

      it("should close on request", async () => {
        await userEvent.click(dialog().getByRole("button", { name: "Close", hidden: true }));
        expect(tracker.close).toHaveBeenCalledOnce();
      });

      it("should show the saved note", () => {
        expect((dialog().getByRole("textbox", { hidden: true }) as HTMLTextAreaElement).value).toBe("old note");
      });

      it("should save an edited note when focus leaves it", async () => {
        const note = dialog().getByRole("textbox", { hidden: true });
        await userEvent.clear(note);
        await userEvent.type(note, "new note");
        await userEvent.tab();
        expect(tracker.saveNote).toHaveBeenCalledWith({ section: "flat", name: "first" }, "new note");
      });

      it("should not save a note that did not change", async () => {
        await userEvent.click(dialog().getByRole("textbox", { hidden: true }));
        await userEvent.tab();
        expect(tracker.saveNote).not.toHaveBeenCalled();
      });

      it("should not offer a whole-page view for a drawn puzzle", () => {
        expect(dialog().queryByRole("button", { name: "Whole page", hidden: true })).toBeNull();
      });

      const keys = [
        { key: "{ArrowRight}", title: "step forward on the right arrow", check: () => expect(tracker.step).toHaveBeenCalledWith(1) },
        { key: "{ArrowLeft}", title: "step back on the left arrow", check: () => expect(tracker.step).toHaveBeenCalledWith(-1) },
        { key: "s", title: "toggle solved on S", check: () => expect(tracker.setSolved).toHaveBeenCalledWith({ section: "flat", name: "first" }, true) },
        { key: "n", title: "jump to the next unsolved on N", check: () => expect(tracker.goToNextUnsolved).toHaveBeenCalledOnce() },
      ];

      keys.forEach(({ key, title, check }) => {
        it(`should ${title}`, async () => {
          dialog().getByRole("button", { name: "Close", hidden: true }).focus();
          await userEvent.keyboard(key);
          check();
        });
      });

      it("should treat letters typed into the note as text", async () => {
        await userEvent.type(dialog().getByRole("textbox", { hidden: true }), "s");
        expect(tracker.setSolved).not.toHaveBeenCalled();
      });
    });

    describe("and a piece with a shape is still to be placed", () => {
      beforeEach(() => open({}, trackedPuzzle({ layers: [["..dd", "....", "...."]] })));

      it("should draw the piece's shape", () => {
        expect(dialog().getByRole("img", { name: "Shape of piece L", hidden: true }).querySelectorAll("circle")).toHaveLength(3);
      });

      it("should give the drawing a real size so it cannot collapse", () => {
        expect(dialog().getByRole("img", { name: "Shape of piece L", hidden: true }).getAttribute("width")).toBe("62");
      });

      it("should show a piece without a shape as a labelled chip", () => {
        expect(dialog().getByRole("listitem", { name: "Piece S", hidden: true }).textContent).toBe("S");
      });
    });

    describe("and every piece is already on the board", () => {
      beforeEach(() => open({}, trackedPuzzle({ layers: [["l.dd", "ll.s", "...."]] })));

      it("should say so", () => {
        expect(dialog().getByText("Every piece is on the board.")).toBeTruthy();
      });
    });

    describe("and it is solved", () => {
      beforeEach(() => open({}, trackedPuzzle({ solved: true, solvedAt: "2026-05-06T07:08:09.000Z" })));

      it("should offer to mark it unsolved", () => {
        expect(dialog().getByRole("button", { name: "Mark unsolved", hidden: true })).toBeTruthy();
      });
    });

    describe("and saving failed", () => {
      beforeEach(() => open({ saveError: "no such puzzle" }));

      it("should explain the failure", () => {
        expect(dialog().getByRole("status", { hidden: true }).textContent).toBe("Could not save: no such puzzle");
      });
    });

    describe("and it is a photo puzzle", () => {
      const image = { thumb: "/t.jpg", full: "/f.jpg", page: "/p.jpg" };

      beforeEach(() => open({}, trackedPuzzle({ section: "photo-flat", name: "007", layers: [], image })));

      it("should show the photo", () => {
        expect(dialog().getByRole("img", { name: "Photo of puzzle 007", hidden: true }).getAttribute("src")).toBe("/f.jpg");
      });

      it("should not show a piece tray", () => {
        expect(dialog().queryByRole("region", { name: "Pieces to place", hidden: true })).toBeNull();
      });

      it("should switch to the whole page on request", async () => {
        await userEvent.click(dialog().getByRole("button", { name: "Whole page", hidden: true }));
        expect(dialog().getByRole("img", { name: "Photo of puzzle 007", hidden: true }).getAttribute("src")).toBe("/p.jpg");
      });
    });
  });
});
