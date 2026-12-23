// Ownership: Member 1 (project owner) — UI/UX.
//
// The team screens' door to the API: bookings for the floor staff, and the
// menu, categories, tables, sales and team accounts for the manager. Every
// call here needs a team account.
import type {
  AdminCategory,
  AdminMenuItem,
  AdminTable,
  BookingRow,
  MenuItemInput,
  SalesSummary,
  TeamMember,
  TeamMemberInput,
} from "../types/admin";
import type { CreateReservationBody } from "../types/reservation";
import { api, type ApiEnvelope } from "./api";

// ---------------------------------------------------------------- Bookings

export async function getDayBookings(date: string, signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<BookingRow[]>>("/reservations", { params: { date }, signal });
  return data.data;
}

export type BookingStep = "check-in" | "complete" | "no-show";

export async function moveBooking(bookingId: string, step: BookingStep) {
  const { data } = await api.patch<ApiEnvelope<BookingRow>>(`/reservations/${bookingId}/${step}`);
  return data.data;
}

/** A booking taken over the phone, for someone without an account. */
export async function addPhoneBooking(body: CreateReservationBody & { guestName: string; guestPhone: string }) {
  await api.post("/reservations/phone", body);
}

export async function moveBookingToTable(bookingId: string, tableId: string) {
  await api.patch(`/reservations/${bookingId}/table`, { tableId });
}

export async function getMyBookings(signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<BookingRow[]>>("/reservations/my", { signal });
  return data.data;
}

export async function cancelBooking(bookingId: string) {
  const { data } = await api.patch<ApiEnvelope<BookingRow>>(`/reservations/${bookingId}/cancel`);
  return data.data;
}

// ---------------------------------------------------------------- Tables

export async function getTables(signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<AdminTable[]>>("/tables", { signal });
  return data.data;
}

export async function addTable(tableNumber: string, capacity: number) {
  const { data } = await api.post<ApiEnvelope<AdminTable>>("/tables", { tableNumber, capacity });
  return data.data;
}

export async function updateTable(tableId: string, changes: { capacity?: number; isActive?: boolean }) {
  const { data } = await api.patch<ApiEnvelope<AdminTable>>(`/tables/${tableId}`, changes);
  return data.data;
}

export async function setTableMaintenance(tableId: string, underMaintenance: boolean) {
  const { data } = await api.patch<ApiEnvelope<AdminTable>>(`/tables/${tableId}/maintenance`, { underMaintenance });
  return data.data;
}

export async function finishCleaning(tableId: string) {
  const { data } = await api.patch<ApiEnvelope<AdminTable>>(`/tables/${tableId}/finish-cleaning`);
  return data.data;
}

export async function removeTable(tableId: string) {
  await api.delete(`/tables/${tableId}`);
}

// ---------------------------------------------------------------- Menu

export async function getAllCategories(signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<AdminCategory[]>>("/categories/all", { signal });
  return data.data;
}

export async function addCategory(name: string, description?: string) {
  const { data } = await api.post<ApiEnvelope<AdminCategory>>("/categories", { name, description });
  return data.data;
}

export async function updateCategory(categoryId: string, changes: { name?: string; isActive?: boolean }) {
  const { data } = await api.patch<ApiEnvelope<AdminCategory>>(`/categories/${categoryId}`, changes);
  return data.data;
}

export async function removeCategory(categoryId: string) {
  await api.delete(`/categories/${categoryId}`);
}

export async function getAllMenuItems(signal?: AbortSignal) {
  const { data } = await api.get<ApiEnvelope<AdminMenuItem[]>>("/menu/items", { signal });
  return data.data;
}

export async function addMenuItem(input: MenuItemInput) {
  const { data } = await api.post<ApiEnvelope<AdminMenuItem>>("/menu/items", input);
  return data.data;
}

export async function updateMenuItem(itemId: string, changes: Partial<MenuItemInput>) {
  const { data } = await api.patch<ApiEnvelope<AdminMenuItem>>(`/menu/items/${itemId}`, changes);
  return data.data;
}

export async function setMenuItemAvailability(itemId: string, isAvailable: boolean) {
  const { data } = await api.patch<ApiEnvelope<AdminMenuItem>>(`/menu/items/${itemId}/availability`, { isAvailable });
  return data.data;
}

export async function removeMenuItem(itemId: string) {
  await api.delete(`/menu/items/${itemId}`);
}

// ---------------------------------------------------------------- Sales

export async function getSales(from: string, to: string) {
  const { data } = await api.get<ApiEnvelope<SalesSummary>>("/orders/sales", { params: { from, to } });
  return data.data;
}

// ---------------------------------------------------------------- Team accounts

export async function getTeam() {
  const { data } = await api.get<ApiEnvelope<TeamMember[]>>("/auth/accounts");
  return data.data;
}

export async function addTeamMember(input: TeamMemberInput) {
  await api.post("/auth/accounts", input);
}

export async function setTeamMemberActive(memberId: string, isActive: boolean) {
  await api.patch(`/auth/accounts/${memberId}`, { isActive });
}
