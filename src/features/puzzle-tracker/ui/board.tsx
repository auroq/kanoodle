import { useRef, useState } from "react";
import type { BoardStyle, PieceStyle } from "../model/tracker";
import { CELL, GAP, inkFor, layoutBoard, MARGIN } from "./board-geometry";

export interface BoardPosition {
  layer: number;
  col: number;
  row: number;
}

export interface BoardPlacement {
  id: string;
  key: string;
  cells: BoardPosition[];
}

interface BoardProps {
  layers: string[][];
  style: BoardStyle;
  pieces: PieceStyle[];
  title: string;
  className?: string;
  bare?: boolean;
  scale?: number;
  placements?: BoardPlacement[];
  onDraw?: (cells: BoardPosition[]) => void;
  onRemovePlacement?: (id: string) => void;
}

const SIZE = CELL - GAP;
const FALLBACK: PieceStyle = { key: "?", label: "?", color: "#888888" };

export function Board({ layers, style, pieces, title, className, bare = false, scale, placements = [], onDraw, onRemovePlacement }: BoardProps) {
  const layout = layoutBoard(layers);
  const byKey = new Map(pieces.map((piece) => [piece.key, piece]));
  const pieceFor = (key: string) => byKey.get(key) ?? FALLBACK;
  const linkWidth = style.cell === "round" ? CELL * 0.42 : SIZE;
  const [preview, setPreview] = useState<BoardPosition[]>([]);
  const gesture = useRef<{ pointerId: number; kind: "draw"; cells: BoardPosition[] } | { pointerId: number; kind: "remove"; id: string; cell: BoardPosition } | null>(null);

  const positionAt = (clientX: number, clientY: number, svg: SVGSVGElement): BoardPosition | null => {
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height || !layout.width || !layout.height) return null;
    const x = ((clientX - rect.left) / rect.width) * layout.width;
    const y = ((clientY - rect.top) / rect.height) * layout.height;
    for (const [layerIndex, layer] of layout.layers.entries()) {
      const col = Math.round((x - layer.x - MARGIN - CELL / 2) / CELL);
      const row = Math.round((y - layer.y - MARGIN - CELL / 2) / CELL);
      const cell = layer.cells.find((candidate) => candidate.col === col && candidate.row === row);
      if (cell && Math.abs(x - cell.cx) <= CELL / 2 && Math.abs(y - cell.cy) <= CELL / 2) {
        return { layer: layerIndex, col, row };
      }
    }
    return null;
  };

  const cellAt = (position: BoardPosition) => layout.layers[position.layer]?.cells.find((cell) => cell.col === position.col && cell.row === position.row);
  const placementAt = (position: BoardPosition) =>
    placements.find((placement) => placement.cells.some((cell) => cell.layer === position.layer && cell.col === position.col && cell.row === position.row));

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!onDraw || !onRemovePlacement) return;
    const position = positionAt(event.clientX, event.clientY, event.currentTarget);
    if (!position) return;
    const placement = placementAt(position);
    if (placement) {
      gesture.current = { pointerId: event.pointerId, kind: "remove", id: placement.id, cell: position };
    } else {
      if (cellAt(position)?.key !== null) return;
      gesture.current = { pointerId: event.pointerId, kind: "draw", cells: [position] };
      setPreview([position]);
    }
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is unavailable in some test and browser environments.
    }
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId || current.kind !== "draw") return;
    const position = positionAt(event.clientX, event.clientY, event.currentTarget);
    if (!position || position.layer !== current.cells[0].layer) return;
    if (cellAt(position)?.key !== null || placementAt(position)) return;
    if (current.cells.some((cell) => cell.col === position.col && cell.row === position.row)) return;
    current.cells = [...current.cells, position];
    setPreview(current.cells);
  };

  const onPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    gesture.current = null;
    if (current.kind === "draw") {
      const position = positionAt(event.clientX, event.clientY, event.currentTarget);
      if (position && position.layer === current.cells[0].layer && cellAt(position)?.key === null && !placementAt(position)) {
        if (!current.cells.some((cell) => cell.col === position.col && cell.row === position.row)) current.cells.push(position);
      }
      onDraw?.(current.cells);
      setPreview([]);
    } else {
      const position = positionAt(event.clientX, event.clientY, event.currentTarget);
      if (position && position.layer === current.cell.layer && position.col === current.cell.col && position.row === current.cell.row) {
        onRemovePlacement?.(current.id);
      }
    }
  };

  const cancelGesture = (event: React.PointerEvent<SVGSVGElement>) => {
    if (gesture.current?.pointerId !== event.pointerId) return;
    gesture.current = null;
    setPreview([]);
  };

  const cell = (cx: number, cy: number, fill: string, id: string) =>
    style.cell === "round" ? (
      <circle key={id} cx={cx} cy={cy} r={SIZE / 2} fill={fill} />
    ) : (
      <rect key={id} x={cx - SIZE / 2} y={cy - SIZE / 2} width={SIZE} height={SIZE} rx={5} fill={fill} />
    );

  return (
    <svg
      className={[className, onDraw ? "is-interactive" : ""].filter(Boolean).join(" ") || undefined}
      width={scale ? layout.width * scale : undefined}
      height={scale ? layout.height * scale : undefined}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label={title}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={cancelGesture}
      onLostPointerCapture={cancelGesture}
    >
      {layout.layers.map((layer, index) => (
        <g key={index} data-layer={index + 1}>
          {!bare && <rect x={layer.x} y={layer.y} width={layer.width} height={layer.height} rx={16} fill={style.background} />}
          {!bare && layer.cells.map((item, at) => (item.key === null ? cell(item.cx, item.cy, style.hole, `hole-${at}`) : null))}
          {layer.links.map((link, at) => (
            <line key={`link-${at}`} x1={link.x1} y1={link.y1} x2={link.x2} y2={link.y2} stroke={pieceFor(link.key).color} strokeWidth={linkWidth} />
          ))}
          {layer.cells.map((item, at) => (item.key === null ? null : cell(item.cx, item.cy, pieceFor(item.key).color, `piece-${at}`)))}
          {layer.cells.map((item, at) => {
            if (item.key === null) return null;
            const piece = pieceFor(item.key);
            if (!piece.label) return null;
            return (
              <text key={`label-${at}`} x={item.cx} y={item.cy + CELL * 0.15} fontSize={CELL * 0.42} fontWeight={700} textAnchor="middle" fill={inkFor(piece.color)}>
                {piece.label}
              </text>
            );
          })}
          {placements.map((placement) => {
            const cells = placement.cells.filter((position) => position.layer === index);
            if (!cells.length) return null;
            const piece = pieceFor(placement.key);
            return (
              <g key={placement.id} data-placement={placement.id}>
                {cells.flatMap((position, at) => {
                  const here = cellAt(position);
                  if (!here) return [];
                  const neighbors = cells.filter((other) => (other.col === position.col + 1 && other.row === position.row) || (other.col === position.col && other.row === position.row + 1));
                  return neighbors.map((neighbor, neighborAt) => {
                    const there = cellAt(neighbor);
                    if (!there) return null;
                    return <line key={`link-${at}-${neighborAt}`} x1={here.cx} y1={here.cy} x2={there.cx} y2={there.cy} stroke={piece.color} strokeWidth={linkWidth} opacity={0.68} />;
                  });
                })}
                {cells.map((position) => {
                  const item = cellAt(position);
                  if (!item) return null;
                  return style.cell === "round" ? (
                    <circle key={`${position.col}-${position.row}`} cx={item.cx} cy={item.cy} r={SIZE / 2} fill={piece.color} fillOpacity={0.72} stroke={inkFor(piece.color)} strokeWidth={2} strokeDasharray="4 3" />
                  ) : (
                    <rect key={`${position.col}-${position.row}`} x={item.cx - SIZE / 2} y={item.cy - SIZE / 2} width={SIZE} height={SIZE} rx={5} fill={piece.color} fillOpacity={0.72} stroke={inkFor(piece.color)} strokeWidth={2} strokeDasharray="4 3" />
                  );
                })}
                {cells.map((position) => {
                  const item = cellAt(position);
                  if (!item || !piece.label) return null;
                  return <text key={`label-${position.col}-${position.row}`} x={item.cx} y={item.cy + CELL * 0.15} fontSize={CELL * 0.42} fontWeight={700} textAnchor="middle" fill={inkFor(piece.color)}>{piece.label}</text>;
                })}
              </g>
            );
          })}
          {preview.filter((position) => position.layer === index).map((position) => {
            const item = cellAt(position);
            if (!item) return null;
            return style.cell === "round" ? (
              <circle key={`preview-${position.col}-${position.row}`} cx={item.cx} cy={item.cy} r={SIZE / 2} fill="currentColor" fillOpacity={0.38} stroke="currentColor" strokeWidth={2} strokeDasharray="4 3" />
            ) : (
              <rect key={`preview-${position.col}-${position.row}`} x={item.cx - SIZE / 2} y={item.cy - SIZE / 2} width={SIZE} height={SIZE} rx={5} fill="currentColor" fillOpacity={0.38} stroke="currentColor" strokeWidth={2} strokeDasharray="4 3" />
            );
          })}
        </g>
      ))}
    </svg>
  );
}
