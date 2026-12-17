import type { PuzzleSection, TrackedPuzzle } from "../model/tracker";
import { Board } from "./board";

interface PuzzleCardProps {
  puzzle: TrackedPuzzle;
  section: PuzzleSection;
  onOpen(): void;
}

export function PuzzleCard({ puzzle, section, onOpen }: PuzzleCardProps) {
  return (
    <button type="button" className={puzzle.solved ? "card is-solved" : "card"} onClick={onOpen} aria-label={`${puzzle.name}, ${puzzle.solved ? "solved" : "unsolved"}`}>
      {puzzle.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="card-art" src={puzzle.image.thumb} alt="" loading="lazy" />
      ) : (
        <Board className="card-art" layers={puzzle.layers} style={section.style} pieces={section.pieces} title={puzzle.name} />
      )}
      <span className="card-foot">
        <span className="card-label">{puzzle.name}</span>
        <span className="card-state">{puzzle.solved ? "✓ Solved" : puzzle.note ? "Note" : ""}</span>
      </span>
    </button>
  );
}
