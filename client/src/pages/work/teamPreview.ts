// Ownership: Member 1 (project owner) — UI/UX.
//
// Dev-only sample data for /staff/bookings?preview and /admin?preview, so the
// screens can be seen before sign-in exists. Never used in a build.
import type { AdminCategory, AdminMenuItem, AdminTable, BookingRow, SalesSummary, TeamMember } from "../../types/admin";
import { addDays } from "../reserve/booking";

const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`).toISOString();
const plus = (iso: string, minutes: number) => new Date(new Date(iso).getTime() + minutes * 60000).toISOString();

function table(n: number, seats: number) {
  return { _id: `t${n}`, tableNumber: `T0${n}`, capacity: seats };
}

export function previewBookings(date: string): BookingRow[] {
  const rows: [string, number, number, number, BookingRow["status"], string?, string?][] = [
    ["18:00", 1, 2, 90, "completed"],
    ["18:30", 4, 4, 120, "seated", "Birthday, a candle on the cake please"],
    ["19:00", 2, 2, 90, "confirmed", "Window seat if possible", "Barolo 2016"],
    ["19:00", 7, 3, 90, "confirmed"],
    ["19:30", 9, 6, 180, "confirmed", "One high chair"],
    ["20:00", 3, 2, 60, "cancelled"],
    ["21:00", 6, 4, 120, "confirmed", undefined, "Smoked arrack"],
  ];
  return rows.map(([time, n, guests, minutes, status, notes, cellarPick], index) => {
    const startTime = at(date, time);
    return {
      _id: `b${index + 1}`,
      tableId: table(n, n === 9 ? 6 : n >= 4 ? 4 : 2),
      startTime,
      endTime: plus(startTime, minutes),
      durationMinutes: minutes as BookingRow["durationMinutes"],
      guestCount: guests,
      guestName: ["Nimal Perera", "Amara Dias", "Sana Farook", "Dev Raj", "Iresha Silva", "Tom Blake", "Kavindi Alwis"][index],
      guestPhone: "077 200 3344",
      notes,
      cellarPick,
      status,
    };
  });
}

export function previewTables(): AdminTable[] {
  const seats = [2, 2, 2, 4, 2, 4, 4, 4, 6];
  const states: AdminTable["operationalStatus"][] = [
    "cleaning", "available", "available", "occupied", "available", "available", "available", "maintenance", "available",
  ];
  return seats.map((capacity, index) => ({
    _id: `t${index + 1}`,
    tableNumber: `T0${index + 1}`,
    capacity,
    isActive: true,
    operationalStatus: states[index],
  }));
}

export function previewCategories(): AdminCategory[] {
  return [
    { _id: "c1", name: "Lakeside signatures", slug: "signatures", isActive: true },
    { _id: "c2", name: "Kottu & parata", slug: "kottu", isActive: true },
    { _id: "c3", name: "From the wood oven", slug: "wood-oven", isActive: true },
    { _id: "c4", name: "Sweets", slug: "sweets", isActive: true },
    { _id: "c5", name: "Seasonal specials", slug: "seasonal", isActive: false },
  ];
}

export function previewMenuItems(): AdminMenuItem[] {
  const category = (id: string) => {
    const found = previewCategories().find((c) => c._id === id);
    return found ? { _id: found._id, name: found.name, slug: found.slug } : null;
  };
  const dish = (
    itemId: string,
    name: string,
    price: number,
    mealPeriod: AdminMenuItem["mealPeriod"],
    categoryId: string,
    isAvailable = true,
  ): AdminMenuItem => ({
    _id: itemId,
    itemId,
    name,
    price,
    mealPeriod,
    categoryId: category(categoryId),
    isAvailable,
    isActive: true,
    spiceLevel: "medium",
  });
  return [
    dish("jaffna-crab-curry", "Jaffna crab curry", 4850, "dinner", "c1"),
    dish("black-pork-curry", "Black pork curry", 2650, "dinner", "c1", false),
    dish("chicken-kottu", "Chicken kottu", 1450, "dinner", "c2"),
    dish("cheese-kottu", "Cheese kottu", 1350, "dinner", "c2"),
    dish("devilled-chicken-pizza", "Devilled chicken pizza", 2450, "all_day", "c3"),
    dish("watalappan", "Watalappan", 750, "all_day", "c4"),
  ];
}

export function previewTeam(): TeamMember[] {
  const member = (firstName: string, lastName: string, role: TeamMember["role"], isActive = true): TeamMember => ({
    id: firstName,
    name: `${firstName} ${lastName}`,
    firstName,
    lastName,
    username: firstName.toLowerCase(),
    email: `${firstName.toLowerCase()}@example.com`,
    phone: "077 200 3344",
    role,
    isActive,
  });
  return [
    member("Nuwan", "Silva", "courier"),
    member("Ruwan", "Dias", "courier", false),
    member("Ishara", "Fonseka", "staff"),
    member("Malini", "Perera", "admin"),
  ];
}

export function previewSales(from: string, days: number): SalesSummary {
  const byDay = Array.from({ length: days }, (_, index) => {
    const orders = 9 + ((index * 7) % 11);
    return { date: addDays(from, index), orders, sales: orders * 2850 };
  });
  const orderCount = byDay.reduce((sum, day) => sum + day.orders, 0);
  const totalSales = orderCount * 2850;
  const share = (name: string, part: number) => ({
    name,
    orders: Math.round(orderCount * part),
    sales: Math.round(orderCount * part) * 2850,
  });
  return {
    from,
    to: addDays(from, days - 1),
    totalSales,
    moneyReceived: totalSales,
    orderCount,
    averageOrder: 2850,
    stoppedOrders: Math.round(days / 3),
    byDay,
    byType: [share("delivery", 0.65), share("takeaway", 0.35)],
    byPayment: [share("cash", 0.55), share("card", 0.45)],
    topDishes: [
      { name: "Chicken kottu", quantity: days * 6, sales: days * 6 * 1450 },
      { name: "Jaffna crab curry", quantity: days * 3, sales: days * 3 * 4850 },
      { name: "Watalappan", quantity: days * 2, sales: days * 2 * 750 },
    ],
  };
}
