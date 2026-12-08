// Ownership: Member 1 (project owner) — UI/UX.
//
// The simple view: the same dining room drawn from above, from the same
// Blender file as the 3D one. Used without WebGL, with reduced motion, on
// low-end devices, or when the diner asks for it. Every table is a real
// <button> laid over the drawing, so the plan works with a keyboard and a
// screen reader exactly as it does with a mouse.
import type { AvailableTable } from "../../types/reservation";
import { FLOOR_PLAN, tableName, tableStatus } from "./roomLayout";

const PAD = 0.6;
const { room } = FLOOR_PLAN;
const VIEW = {
  minX: room.minX - PAD,
  minY: -(room.maxY + PAD),
  width: room.maxX - room.minX + 2 * PAD,
  height: room.maxY - room.minY + 2 * PAD + 0.9, // room for the door swing
};

/** Plan metres -> percentage of the drawing, for the HTML buttons. */
const left = (x: number) => `${((x - VIEW.minX) / VIEW.width) * 100}%`;
const top = (y: number) => `${((-y - VIEW.minY) / VIEW.height) * 100}%`;

type FloorPlanProps = {
  free: Map<string, AvailableTable>;
  guestCount: number;
  selected: string | null;
  onSelect: (tableNumber: string) => void;
};

export function FloorPlan({ free, guestCount, selected, onSelect }: FloorPlanProps) {
  const { door, bar } = FLOOR_PLAN;
  const leaf = door.width / 2;

  return (
    <div className="plan" style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}>
      <svg className="plan__drawing" viewBox={`${VIEW.minX} ${VIEW.minY} ${VIEW.width} ${VIEW.height}`} aria-hidden="true">
        {/* Walls, with the lake windows along the left. */}
        <rect
          className="plan__room"
          x={room.minX}
          y={-room.maxY}
          width={room.maxX - room.minX}
          height={room.maxY - room.minY}
        />
        <line className="plan__windows" x1={room.minX} y1={-room.maxY + 0.6} x2={room.minX} y2={-room.minY - 0.6} />
        {/* The bar. */}
        <rect className="plan__bar" x={bar.x - bar.width / 2} y={-(bar.y + bar.depth / 2)} width={bar.width} height={bar.depth} rx={0.08} />
        {/* The double door and its swing. */}
        <line className="plan__doorway" x1={door.x - leaf} y1={-door.y} x2={door.x + leaf} y2={-door.y} />
        <path
          className="plan__swing"
          d={`M${door.x - leaf} ${-door.y} l0 ${-leaf} A${leaf} ${leaf} 0 0 1 ${door.x} ${-door.y}
              M${door.x + leaf} ${-door.y} l0 ${-leaf} A${leaf} ${leaf} 0 0 0 ${door.x} ${-door.y}`}
        />
        {FLOOR_PLAN.tables.map((table) => (
          <g key={table.tableNumber} className="plan__set" data-free={free.has(table.tableNumber) ? "true" : undefined}>
            {table.chairs.map(([x, y]) => (
              <circle key={`${x},${y}`} className="plan__chair" cx={x} cy={-y} r={0.22} />
            ))}
            {table.booth.map((b) => (
              <rect key={`${b.x},${b.y}`} className="plan__chair" x={b.x - b.width / 2} y={-(b.y + b.depth / 2)} width={b.width} height={b.depth} rx={0.12} />
            ))}
          </g>
        ))}
        <text className="plan__caption" x={bar.x} y={-bar.y + 0.12} textAnchor="middle">
          Bar
        </text>
        <text className="plan__caption" x={room.minX + 0.25} y={-room.maxY - 0.2}>
          Lake windows
        </text>
        <text className="plan__caption" x={door.x} y={-door.y + 0.75} textAnchor="middle">
          Entrance
        </text>
      </svg>

      <ul className="plan__tables" role="list" aria-label="Tables">
        {FLOOR_PLAN.tables.map((table) => {
          const isFree = free.has(table.tableNumber);
          const status = tableStatus(table, free, guestCount);
          return (
            <li
              key={table.tableNumber}
              className="plan__spot"
              style={{
                left: left(table.x),
                top: top(table.y),
                width: `${(table.width / VIEW.width) * 100}%`,
                height: `${(table.depth / VIEW.height) * 100}%`,
              }}
            >
              <button
                type="button"
                className="plan__table"
                data-shape={table.shape}
                data-free={isFree ? "true" : undefined}
                aria-pressed={selected === table.tableNumber}
                disabled={!isFree}
                onClick={() => onSelect(table.tableNumber)}
                aria-label={`${tableName(table.tableNumber)}, ${table.seats} seats, ${status}`}
              >
                <span className="plan__number numerals" aria-hidden="true">
                  {Number(table.tableNumber.slice(1))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
