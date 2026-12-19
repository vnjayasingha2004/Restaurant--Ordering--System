// Ownership: Member 1 (project owner) — UI/UX.
//
// The kitchen is on Sir James Peiris Mawatha, on the east side of Beira Lake.
import type { LatLng } from "../types/order";

export const RESTAURANT_LOCATION: LatLng = { lat: 6.9184, lng: 79.8545 };

export const RESTAURANT_ADDRESS = "Lakeside, Sir James Peiris Mawatha, Colombo 02";

/** We only deliver in Colombo: this far from the kitchen, as the crow flies. Same number on the server. */
export const DELIVERY_RADIUS_KM = 5;

// A placeholder for the demo: the restaurant has no real number yet.
export const RESTAURANT_PHONE = "+94 11 234 5678";
export const RESTAURANT_PHONE_LINK = "tel:+94112345678";
