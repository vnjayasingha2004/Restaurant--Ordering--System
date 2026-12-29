// Ownership: Member 1 (project owner) — UI/UX.
export type OrderType = "delivery" | "takeaway" | "dine_in";

export type PaymentMethod = "cash" | "card" | "online";

export type OrderStatus =
  | "awaiting_payment"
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
  paymentMethod: PaymentMethod;
  /** Only for paying online: PayHere sends the receipt there. */
  customerEmail?: string;
  deliveryAddress?: DeliveryAddress;
  notes?: string;
}

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface TrackingOrder {
  orderNumber: string;
  status: OrderStatus;
  orderType: OrderType;
  items: { name: string; quantity: number; lineTotal?: number; options?: string[] }[];
  subtotal?: number;
  deliveryFee?: number;
  totalAmount: number;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  notes?: string;
  riderLocation: (LatLng & { updatedAt: string }) | null;
  statusHistory: { status: OrderStatus; changedAt: string }[];
  /** Why the order was turned down or cancelled, when it was. */
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedOrder {
  orderNumber: string;
  trackingToken: string;
  orderType: OrderType;
  home?: LatLng;
  /** Only ever kept on this device. */
  address?: string;
  placedAt: string;
}

/** One of the signed-in customer's own orders. */
export interface AccountOrder {
  orderNumber: string;
  /** Missing on orders from before tracking. */
  trackingToken: string | null;
  orderType: OrderType;
  status: OrderStatus;
  totalAmount: number;
  deliveryAddress?: DeliveryAddress;
  createdAt: string;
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
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paidAt?: string | null;
  /** The guest paid more than once, for example from two tabs. */
  extraPayments?: { paymentId: string; refundedAt: string | null }[];
  deliveryAddress?: DeliveryAddress;
  notes?: string;
  /** Who is delivering it, once a rider has taken it. */
  rider?: { name: string; phone: string } | null;
  createdAt: string;
}

export interface RiderLists {
  waiting: StaffOrder[];
  mine: StaffOrder[];
}
