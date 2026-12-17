// Ownership: Member 1 (project owner) — UI/UX.
//
// Turns a map pin into a street and an area, using OpenStreetMap's free
// Nominatim service (no key). Its rules ask for at most one request a second,
// so the checkout only asks when the pin is dropped or let go, never while it
// is being dragged. https://operations.osmfoundation.org/policies/nominatim/
import type { LatLng } from "../types/order";

export type FoundAddress = { street: string; area: string };

type NominatimReply = {
  address?: Record<string, string | undefined>;
};

export async function lookUpAddress(point: LatLng, signal?: AbortSignal): Promise<FoundAddress | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({
    format: "jsonv2",
    lat: point.lat.toFixed(6),
    lon: point.lng.toFixed(6),
    zoom: "18",
    addressdetails: "1",
    "accept-language": "en",
  }).toString();

  const response = await fetch(url, { signal });
  if (!response.ok) return null;
  const { address } = (await response.json()) as NominatimReply;
  if (!address) return null;

  const road = address.road ?? address.pedestrian ?? address.footway ?? "";
  const street = [address.house_number, road].filter(Boolean).join(" ") || address.amenity || address.building || "";
  // Colombo addresses usually name the suburb ("Kollupitiya"), else the numbered area ("Colombo 03").
  const area = address.suburb ?? address.neighbourhood ?? address.quarter ?? address.city_district ?? address.city ?? address.town ?? "";

  if (!street && !area) return null;
  return { street, area };
}
