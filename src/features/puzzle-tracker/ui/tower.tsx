import { useRef, useState } from "react";
import type { BoardStyle, PieceStyle } from "../model/tracker";
import { EMPTY, inkFor } from "./board-geometry";

export interface TowerCell {
  layer: number;
  col: number;
  row: number;
  key: string | null;
  x: number;
  y: number;
  depth: number;
}

const INITIAL_YAW = Math.PI / 4;
const INITIAL_ELEVATION = Math.PI / 6;
const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 340;

export function projectTower(layers: string[][], yaw: number, elevation: number): TowerCell[] {
  const cells: TowerCell[] = [];
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const cosElevation = Math.cos(elevation);
  const sinElevation = Math.sin(elevation);

  layers.forEach((layer, layerIndex) => {
    const width = Math.max(0, ...layer.map((line) => [...line].length));
    const height = layer.length;
    const z = (layers.length - layerIndex - 1) * 0.82;
    layer.forEach((line, row) => {
      [...line].forEach((character, col) => {
        const worldX = col - (width - 1) / 2;
        const worldY = row - (height - 1) / 2;
        const horizontal = worldX * cosYaw - worldY * sinYaw;
        const depth = worldX * sinYaw + worldY * cosYaw;
        cells.push({
          layer: layerIndex,
          col,
          row,
          key: character === EMPTY ? null : character,
          x: horizontal,
          y: depth * sinElevation - z * cosElevation,
          depth: depth * cosElevation + z * sinElevation,
        });
      });
    });
  });

  return cells.sort((first, second) => first.depth - second.depth || first.layer - second.layer || first.row - second.row || first.col - second.col);
}

interface TowerProps {
  layers: string[][];
  style: BoardStyle;
  pieces: PieceStyle[];
}

function colorFor(color: string | undefined): string {
  return color ?? "#888888";
}

export function Tower({ layers, style, pieces }: TowerProps) {
  const [view, setView] = useState({ yaw: INITIAL_YAW, elevation: INITIAL_ELEVATION });
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const pieceColors = new Map(pieces.map(({ key, color }) => [key, color]));
  const cells = projectTower(layers, view.yaw, view.elevation);
  const xs = cells.map(({ x }) => x);
  const ys = cells.map(({ y }) => y);
  const spanX = Math.max(1, ...xs) - Math.min(-1, ...xs) + 1.2;
  const spanY = Math.max(1, ...ys) - Math.min(-1, ...ys) + 1.2;
  const scale = Math.min((VIEW_WIDTH - 24) / spanX, (VIEW_HEIGHT - 24) / spanY);
  const centerX = VIEW_WIDTH / 2 - ((Math.max(...xs, 1) + Math.min(...xs, -1)) / 2) * scale;
  const centerY = VIEW_HEIGHT / 2 - ((Math.max(...ys, 1) + Math.min(...ys, -1)) / 2) * scale;
  const radius = scale * 0.46;

  const rotate = (yaw: number, elevation = view.elevation) =>
    setView({ yaw, elevation: Math.max(0.12, Math.min(1.25, elevation)) });

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.focus();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is unavailable in some test and browser environments.
    }
    event.preventDefault();
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = pointer.current;
    if (!current || current.id !== event.pointerId) return;
    const deltaX = event.clientX - current.x;
    const deltaY = event.clientY - current.y;
    current.x = event.clientX;
    current.y = event.clientY;
    rotate(view.yaw + deltaX * 0.012, view.elevation + deltaY * 0.008);
  };

  const endPointer = (event: React.PointerEvent<SVGSVGElement>) => {
    if (pointer.current?.id === event.pointerId) pointer.current = null;
  };

  const onKeyDown = (event: React.KeyboardEvent<SVGSVGElement>) => {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => rotate(view.yaw - Math.PI / 12),
      ArrowRight: () => rotate(view.yaw + Math.PI / 12),
      ArrowUp: () => rotate(view.yaw, view.elevation - Math.PI / 24),
      ArrowDown: () => rotate(view.yaw, view.elevation + Math.PI / 24),
      Home: () => setView({ yaw: INITIAL_YAW, elevation: INITIAL_ELEVATION }),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action();
  };

  return (
    <div className="tower-viewer" data-yaw={view.yaw} data-elevation={view.elevation}>
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="img"
        aria-label="Rotatable 3D tower"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onLostPointerCapture={endPointer}
        onKeyDown={onKeyDown}
      >
        <defs>
          {pieces.map((piece, index) => (
            <radialGradient key={piece.key} id={`tower-bead-${index}`} cx="30%" cy="24%" r="78%">
              <stop offset="0%" stopColor="white" stopOpacity="0.92" />
              <stop offset="32%" stopColor={piece.color} />
              <stop offset="100%" stopColor="black" stopOpacity="0.5" />
            </radialGradient>
          ))}
        </defs>
        {cells.map((cell) => {
          const cx = centerX + cell.x * scale;
          const cy = centerY + cell.y * scale;
          if (cell.key === null) {
            return (
              <circle
                key={`${cell.layer}-${cell.col}-${cell.row}`}
                data-cell={`${cell.layer}-${cell.col}-${cell.row}`}
                data-layer={cell.layer}
                data-piece="empty"
                cx={cx}
                cy={cy}
                r={radius * 0.68}
                fill={style.background}
                fillOpacity="0.55"
                stroke={style.hole}
                strokeOpacity="0.38"
                strokeWidth={Math.max(1, scale * 0.025)}
              />
            );
          }
          const color = colorFor(pieceColors.get(cell.key));
          const gradientIndex = pieces.findIndex((piece) => piece.key === cell.key);
          return (
            <g key={`${cell.layer}-${cell.col}-${cell.row}`} data-cell={`${cell.layer}-${cell.col}-${cell.row}`} data-layer={cell.layer} data-piece={cell.key}>
              <circle cx={cx} cy={cy} r={radius} fill={gradientIndex < 0 ? color : `url(#tower-bead-${gradientIndex})`} />
              <ellipse cx={cx - radius * 0.22} cy={cy - radius * 0.3} rx={radius * 0.14} ry={radius * 0.1} fill="white" opacity="0.34" />
              <title>{pieces.find((piece) => piece.key === cell.key)?.label || cell.key}</title>
              <text x={cx} y={cy + radius * 0.16} textAnchor="middle" fontSize={radius * 0.65} fontWeight="700" fill={inkFor(color)} pointerEvents="none">
                {pieces.find((piece) => piece.key === cell.key)?.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="tower-controls" aria-label="Tower view controls">
        <button type="button" className="ghost" onClick={() => rotate(view.yaw - Math.PI / 12)} aria-label="Rotate tower left">↶</button>
        <button type="button" className="ghost" onClick={() => setView({ yaw: INITIAL_YAW, elevation: INITIAL_ELEVATION })}>Reset view</button>
        <button type="button" className="ghost" onClick={() => rotate(view.yaw + Math.PI / 12)} aria-label="Rotate tower right">↷</button>
      </div>
      <p className="tower-hint">Drag to rotate · Arrow keys to look around · Home to reset</p>
    </div>
  );
}