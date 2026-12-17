import type { PuzzleTracker } from "../commands/use-puzzle-tracker";
import type { KindFilter, StatusFilter, ToPlaceMode } from "../model/tracker";
import { SectionView } from "./section-view";
import { Viewer } from "./viewer";

interface TrackerViewProps {
  tracker: PuzzleTracker;
}

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unsolved", label: "Unsolved" },
  { value: "solved", label: "Solved" },
];

const TO_PLACE_MODES: { value: ToPlaceMode; label: string }[] = [
  { value: "exactly", label: "exactly" },
  { value: "atMost", label: "up to" },
  { value: "atLeast", label: "at least" },
];

const KIND_OPTIONS: { value: KindFilter; label: string }[] = [
  { value: "all", label: "Both" },
  { value: "flat", label: "Flat" },
  { value: "stacked", label: "Stacked" },
];

interface SegmentedProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange(value: T): void;
}

function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function TrackerView({ tracker }: TrackerViewProps) {
  const { tally, filters, selected, selectedSection } = tracker;
  const toPlaceChoices =
    filters.toPlace === null || tracker.toPlaceOptions.includes(filters.toPlace)
      ? tracker.toPlaceOptions
      : [...tracker.toPlaceOptions, filters.toPlace].sort((a, b) => a - b);
  const percent = tally.total ? Math.round((tally.solved / tally.total) * 100) : 0;
  return (
    <>
      <header className="top">
        <div className="top-row">
          <h1>Puzzle tracker</h1>
          <p className="tally">
            <strong>{tally.solved}</strong> of {tally.total} solved
          </p>
        </div>
        <div className="meter" role="progressbar" aria-label="Solved" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="meter-fill" style={{ width: `${percent}%` }} />
        </div>
        <div className="controls">
          <Segmented label="Show by status" options={STATUS_OPTIONS} value={filters.status} onChange={tracker.setStatusFilter} />
          <Segmented label="Show by kind" options={KIND_OPTIONS} value={filters.kind} onChange={tracker.setKindFilter} />
          <div className="picker" role="group" aria-label="Pieces to place">
            <span>Pieces to place</span>
            <select aria-label="Match pieces to place" value={filters.toPlaceMode} onChange={(event) => tracker.setToPlaceMode(event.target.value as ToPlaceMode)}>
              {TO_PLACE_MODES.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Number of pieces to place"
              value={filters.toPlace ?? ""}
              onChange={(event) => tracker.setToPlaceFilter(event.target.value === "" ? null : Number(event.target.value))}
            >
              <option value="">Any</option>
              {toPlaceChoices.map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="ghost" onClick={() => void tracker.reload()}>
            Reload files
          </button>
          <button type="button" className="primary next" disabled={!tracker.hasUnsolved} onClick={tracker.goToNextUnsolved}>
            Next unsolved
          </button>
        </div>
      </header>

      <main>
        {tracker.status === "loading" && <p className="empty">Loading puzzles…</p>}
        {tracker.loadError && (
          <p className="error" role="alert">
            Could not load the puzzles: {tracker.loadError}
          </p>
        )}
        {tracker.sections.map((section) => (
          <SectionView key={section.id} section={section} filtered={filters.status !== "all" || filters.toPlace !== null} onOpen={tracker.open} />
        ))}
      </main>

      {selected && selectedSection && <Viewer key={`${selected.section}/${selected.name}/${selected.digest}`} puzzle={selected} section={selectedSection} tracker={tracker} />}
    </>
  );
}
