import { vi } from "vitest";
import type { PuzzleTracker } from "@/features/puzzle-tracker/commands/use-puzzle-tracker";
import { puzzleSection } from "./fixtures";

export function fakeTracker(overrides: Partial<PuzzleTracker> = {}): PuzzleTracker {
  const sections = overrides.sections ?? [puzzleSection()];
  const selected = overrides.selected ?? null;
  return {
    status: "ready",
    loadError: null,
    saveError: null,
    sections,
    tally: { solved: 0, total: 1 },
    filters: { status: "all", kind: "all", toPlace: null, toPlaceMode: "exactly" },
    toPlaceOptions: [0, 1, 2],
    selected,
    selectedSection: selected ? sections.find((section) => section.id === selected.section) ?? null : null,
    hasPrevious: false,
    hasNext: false,
    hasUnsolved: true,
    hasPreviousUnsolved: false,
    hasNextUnsolved: false,
    reload: vi.fn(async () => undefined),
    setStatusFilter: vi.fn(),
    setKindFilter: vi.fn(),
    setToPlaceFilter: vi.fn(),
    setToPlaceMode: vi.fn(),
    open: vi.fn(),
    close: vi.fn(),
    step: vi.fn(),
    goToNextUnsolved: vi.fn(),
    goToPreviousUnsolved: vi.fn(),
    setSolved: vi.fn(async () => undefined),
    saveNote: vi.fn(async () => undefined),
    ...overrides,
  };
}
