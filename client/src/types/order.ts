// Ownership: Member 1 (project owner) — UI/UX.
export type OrderType = "delivery" | "takeaway" | "dine_in";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready_for_pickup"
  | "out_for_delivery"
  | "delivered"
  | "ready_for_collection"
  | "collected"
  | "ready"
  | "served"
  | "rejected"
  | "cancelled";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface DeliveryAddress {
  addressLine1: string;
  addressLine2?: string;
  city: string;
  district: string;
  deliveryInstructions?: string;
  location?: LatLng;
}

export interface CheckoutDetails {
  customerName: string;
  customerPhone: string;
  orderType: "delivery" | "takeaway";
  paymentMethod: "cash" | "card";
  deliveryAddress?: DeliveryAddress;
  notes?: string;
}

export interface TrackingOrder {
  orderNumber: string;
  status: OrderStatus;
  orderType: OrderType;
  items: { name: string; quantity: number }[];
  totalAmount: number;
  riderLocation: (LatLng & { updatedAt: string }) | null;
  statusHistory: { status: OrderStatus; changedAt: string }[];
  /** Why the kitchen turned the order down, when it did. */
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedOrder {
  orderNumber: string;
  trackingToken: string;
  orderType: "delivery" | "takeaway";
  home?: LatLng;
  placedAt: string;
}

export interface StaffOrder {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  status: OrderStatus;
  items: { name: string; quantity: number; selectedOptions?: { optionName: string }[] }[];
  totalAmount: number;
  paymentMethod: "cash" | "card";
  deliveryAddress?: DeliveryAddress;
  notes?: string;
  createdAt: string;
}

export interface RiderLists {
  waiting: StaffOrder[];
  mine: StaffOrder[];
}
