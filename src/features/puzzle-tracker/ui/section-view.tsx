import { isPhotoSection, kindOf } from "../commands/tracker-view";
import type { PuzzleRef, PuzzleSection } from "../model/tracker";
import { refOf } from "../model/tracker";
import { SECTION_TITLES } from "./labels";
import { PuzzleCard } from "./puzzle-card";

const MAX_PROBLEMS_SHOWN = 8;

interface SectionViewProps {
  section: PuzzleSection;
  filtered: boolean;
  onOpen(ref: PuzzleRef): void;
}

export function SectionView({ section, filtered, onOpen }: SectionViewProps) {
  const title = SECTION_TITLES[section.id];
  const solved = section.puzzles.filter((puzzle) => puzzle.solved).length;

  return (
    <section className="section" data-kind={kindOf(section.id)} data-source={isPhotoSection(section.id) ? "photo" : "files"} aria-label={title}>
      <div className="section-head">
        <h2>{title}</h2>
        <span>
          {filtered ? `${section.puzzles.length} shown` : `${solved} of ${section.puzzles.length} solved`}
        </span>
      </div>
      {section.directory && <p className="section-dir">{section.directory}</p>}
      {section.problems.length > 0 && (
        <ul className="problems" aria-label={`Problems in ${title}`}>
          {section.problems.slice(0, MAX_PROBLEMS_SHOWN).map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
          {section.problems.length > MAX_PROBLEMS_SHOWN && <li>…and {section.problems.length - MAX_PROBLEMS_SHOWN} more</li>}
        </ul>
      )}
      {section.puzzles.length === 0 && (
        <p className="empty">
          {filtered
            ? "Nothing here matches the filter."
            : "No puzzles yet. Add a pieces.toml and one or more .txt grids to this directory, then reload."}
        </p>
      )}
      <div className="grid">
        {section.puzzles.map((puzzle) => (
          <PuzzleCard key={puzzle.name} puzzle={puzzle} section={section} onOpen={() => onOpen(refOf(puzzle))} />
        ))}
      </div>
    </section>
  );
}
