"use client";

import { useEffect, useRef, useState } from "react";
import { formsPiece, shapeProblem } from "@/domain/pieces";
import type { Cell } from "@/domain/pieces";
import { kindOf } from "../commands/tracker-view";
import type { PuzzleTracker } from "../commands/use-puzzle-tracker";
import type { PuzzleSection, TrackedPuzzle } from "../model/tracker";
import { refOf } from "../model/tracker";
import { Board, type BoardPlacement, type BoardPosition } from "./board";
import { formatSolvedAt, SECTION_TITLES } from "./labels";
import { PieceTray } from "./piece-tray";
import { Tower } from "./tower";

interface ViewerProps {
  puzzle: TrackedPuzzle;
  section: PuzzleSection;
  tracker: PuzzleTracker;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;
}

export function Viewer({ puzzle, section, tracker }: ViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const completionDialog = useRef<HTMLDialogElement>(null);
  const identity = `${puzzle.section}/${puzzle.name}`;
  const placementIdentity = `${identity}/${puzzle.digest}`;
  const [draft, setDraft] = useState({ identity, note: puzzle.note });
  const [play, setPlay] = useState<{ identity: string; placements: BoardPlacement[]; message: string }>({ identity: placementIdentity, placements: [], message: "" });
  const [completionOpen, setCompletionOpen] = useState(false);
  const [wholePage, setWholePage] = useState(false);
  const placementId = useRef(0);
  const completionSaved = useRef<string | null>(null);
  const note = draft.identity === identity ? draft.note : puzzle.note;
  const placements = play.identity === placementIdentity ? play.placements : [];
  const interactionMessage = play.identity === placementIdentity ? play.message : "";
  const fixedKeys = new Set(puzzle.layers.flat().join(""));
  const placedKeys = new Set([...fixedKeys, ...placements.map((placement) => placement.key)]);
  const instructions =
    puzzle.section === "stacked"
      ? "Drag the 3D tower to rotate · Arrow keys to look around · ← → to move · S to toggle solved · N for next unsolved"
      : puzzle.section === "flat"
        ? "Drag across empty cells to draw a piece · Click a temporary piece to remove it · ← → to move · S to toggle solved · N for next unsolved"
        : "← → to move · S to toggle solved · N for next unsolved";

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    const element = completionDialog.current;
    if (completionOpen && element && !element.open) element.showModal();
  }, [completionOpen]);

  const saveNote = () => {
    if (note !== puzzle.note) void tracker.saveNote(refOf(puzzle), note);
  };

  const dismissCompletion = () => {
    if (completionDialog.current?.open) completionDialog.current.close();
    setCompletionOpen(false);
  };

  const continueAfterSolve = () => {
    dismissCompletion();
    if (tracker.hasNext) tracker.step(1);
  };

  const placeDrawnShape = (positions: BoardPosition[]) => {
    if (!positions.length) return;
    const cells = positions.map(({ col, row }) => [col, row] as Cell);
    const matches = section.pieces.filter((piece) => piece.shape && !shapeProblem(piece.shape) && formsPiece(cells, piece.shape));
    const available = matches.find((piece) => !placedKeys.has(piece.key));
    if (!available) {
      const alreadyPlaced = matches.find((piece) => placedKeys.has(piece.key));
      const message = alreadyPlaced
        ? `${alreadyPlaced.label || alreadyPlaced.key} is already on the board.`
        : "That shape does not match a defined piece.";
      setPlay((current) => ({ identity: placementIdentity, placements: current.identity === placementIdentity ? current.placements : [], message }));
      return;
    }
    const next: BoardPlacement = { id: `${placementIdentity}-${placementId.current++}`, key: available.key, cells: positions };
    setPlay((current) => ({
      identity: placementIdentity,
      placements: [...(current.identity === placementIdentity ? current.placements : []), next],
      message: `Placed ${available.label || available.key} temporarily. Click it to remove it.`,
    }));
    const complete = puzzle.section === "flat" && section.pieces.every(({ key }) => placedKeys.has(key) || key === available.key);
    if (complete) {
      setCompletionOpen(true);
      if (!puzzle.solved && completionSaved.current !== placementIdentity) {
        completionSaved.current = placementIdentity;
        void tracker.setSolved(refOf(puzzle), true);
      }
    }
  };

  const removePlacement = (id: string) => {
    const removed = placements.find((placement) => placement.id === id);
    if (!removed) return;
    const piece = section.pieces.find(({ key }) => key === removed.key);
    setPlay((current) => ({
      identity: placementIdentity,
      placements: current.identity === placementIdentity ? current.placements.filter((placement) => placement.id !== id) : [],
      message: `Removed ${piece?.label || removed.key}.`,
    }));
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => tracker.step(-1),
      ArrowRight: () => tracker.step(1),
      s: () => void tracker.setSolved(refOf(puzzle), !puzzle.solved),
      n: () => tracker.goToNextUnsolved(),
    };
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  return (
    <dialog ref={dialog} className="viewer" aria-label={`Puzzle ${puzzle.name}`} onClose={tracker.close} onKeyDown={onKeyDown}>
      <div className="viewer-head">
        <div>
          <h2>{puzzle.name}</h2>
          <p className="viewer-sub">
            {SECTION_TITLES[puzzle.section]} · {formatSolvedAt(puzzle.solvedAt)}
          </p>
        </div>
        <button type="button" className="ghost" onClick={tracker.close}>
          Close
        </button>
      </div>

      <div className={puzzle.image ? "play" : "play has-tray"}>
        {!puzzle.image && <PieceTray pieces={section.pieces} placedKeys={placedKeys} fixedKeys={fixedKeys} style={section.style} />}
        <div className="stage" data-kind={kindOf(puzzle.section)}>
          {puzzle.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={wholePage ? puzzle.image.page : puzzle.image.full} alt={`Photo of puzzle ${puzzle.name}`} />
          ) : puzzle.section === "stacked" ? (
            <div className="stacked-views">
              <section className="stack-view" aria-label="2D layers">
                <h3>2D layers</h3>
                <Board className="stacked-board" layers={puzzle.layers} style={section.style} pieces={section.pieces} title={`Layers of ${puzzle.name}`} />
              </section>
              <section className="stack-view" aria-label="3D tower">
                <h3>3D tower</h3>
                <Tower layers={puzzle.layers} style={section.style} pieces={section.pieces} />
              </section>
            </div>
          ) : (
            <Board
              layers={puzzle.layers}
              style={section.style}
              pieces={section.pieces}
              title={`Starting position of ${puzzle.name}`}
              placements={placements}
              onDraw={puzzle.section === "flat" ? placeDrawnShape : undefined}
              onRemovePlacement={puzzle.section === "flat" ? removePlacement : undefined}
            />
          )}
        </div>
      </div>

      <div className="viewer-actions">
        <div className="viewer-nav-group" role="group" aria-label="Puzzle navigation">
          <button type="button" className="ghost" disabled={!tracker.hasPrevious} onClick={() => tracker.step(-1)}>
            ← Previous
          </button>
          <button type="button" className="ghost" disabled={!tracker.hasNext} onClick={() => tracker.step(1)}>
            Next →
          </button>
        </div>
        <div className="viewer-nav-group" role="group" aria-label="Unsolved puzzle navigation">
          <button type="button" className="ghost" disabled={!tracker.hasPreviousUnsolved} onClick={tracker.goToPreviousUnsolved}>
            ← Previous unsolved
          </button>
          <button type="button" className="ghost" disabled={!tracker.hasNextUnsolved} onClick={tracker.goToNextUnsolved}>
            Next unsolved →
          </button>
        </div>
        <button type="button" className={puzzle.solved ? "primary is-solved" : "primary"} onClick={() => void tracker.setSolved(refOf(puzzle), !puzzle.solved)}>
          {puzzle.solved ? "Mark unsolved" : "Mark solved"}
        </button>
        {puzzle.image && (
          <button type="button" className="ghost" aria-pressed={wholePage} onClick={() => setWholePage((shown) => !shown)}>
            Whole page
          </button>
        )}
      </div>

      <label className="note">
        <span>Note</span>
        <textarea rows={2} maxLength={2000} value={note} onChange={(event) => setDraft({ identity, note: event.target.value })} onBlur={saveNote} />
      </label>

      <p className="viewer-status" role="status">
        {tracker.saveError && <span className="error-text">Could not save: {tracker.saveError}</span>}
        {interactionMessage ? (
          <span className={interactionMessage.startsWith("That shape") || interactionMessage.includes("already on the board") ? "placement-error" : ""}>{interactionMessage}</span>
        ) : (
          !tracker.saveError && instructions
        )}
      </p>

      <dialog
        ref={completionDialog}
        className="solved-dialog"
        aria-labelledby="solved-title"
        onCancel={(event) => event.stopPropagation()}
        onClose={(event) => {
          event.stopPropagation();
          setCompletionOpen(false);
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <h2 id="solved-title">Solved!</h2>
        <p>All the pieces are in place.</p>
        {tracker.saveError && (
          <>
            <p className="error-text" role="alert">Could not save: {tracker.saveError}</p>
            <button type="button" className="ghost" onClick={() => void tracker.setSolved(refOf(puzzle), true)}>
              Retry saving
            </button>
          </>
        )}
        <button type="button" className="primary" onClick={continueAfterSolve}>
          Continue
        </button>
      </dialog>
    </dialog>
  );
}
