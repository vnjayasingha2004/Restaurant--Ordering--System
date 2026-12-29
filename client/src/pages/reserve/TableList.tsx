// Ownership: Member 1 (project owner) — UI/UX.
//
// Every table as a list of buttons. Beside the 3D room it is visually hidden
// and mirrors the scene for keyboards and screen readers: focusing a table
// lights its label in the room, Enter sits you down. When it has focus it
// shows itself as a strip along the bottom, so sighted keyboard users can see
// where they are. Under the 2D plan it is a plain visible list.
import type { AvailableTable } from "../../types/reservation";
import { FLOOR_PLAN, placeOf, tableName, tableStatus } from "./roomLayout";

type TableListProps = {
  free: Map<string, AvailableTable>;
  guestCount: number;
  selected: string | null;
  mirrorsScene: boolean;
  onFocusTable?: (tableNumber: string | null) => void;
  onSelect: (tableNumber: string) => void;
};

export function TableList({ free, guestCount, selected, mirrorsScene, onFocusTable, onSelect }: TableListProps) {
  return (
    <div className="tables" data-mirror={mirrorsScene ? "true" : undefined}>
      <h2 className="tables__title label">{mirrorsScene ? "Tables in the room" : "Or choose from the list"}</h2>
      <ul className="tables__list" role="list">
        {FLOOR_PLAN.tables.map((table) => {
          const isFree = free.has(table.tableNumber);
          return (
            <li key={table.tableNumber}>
              <button
                type="button"
                className="tables__item"
                data-table={table.tableNumber}
                data-free={isFree ? "true" : undefined}
                aria-pressed={selected === table.tableNumber}
                aria-disabled={!isFree}
                onFocus={() => onFocusTable?.(table.tableNumber)}
                onBlur={() => onFocusTable?.(null)}
                onClick={() => isFree && onSelect(table.tableNumber)}
              >
                <span className="tables__name">{tableName(table.tableNumber)}</span>
                <span className="tables__meta numerals">
                  {placeOf(table)}, {table.seats} seats
                </span>
                <span className="tables__status label">{tableStatus(table, free, guestCount)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
