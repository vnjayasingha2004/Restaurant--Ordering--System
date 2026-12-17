// Ownership: Member 1 (project owner) — UI/UX.
//
// Leaflet with free OpenStreetMap tiles (no key). Routes and travel times
// come from the public OSRM demo server; when it does not answer we fall
// back to a straight line at town speed.
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import type { LatLng } from "../types/order";

export type PinKind = "kitchen" | "home" | "rider";

export function createMap(element: HTMLElement, center: LatLng, zoom = 14) {
  const map = L.map(element, { center, zoom, zoomControl: false, attributionControl: true, scrollWheelZoom: false });
  L.control.zoom({ position: "bottomright" }).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  return map;
}

export function pinIcon(kind: PinKind) {
  return L.divIcon({
    className: `map-pin map-pin--${kind}`,
    html: `<span class="map-pin__dot"></span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

const EARTH_RADIUS_M = 6_371_000;
const TOWN_SPEED_MPS = 6.5;

export function distanceInMetres(from: LatLng, to: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

export interface Route {
  path: LatLng[];
  seconds: number;
  metres: number;
  isEstimate: boolean;
}

export async function findRoute(from: LatLng, to: LatLng, signal?: AbortSignal): Promise<Route> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error("No route");
    const body = await response.json();
    const route = body.routes?.[0];
    if (!route) throw new Error("No route");
    return {
      path: route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng })),
      seconds: route.duration,
      metres: route.distance,
      isEstimate: false,
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    const metres = distanceInMetres(from, to) * 1.3;
    return { path: [from, to], seconds: metres / TOWN_SPEED_MPS, metres, isEstimate: true };
  }
}

export function minutesLabel(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes === 1 ? "1 min" : `${minutes} min`;
}

export function googleMapsLink(to: LatLng | string): string {
  const destination = typeof to === "string" ? to : `${to.lat},${to.lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`;
}
