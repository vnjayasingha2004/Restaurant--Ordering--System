// Ownership: Member 1 (project owner) — UI/UX.
//
// Dev-only sample orders for /staff?preview and /rider?preview, so the
// screens can be seen before sign-in exists. Never used in a build.
import type { StaffOrder } from "../../types/order";

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();

export function isPreviewMode(search: string): boolean {
  return import.meta.env.DEV && new URLSearchParams(search).has("preview");
}

export function previewOrders(): StaffOrder[] {
  return [
    {
      _id: "p1",
      orderNumber: "LK-20261216-4F2A",
      customerName: "Nadeesha Perera",
      customerPhone: "077 123 4567",
      orderType: "delivery",
      status: "pending",
      items: [
        { name: "Chicken kottu", quantity: 2, selectedOptions: [{ optionName: "Devilled" }] },
        { name: "Faluda", quantity: 2 },
      ],
      totalAmount: 4550,
      paymentMethod: "cash",
      deliveryAddress: {
        addressLine1: "24 Ward Place",
        city: "Colombo 07",
        district: "Colombo",
        deliveryInstructions: "Green gate, ring twice",
        location: { lat: 6.9106, lng: 79.8662 },
      },
      notes: "Less spice in one kottu please",
      createdAt: minutesAgo(2),
    },
    {
      _id: "p2",
      orderNumber: "LK-20261216-9C11",
      customerName: "Arjun Fernando",
      customerPhone: "071 555 0192",
      orderType: "takeaway",
      status: "pending",
      items: [{ name: "Cheese kottu", quantity: 1 }],
      totalAmount: 1850,
      paymentMethod: "card",
      createdAt: minutesAgo(4),
    },
    {
      _id: "p3",
      orderNumber: "LK-20261216-77B0",
      customerName: "Shalini Raj",
      customerPhone: "076 998 1200",
      orderType: "delivery",
      status: "ready_for_pickup",
      items: [
        { name: "Vegetable kottu", quantity: 1 },
        { name: "Flaky paratha & chicken curry", quantity: 2 },
      ],
      totalAmount: 3550,
      paymentMethod: "card",
      deliveryAddress: {
        addressLine1: "8/2 Alfred House Gardens",
        city: "Colombo 03",
        district: "Colombo",
        location: { lat: 6.8998, lng: 79.8569 },
      },
      createdAt: minutesAgo(14),
    },
    {
      _id: "p4",
      orderNumber: "LK-20261216-12DE",
      customerName: "Kasun Silva",
      customerPhone: "070 300 4411",
      orderType: "takeaway",
      status: "accepted",
      items: [{ name: "Dolphin kottu", quantity: 2 }],
      totalAmount: 3900,
      paymentMethod: "cash",
      createdAt: minutesAgo(9),
    },
    {
      _id: "p5",
      orderNumber: "LK-20261216-5A07",
      customerName: "Fathima Rizvi",
      customerPhone: "077 410 2280",
      orderType: "takeaway",
      status: "ready_for_collection",
      items: [{ name: "String hopper kottu", quantity: 1 }],
      totalAmount: 1650,
      paymentMethod: "cash",
      createdAt: minutesAgo(22),
    },
    {
      _id: "p6",
      orderNumber: "LK-20261216-3B98",
      customerName: "Dinuk Jayawardena",
      customerPhone: "071 220 8765",
      orderType: "delivery",
      status: "out_for_delivery",
      rider: { name: "Nuwan Silva", phone: "077 200 3344" },
      items: [{ name: "Chicken kottu", quantity: 1 }],
      totalAmount: 1850,
      paymentMethod: "cash",
      deliveryAddress: {
        addressLine1: "15 Flower Road",
        city: "Colombo 07",
        district: "Colombo",
        location: { lat: 6.9139, lng: 79.8545 },
      },
      createdAt: minutesAgo(31),
    },
  ];
}
