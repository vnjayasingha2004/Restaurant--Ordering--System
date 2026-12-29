// Ownership: Member 1 (project owner) — UI/UX.
//
// The floor plan: the same dining room drawn from above, from the same
// Blender file as the 3D one, with the lake on the left, the kitchen and its
// wood-fired oven at the back and the street at the front. Phones open here
// first; it is also used without WebGL, with reduced motion, on low-end
// devices, or when the diner asks for it. Every table is a real <button> laid
// over the drawing, so the plan works with a keyboard and a screen reader
// exactly as it does with a mouse.
import { useId } from "react";
import type { AvailableTable } from "../../types/reservation";
import { FLOOR_PLAN, tableName, tableStatus } from "./roomLayout";

const PAD = 0.6;
const LAKE = 1.8; // water to the west of the room
const KITCHEN = 1.2; // behind the back wall
const STREET = 1.5; // pavement in front, below the door swing
const WALL = 0.16;

const { room, door, bar } = FLOOR_PLAN;
const VIEW = {
  minX: room.minX - LAKE,
  minY: -(room.maxY + KITCHEN),
  width: room.maxX - room.minX + LAKE + PAD,
  height: room.maxY - room.minY + KITCHEN + STREET,
};
const PASS = { from: -3.05, to: -0.85 }; // the kitchen pass in the back wall

/** Plan metres -> percentage of the drawing, for the HTML buttons. */
const left = (x: number) => `${((x - VIEW.minX) / VIEW.width) * 100}%`;
const top = (y: number) => `${((-y - VIEW.minY) / VIEW.height) * 100}%`;

/** Window panes along a wall, as [from, to] pairs, leaving solid wall between them. */
function panes(from: number, to: number, count: number): [number, number][] {
  const step = (to - from) / count;
  return Array.from({ length: count }, (_, i) => [from + i * step + 0.08, from + (i + 1) * step - 0.08]);
}

type FloorPlanProps = {
  free: Map<string, AvailableTable>;
  guestCount: number;
  selected: string | null;
  onSelect: (tableNumber: string) => void;
};

