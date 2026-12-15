// Ownership: Member 1 (project owner) — UI/UX.
//
// The dining room's tables, generated from the Blender file by the export
// script kept beside the .blend, outside this repo (do not edit floorPlan.json
// by hand; re-run the export). The 2D plan draws from it, and the 3D scene finds the
// same tables in the model as "Table_<tableNumber>".
//
// Coordinates are metres in Blender's top view: x to the right, y away from
// the street. The door is at the bottom (small y).
import type { AvailableTable } from "../../types/reservation";
import plan from "./floorPlan.json";

export interface PlanRect {
  x: number;
  y: number;
  width: number;
  depth: number;
}

export interface PlanTable {
  tableNumber: string;
  seats: number;
  x: number;
  y: number;
  shape: "round" | "rect";
  width: number;
  depth: number;
  chairs: [number, number][];
  booth: PlanRect[];
}

export interface FloorPlan {
  door: { x: number; y: number; width: number; openAngle: number };
  room: { minX: number; maxX: number; minY: number; maxY: number };
  bar: PlanRect;
  tables: PlanTable[];
  cameras: { entrance: string; inside: string };
}

// JSON arrays type as number[][]; the export script always writes [x, y] pairs.
export const FLOOR_PLAN = plan as unknown as FloorPlan;

export const tableByNumber = (tableNumber: string) => FLOOR_PLAN.tables.find((t) => t.tableNumber === tableNumber);

/** "Table 4", the name a diner reads (the database keeps "T04"). */
export const tableName = (tableNumber: string) => `Table ${Number(tableNumber.replace(/\D/g, ""))}`;

/** Where a table is, in a few words. */
export function placeOf(table: PlanTable): string {
  if (table.booth.length > 0) return "A booth, across from the bar";
  if (table.seats >= 6) return "The long table, by the bar";
  if (table.x < -4) return "By the lake windows";
  return "In the middle of the room";
}

/** "Free", "Taken", or why a free table won't do. */
export function tableStatus(table: PlanTable, free: Map<string, AvailableTable>, guestCount: number): string {
  if (free.has(table.tableNumber)) return "Free";
  if (table.seats < guestCount) return `Too small for ${guestCount}`;
  return "Taken";
}
