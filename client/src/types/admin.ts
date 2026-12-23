// Ownership: Member 1 (project owner) — UI/UX.
//
// What the staff and admin screens get back from the API
// (server/src/modules/menu, categories, tables and reservations).
import type { DurationMinutes } from "./reservation";

export type MealPeriodOrAllDay = "breakfast" | "lunch" | "dinner" | "all_day";
export type SpiceLevelValue = "none" | "mild" | "medium" | "hot" | "extra_hot";

export interface AdminCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder?: number;
  isActive: boolean;
}

export interface AdminMenuItem {
  _id: string;
  itemId: string;
  name: string;
  description?: string;
  price: number;
  mealPeriod: MealPeriodOrAllDay;
  spiceLevel?: SpiceLevelValue;
  categoryId: { _id: string; name: string; slug: string } | null;
  isAvailable: boolean;
  isActive: boolean;
}

export interface MenuItemInput {
  name: string;
  description?: string;
  categoryId: string;
  price: number;
  mealPeriod: MealPeriodOrAllDay;
  spiceLevel?: SpiceLevelValue;
}

export type TableState = "available" | "occupied" | "cleaning" | "maintenance";

export interface AdminTable {
  _id: string;
  tableNumber: string;
  capacity: number;
  isActive: boolean;
  operationalStatus: TableState;
}

export type ReservationStatus = "confirmed" | "seated" | "completed" | "cancelled" | "no_show";

/** A booking as staff and the diner see it, with its table filled in. */
export interface BookingRow {
  _id: string;
  tableId: { _id: string; tableNumber: string; capacity: number } | null;
  /** Filled in for the team only. */
  customerId?: { firstName: string; lastName: string; phone?: string } | string | null;
  /** A booking the team took by phone. */
  guestName?: string;
  guestPhone?: string;
  startTime: string;
  endTime: string;
  durationMinutes: DurationMinutes;
  guestCount: number;
  notes?: string;
  /** A cellar bottle to have ready at the table. */
  cellarPick?: string;
  status: ReservationStatus;
}

export interface SalesTotal {
  name: string;
  orders: number;
  sales: number;
}

export interface SalesSummary {
  from: string;
  to: string;
  totalSales: number;
  /** What has actually been paid, of those sales. */
  moneyReceived: number;
  orderCount: number;
  averageOrder: number;
  stoppedOrders: number;
  byDay: { date: string; orders: number; sales: number }[];
  byType: SalesTotal[];
  byPayment: SalesTotal[];
  topDishes: { name: string; quantity: number; sales: number }[];
}

export type TeamRole = "staff" | "courier" | "admin";

export interface TeamMember {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phone: string;
  role: TeamRole;
  isActive: boolean;
}

export type TeamMemberInput = Omit<TeamMember, "id" | "name" | "isActive"> & { password: string };
