"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { IPuzzleApiClient } from "../client/puzzle-api-client";
import type {
  Filters,
  KindFilter,
  PuzzleRef,
  PuzzleSection,
  StatusFilter,
  Tally,
  ToPlaceMode,
  TrackedPuzzle,
  TrackerSnapshot,
} from "../model/tracker";
import { refOf } from "../model/tracker";
import { allPuzzles, findPuzzle, neighbour, nextUnsolved, previousUnsolved, replacePuzzle, tally, toPlaceOptions, visibleSections } from "./tracker-view";

export interface PuzzleTracker {
  status: "loading" | "ready" | "failed";
  loadError: string | null;
  saveError: string | null;
  sections: PuzzleSection[];
  tally: Tally;
  filters: Filters;
  toPlaceOptions: number[];
  selected: TrackedPuzzle | null;
  selectedSection: PuzzleSection | null;
  hasPrevious: boolean;
  hasNext: boolean;
  hasUnsolved: boolean;
  hasPreviousUnsolved: boolean;
  hasNextUnsolved: boolean;
  reload(): Promise<void>;
  setStatusFilter(status: StatusFilter): void;
  setKindFilter(kind: KindFilter): void;
  setToPlaceFilter(toPlace: number | null): void;
  setToPlaceMode(mode: ToPlaceMode): void;
  open(ref: PuzzleRef): void;
  close(): void;
  step(delta: number): void;
  goToNextUnsolved(): void;
  goToPreviousUnsolved(): void;
  setSolved(ref: PuzzleRef, solved: boolean): Promise<void>;
  saveNote(ref: PuzzleRef, note: string): Promise<void>;
}

type LoadOutcome = { load: number; loaded: TrackerSnapshot } | { load: number; error: unknown };

const EMPTY: TrackerSnapshot = { sections: [] };

function explain(error: unknown): string {
  return error instanceof Error ? error.message : "something went wrong";
}

export function usePuzzleTracker(client: IPuzzleApiClient): PuzzleTracker {
  const [snapshot, setSnapshot] = useState<TrackerSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ status: "all", kind: "all", toPlace: null, toPlaceMode: "exactly" });
  const [selectedRef, setSelectedRef] = useState<PuzzleRef | null>(null);
  const latestLoad = useRef(0);

  const request = useCallback(() => {
    const load = ++latestLoad.current;
    return client.fetchSnapshot().then(
      (loaded): LoadOutcome => ({ load, loaded }),
      (error: unknown): LoadOutcome => ({ load, error }),
    );
  }, [client]);

  const settle = useCallback((outcome: LoadOutcome) => {
    if (outcome.load !== latestLoad.current) return;
    if ("loaded" in outcome) setSnapshot(outcome.loaded);
    setLoadError("loaded" in outcome ? null : explain(outcome.error));
  }, []);

  const reload = useCallback(() => request().then(settle), [request, settle]);

  useEffect(() => {
    void request().then(settle);
  }, [request, settle]);

  const current = snapshot ?? EMPTY;
  const puzzles = useMemo(() => allPuzzles(current), [current]);
  const selected = useMemo(() => findPuzzle(current, selectedRef), [current, selectedRef]);

  const save = useCallback(
    async (ref: PuzzleRef, update: { solved?: boolean; note?: string }) => {
      try {
        const updated = await client.updatePuzzle(ref, update);
        setSnapshot((previous) => (previous ? replacePuzzle(previous, updated) : previous));
        setSaveError(null);
      } catch (error) {
        setSaveError(explain(error));
      }
    },
    [client],
  );

  const open = useCallback((ref: PuzzleRef) => {
    setSaveError(null);
    setSelectedRef(ref);
  }, []);

  return {
    status: snapshot ? "ready" : loadError ? "failed" : "loading",
    loadError,
    saveError,
    sections: useMemo(() => visibleSections(current, filters), [current, filters]),
    tally: useMemo(() => tally(puzzles), [puzzles]),
    filters,
    toPlaceOptions: useMemo(() => toPlaceOptions(current), [current]),
    selected,
    selectedSection: selected ? current.sections.find((section) => section.id === selected.section) ?? null : null,
    hasPrevious: selected !== null && neighbour(current, refOf(selected), -1) !== null,
    hasNext: selected !== null && neighbour(current, refOf(selected), 1) !== null,
    hasUnsolved: nextUnsolved(current, selected ? refOf(selected) : null, filters) !== null,
    hasPreviousUnsolved: previousUnsolved(current, selected ? refOf(selected) : null, filters) !== null,
    hasNextUnsolved: nextUnsolved(current, selected ? refOf(selected) : null, filters) !== null,
    reload,
    setStatusFilter: (status) => setFilters((previous) => ({ ...previous, status })),
    setKindFilter: (kind) => setFilters((previous) => ({ ...previous, kind })),
    setToPlaceFilter: (toPlace) => setFilters((previous) => ({ ...previous, toPlace })),
    setToPlaceMode: (toPlaceMode) => setFilters((previous) => ({ ...previous, toPlaceMode })),
    open,
    close: () => setSelectedRef(null),
    step: (delta) => {
      const target = selected && neighbour(current, refOf(selected), delta);
      if (target) open(refOf(target));
    },
    goToNextUnsolved: () => {
      const target = nextUnsolved(current, selected ? refOf(selected) : null, filters);
      if (target) open(refOf(target));
    },
    goToPreviousUnsolved: () => {
      const target = previousUnsolved(current, selected ? refOf(selected) : null, filters);
      if (target) open(refOf(target));
    },
    setSolved: (ref, solved) => save(ref, { solved }),
    saveNote: (ref, note) => save(ref, { note }),
  };
}