export function FloorPlan({ free, guestCount, selected, onSelect }: FloorPlanProps) {
  const id = useId().replace(/:/g, "");
  const leaf = door.width / 2;
  const lakeEdge = room.minX - WALL / 2;
  const front = -room.minY; // svg y of the front wall
  const back = -room.maxY; // svg y of the back wall
  const stools = Array.from({ length: 6 }, (_, i) => bar.x - bar.width * 0.4 + (i * bar.width * 0.8) / 5);
  const ovenX = (PASS.from + PASS.to) / 2;

  return (
    <div className="plan-wrap">
      <div className="plan" style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}>
        <svg className="plan__drawing" viewBox={`${VIEW.minX} ${VIEW.minY} ${VIEW.width} ${VIEW.height}`} aria-hidden="true">
          <defs>
            <pattern id={`${id}-boards`} width="2.4" height="0.36" patternUnits="userSpaceOnUse">
              <rect className="plan__board" width="2.4" height="0.36" />
              <path className="plan__seam" d="M0 0.18H2.4M0 0.36H2.4M0.9 0V0.18M2.1 0.18V0.36" />
            </pattern>
            <linearGradient id={`${id}-water`} x1="0" x2="1">
              <stop offset="0" stopColor="#173540" />
              <stop offset="1" stopColor="#2f5966" />
            </linearGradient>
            <radialGradient id={`${id}-glow`}>
              <stop offset="0" stopColor="#f2c46d" stopOpacity="0.55" />
              <stop offset="1" stopColor="#f2c46d" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Beira Lake, with a few ripples. */}
          <rect x={VIEW.minX} y={VIEW.minY} width={lakeEdge - VIEW.minX} height={VIEW.height} fill={`url(#${id}-water)`} />
          {[-3, -1.4, 0.6, 2.4, 3.8].map((y, i) => (
            <path
              key={y}
              className="plan__ripple"
              d={`M${VIEW.minX + 0.25 + (i % 2) * 0.35} ${-y} q0.22 -0.12 0.44 0 t0.44 0`}
            />
          ))}
          <text className="plan__caption plan__caption--lake" transform={`translate(${VIEW.minX + 0.55} ${-0.2}) rotate(-90)`} textAnchor="middle">
            Beira Lake
          </text>

          {/* The kitchen behind the back wall, and the oven seen through the pass. */}
          <rect className="plan__kitchen" x={room.minX} y={VIEW.minY} width={room.maxX - room.minX} height={back - VIEW.minY} />
          <circle cx={ovenX} cy={back - 0.55} r={0.9} fill={`url(#${id}-glow)`} />
          <path className="plan__oven" d={`M${ovenX - 0.5} ${back - 0.2} a0.5 0.5 0 0 1 1 0 z`} />
          <text className="plan__caption" x={ovenX} y={back - 0.85} textAnchor="middle">
            Wood-fired oven
          </text>
          <text className="plan__caption" x={room.maxX - 0.3} y={back - 0.45} textAnchor="end">
            Kitchen
          </text>

          {/* The street in front. */}
          <rect className="plan__street" x={room.minX} y={front} width={room.maxX - room.minX + PAD} height={VIEW.minY + VIEW.height - front} />
          <line className="plan__kerb" x1={room.minX} y1={front + STREET - 0.35} x2={room.maxX + PAD} y2={front + STREET - 0.35} />

          {/* The floor: oak boards. */}
          <rect x={room.minX} y={back} width={room.maxX - room.minX} height={room.maxY - room.minY} fill={`url(#${id}-boards)`} />

          {/* Walls, with the lake windows, the front windows, the pass and the door left open. */}
          <path
            className="plan__wall"
            d={`M${door.x - leaf} ${front} H${room.minX} V${back} H${PASS.from} M${PASS.to} ${back} H${room.maxX} V${front} H${door.x + leaf}`}
          />
          {panes(-room.maxY + 0.4, -room.minY - 0.4, 5).map(([a, b]) => (
            <line key={a} className="plan__window" x1={room.minX} y1={a} x2={room.minX} y2={b} />
          ))}
          {[...panes(room.minX + 0.5, door.x - leaf - 0.4, 2), ...panes(door.x + leaf + 0.4, room.maxX - 0.5, 2)].map(([a, b]) => (
            <line key={a} className="plan__window" x1={a} y1={front} x2={b} y2={front} />
          ))}
          <line className="plan__pass" x1={PASS.from} y1={back} x2={PASS.to} y2={back} />

          {/* The double door and its swing. */}
          <path
            className="plan__swing"
            d={`M${door.x - leaf} ${front} l0 ${-leaf} A${leaf} ${leaf} 0 0 1 ${door.x} ${front}
                M${door.x + leaf} ${front} l0 ${-leaf} A${leaf} ${leaf} 0 0 0 ${door.x} ${front}`}
          />
          <path className="plan__door" d={`M${door.x - leaf} ${front} v${-leaf} M${door.x + leaf} ${front} v${-leaf}`} />

          {/* The bar: walnut counter, brass rail, back shelf and stools. */}
          <rect className="plan__shelf" x={bar.x - bar.width / 2} y={back + 0.12} width={bar.width} height={0.3} />
          <rect className="plan__bar" x={bar.x - bar.width / 2} y={-(bar.y + bar.depth / 2)} width={bar.width} height={bar.depth} rx={0.1} />
          <line
            className="plan__rail"
            x1={bar.x - bar.width / 2 + 0.1}
            y1={-(bar.y - bar.depth / 2) - 0.06}
            x2={bar.x + bar.width / 2 - 0.1}
            y2={-(bar.y - bar.depth / 2) - 0.06}
          />
          {stools.map((x) => (
            <circle key={x} className="plan__stool" cx={x} cy={-(bar.y - bar.depth / 2) + 0.38} r={0.18} />
          ))}
          <text className="plan__caption plan__caption--on-dark" x={bar.x} y={-bar.y + 0.09} textAnchor="middle">
            Bar
          </text>

          {/* Plants in the front corners. */}
          {[room.minX + 0.45, room.maxX - 0.45].map((x) => (
            <g key={x} className="plan__plant">
              <circle cx={x} cy={front - 0.45} r={0.3} />
              <circle cx={x} cy={front - 0.45} r={0.12} />
            </g>
          ))}

          {/* Chairs, booths, and a candle glow under every free table. */}
          {FLOOR_PLAN.tables.map((table) => {
            const isFree = free.has(table.tableNumber);
            return (
              <g key={table.tableNumber} className="plan__set" data-free={isFree ? "true" : undefined}>
                {isFree && <circle cx={table.x} cy={-table.y} r={Math.max(table.width, table.depth) * 0.95} fill={`url(#${id}-glow)`} />}
                {table.chairs.map(([x, y]) => (
                  <rect key={`${x},${y}`} className="plan__chair" x={x - 0.21} y={-y - 0.21} width={0.42} height={0.42} rx={0.12} />
                ))}
                {table.booth.map((b) => (
                  <rect key={`${b.x},${b.y}`} className="plan__booth" x={b.x - b.width / 2} y={-(b.y + b.depth / 2)} width={b.width} height={b.depth} rx={0.14} />
                ))}
              </g>
            );
          })}

          <text className="plan__caption plan__caption--quiet" x={door.x} y={front + 0.55} textAnchor="middle">
            Entrance
          </text>
          <text className="plan__caption plan__caption--quiet" x={(room.minX + room.maxX) / 2} y={front + STREET - 0.1} textAnchor="middle">
            Sir James Peiris Mawatha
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
                  data-table={table.tableNumber}
                  data-shape={table.shape}
                  data-free={isFree ? "true" : undefined}
                  data-taken={!isFree && table.seats >= guestCount ? "true" : undefined}
                  aria-pressed={selected === table.tableNumber}
                  disabled={!isFree}
                  onClick={() => onSelect(table.tableNumber)}
                  aria-label={`${tableName(table.tableNumber)}, ${table.seats} seats, ${status}`}
                >
                  <span className="plan__number numerals" aria-hidden="true">
                    {Number(table.tableNumber.slice(1))}
                  </span>
                  <span className="plan__seats" aria-hidden="true">
                    {table.seats}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <ul className="plan__legend label" aria-hidden="true">
        <li data-key="free">Free</li>
        <li data-key="taken">Taken</li>
        <li data-key="small">Too small</li>
        <li data-key="yours">Your table</li>
      </ul>
    </div>
  );
}
