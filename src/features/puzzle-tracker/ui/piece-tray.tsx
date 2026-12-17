import type { BoardStyle, PieceDefinition } from "../model/tracker";
import { Board } from "./board";
import { inkFor } from "./board-geometry";

interface PieceTrayProps {
  pieces: PieceDefinition[];
  placedKeys: ReadonlySet<string>;
  fixedKeys: ReadonlySet<string>;
  style: BoardStyle;
}

const TRAY_SCALE = 0.5;

function drawable(piece: PieceDefinition): string[] | null {
  if (!piece.shape || piece.shape.some((row) => /[^#.]/.test(row))) return null;
  return piece.shape.map((row) => row.replaceAll("#", piece.key));
}

export function PieceTray({ pieces, placedKeys, fixedKeys, style }: PieceTrayProps) {
  const toPlace = pieces.filter((piece) => !fixedKeys.has(piece.key));
  const fixed = pieces.filter((piece) => fixedKeys.has(piece.key));
  const availableCount = toPlace.filter((piece) => !placedKeys.has(piece.key)).length;

  const list = (items: PieceDefinition[], fixedPieces = false) => (
    <ul>
      {items.map((piece) => {
        const rows = drawable(piece);
        const name = piece.label || piece.key;
        const placed = !fixedPieces && placedKeys.has(piece.key);
        return (
          <li
            key={piece.key}
            className={placed ? "is-placed" : undefined}
            aria-label={`Piece ${name}${fixedPieces ? ", fixed on the board" : placed ? ", already on the board" : ""}`}
            data-placed={placed}
            data-fixed={fixedPieces}
          >
            {rows ? (
              <Board className="tray-shape" layers={[rows]} style={style} pieces={[piece]} title={`Shape of piece ${name}`} bare scale={TRAY_SCALE} />
            ) : (
              <span className={style.cell === "round" ? "chip is-round" : "chip"} style={{ background: piece.color, color: inkFor(piece.color) }}>
                {piece.label}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <section className="tray" aria-label="Puzzle pieces">
      <section className="tray-group" aria-label="Pieces to place">
        <h3>
          Pieces to place <span>{availableCount}</span>
        </h3>
        {toPlace.length > 0 && list(toPlace)}
        {availableCount === 0 && <p className="tray-done">Every piece is on the board.</p>}
      </section>
      {fixed.length > 0 && (
        <section className="tray-group tray-fixed" aria-label="Fixed pieces">
          <h3>
            Fixed pieces <span>{fixed.length}</span>
          </h3>
          {list(fixed, true)}
        </section>
      )}
    </section>
  );
}
