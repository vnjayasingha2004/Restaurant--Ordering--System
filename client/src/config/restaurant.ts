// Ownership: Member 1 (project owner) — UI/UX.
//
// ASSUMED: the kitchen's spot beside Beira Lake. Confirm with the owners.
import type { LatLng } from "../types/order";

export const RESTAURANT_LOCATION: LatLng = { lat: 6.9262, lng: 79.8541 };

export const RESTAURANT_ADDRESS = "Lakeside, Sir James Peiris Mawatha, Colombo 02";

/** We only deliver in Colombo: this far from the kitchen, as the crow flies. Same number on the server. */
export const DELIVERY_RADIUS_KM = 5;
