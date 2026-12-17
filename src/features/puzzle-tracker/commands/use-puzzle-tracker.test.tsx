import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { puzzleSection, trackedPuzzle } from "@testing/helpers/fixtures";
import type { IPuzzleApiClient } from "../client/puzzle-api-client";
import type { TrackerSnapshot } from "../model/tracker";
import { usePuzzleTracker } from "./use-puzzle-tracker";

const snapshot = (): TrackerSnapshot => ({
  sections: [
    puzzleSection({ puzzles: [trackedPuzzle({ name: "a", solved: true }), trackedPuzzle({ name: "b" })] }),
    puzzleSection({ id: "stacked", puzzles: [trackedPuzzle({ section: "stacked", name: "c" })] }),
  ],
});

describe("when the tracker page is in use", () => {
  let client: { fetchSnapshot: ReturnType<typeof vi.fn<IPuzzleApiClient["fetchSnapshot"]>>; updatePuzzle: ReturnType<typeof vi.fn<IPuzzleApiClient["updatePuzzle"]>> };
  let hook: ReturnType<typeof renderHook<ReturnType<typeof usePuzzleTracker>, unknown>>;

  const ready = async () => {
    hook = renderHook(() => usePuzzleTracker(client));
    await waitFor(() => expect(hook.result.current.status).not.toBe("loading"));
  };

  beforeEach(async () => {
    client = {
      fetchSnapshot: vi.fn<IPuzzleApiClient["fetchSnapshot"]>().mockImplementation(async () => snapshot()),
      updatePuzzle: vi.fn<IPuzzleApiClient["updatePuzzle"]>(),
    };
    await ready();
  });

  it("should load the sections", () => {
    expect(hook.result.current.sections.map((section) => section.id)).toEqual(["flat", "stacked"]);
  });

  it("should count what is solved", () => {
    expect(hook.result.current.tally).toEqual({ solved: 1, total: 3 });
  });

  it("should start with no puzzle open", () => {
    expect(hook.result.current.selected).toBeNull();
  });

  describe("and loading fails", () => {
    beforeEach(async () => {
      client.fetchSnapshot.mockReset().mockRejectedValue(new Error("could not reach the tracker"));
      await ready();
    });

    it("should report the failure", () => {
      expect(hook.result.current.loadError).toBe("could not reach the tracker");
    });

    it("should say that it failed", () => {
      expect(hook.result.current.status).toBe("failed");
    });
  });

  describe("and a reload fails after puzzles were loaded", () => {
    beforeEach(async () => {
      client.fetchSnapshot.mockRejectedValueOnce(new Error("offline"));
      await act(() => hook.result.current.reload());
    });

    it("should keep showing the puzzles it already has", () => {
      expect(hook.result.current.tally.total).toBe(3);
    });

    it("should report the failure", () => {
      expect(hook.result.current.loadError).toBe("offline");
    });
  });

  describe("and the status filter is set to unsolved", () => {
    beforeEach(() => {
      act(() => hook.result.current.setStatusFilter("unsolved"));
    });

    it("should hide solved puzzles", () => {
      expect(hook.result.current.sections[0].puzzles.map((puzzle) => puzzle.name)).toEqual(["b"]);
    });

    it("should still count every puzzle in the tally", () => {
      expect(hook.result.current.tally.total).toBe(3);
    });
  });

  describe("and the pieces-to-place filter is set", () => {
    beforeEach(() => {
      act(() => hook.result.current.setToPlaceFilter(1));
    });

    it("should offer the counts that occur", () => {
      expect(hook.result.current.toPlaceOptions).toEqual([1]);
    });

    it("should keep the puzzles with that many pieces left", () => {
      expect(hook.result.current.sections[0].puzzles).toHaveLength(2);
    });

    it("should apply a change of matching mode", () => {
      act(() => hook.result.current.setToPlaceFilter(0));
      act(() => hook.result.current.setToPlaceMode("atLeast"));
      expect(hook.result.current.sections[0].puzzles).toHaveLength(2);
    });

    it("should show everything again when cleared", () => {
      act(() => hook.result.current.setToPlaceFilter(2));
      act(() => hook.result.current.setToPlaceFilter(null));
      expect(hook.result.current.sections[0].puzzles).toHaveLength(2);
    });

    it("should report no unsolved destination when the filter has no matches", () => {
      act(() => hook.result.current.setToPlaceFilter(100));
      expect(hook.result.current.hasUnsolved).toBe(false);
    });
  });

  describe("and a puzzle is opened", () => {
    beforeEach(() => {
      act(() => hook.result.current.open({ section: "flat", name: "b" }));
    });

    it("should select it", () => {
      expect(hook.result.current.selected?.name).toBe("b");
    });

    it("should know there is a puzzle before it", () => {
      expect(hook.result.current.hasPrevious).toBe(true);
    });

    it("should move to the next puzzle when stepping forward", () => {
      act(() => hook.result.current.step(1));
      expect(hook.result.current.selected?.name).toBe("c");
    });

    it("should close it again", () => {
      act(() => hook.result.current.close());
      expect(hook.result.current.selected).toBeNull();
    });

    it("should jump past it to the next unsolved puzzle", () => {
      act(() => hook.result.current.goToNextUnsolved());
      expect(hook.result.current.selected?.name).toBe("c");
    });

    it("should jump to the previous unsolved puzzle and wrap around", () => {
      act(() => hook.result.current.goToPreviousUnsolved());
      expect(hook.result.current.selected?.name).toBe("c");
    });

    it("should keep the selected puzzle's section available across a filter boundary", () => {
      act(() => hook.result.current.setKindFilter("flat"));
      act(() => hook.result.current.step(1));

      expect(hook.result.current.selected?.name).toBe("c");
      expect(hook.result.current.sections.map((section) => section.id)).toEqual(["flat"]);
      expect(hook.result.current.selectedSection?.id).toBe("stacked");
    });

    it("should disable both unsolved directions when no other filtered match exists", () => {
      act(() => hook.result.current.setKindFilter("flat"));

      expect(hook.result.current.hasPreviousUnsolved).toBe(false);
      expect(hook.result.current.hasNextUnsolved).toBe(false);
      expect(hook.result.current.hasUnsolved).toBe(false);
    });
  });

  describe("and a puzzle is marked solved", () => {
    beforeEach(async () => {
      client.updatePuzzle.mockResolvedValue(trackedPuzzle({ name: "b", solved: true, solvedAt: "2026-05-06T07:08:09.000Z" }));
      await act(() => hook.result.current.setSolved({ section: "flat", name: "b" }, true));
    });

    it("should send the change", () => {
      expect(client.updatePuzzle).toHaveBeenCalledWith({ section: "flat", name: "b" }, { solved: true });
    });

    it("should show it as solved", () => {
      expect(hook.result.current.tally.solved).toBe(2);
    });
  });

  describe("and a note is saved", () => {
    beforeEach(async () => {
      client.updatePuzzle.mockResolvedValue(trackedPuzzle({ name: "b", note: "hard" }));
      await act(() => hook.result.current.saveNote({ section: "flat", name: "b" }, "hard"));
    });

    it("should send the note", () => {
      expect(client.updatePuzzle).toHaveBeenCalledWith({ section: "flat", name: "b" }, { note: "hard" });
    });
  });

  describe("and saving fails", () => {
    beforeEach(async () => {
      client.updatePuzzle.mockRejectedValue(new Error("no such puzzle"));
      await act(() => hook.result.current.setSolved({ section: "flat", name: "b" }, true));
    });

    it("should report why", () => {
      expect(hook.result.current.saveError).toBe("no such puzzle");
    });

    it("should leave the puzzle as it was", () => {
      expect(hook.result.current.tally.solved).toBe(1);
    });

    it("should clear the message when another puzzle is opened", () => {
      act(() => hook.result.current.open({ section: "flat", name: "a" }));
      expect(hook.result.current.saveError).toBeNull();
    });
  });
});
