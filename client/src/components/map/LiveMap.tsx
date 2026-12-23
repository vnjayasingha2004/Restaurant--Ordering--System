// Ownership: Member 1 (project owner) — UI/UX.
import L from "leaflet";
import { useEffect, useRef, useState } from "react";

import { createMap, pinIcon, type PinKind } from "../../lib/map";
import type { LatLng } from "../../types/order";
import "./Map.css";

const COLOMBO: LatLng = { lat: 6.9147, lng: 79.8612 };

type LiveMapProps = {
  kitchen?: LatLng;
  home?: LatLng;
  rider?: LatLng | null;
  route?: LatLng[];
  label: string;
  className?: string;
};

function glide(marker: L.Marker, to: LatLng, stillOpen: () => boolean) {
  const from = marker.getLatLng();
  const start = performance.now();
  const step = (now: number) => {
    if (!stillOpen()) return;
    const t = Math.min(1, (now - start) / 1000);
    marker.setLatLng([from.lat + (to.lat - from.lat) * t, from.lng + (to.lng - from.lng) * t]);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function LiveMap({ kitchen, home, rider, route, label, className }: LiveMapProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Partial<Record<PinKind, L.Marker>>>({});
  const routeRef = useRef<L.Polyline | null>(null);
  const fittedRef = useRef(false);
  const [center] = useState(() => kitchen ?? home ?? COLOMBO);

  useEffect(() => {
    if (!elementRef.current) return;
    const map = createMap(elementRef.current, center);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
      routeRef.current = null;
      fittedRef.current = false;
    };
  }, [center]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const place = (kind: PinKind, at: LatLng | null | undefined, title: string) => {
      const marker = markersRef.current[kind];
      if (!at) {
        marker?.remove();
        delete markersRef.current[kind];
        return;
      }
      if (!marker) {
        markersRef.current[kind] = L.marker(at, { icon: pinIcon(kind), title, keyboard: false }).addTo(map);
      } else if (kind === "rider") {
        glide(marker, at, () => markersRef.current.rider === marker);
      } else {
        marker.setLatLng(at);
      }
    };

    place("kitchen", kitchen, "Lakeside kitchen");
    place("home", home, "Your address");
    place("rider", rider, "Your rider");

    const points = [kitchen, home, rider].filter((point): point is LatLng => Boolean(point));
    if (!fittedRef.current && points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 16, animate: false });
      fittedRef.current = true;
    }
  }, [kitchen, home, rider]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    routeRef.current?.remove();
    routeRef.current = null;
    if (route && route.length > 1) {
      routeRef.current = L.polyline(route, { color: "#1f3b2e", weight: 4, opacity: 0.8, lineCap: "round" }).addTo(map);
    }
  }, [route]);

  return <div ref={elementRef} className={`live-map ${className ?? ""}`} role="region" aria-label={label} />;
}

type PinPickerProps = {
  value?: LatLng;
  onChange: (at: LatLng) => void;
  /** Drawn as a shaded circle: where we deliver. */
  area?: { center: LatLng; radiusMetres: number };
};

export function PinPicker({ value, onChange, area }: PinPickerProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const [center] = useState(() => value ?? COLOMBO);
  const [zone] = useState(() => area);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!elementRef.current) return;
    const map = createMap(elementRef.current, center, 13);
    if (zone) {
      const circle = L.circle(zone.center, {
        radius: zone.radiusMetres,
        color: "#1f3b2e",
        weight: 1.5,
        dashArray: "6 6",
        fillColor: "#1f3b2e",
        fillOpacity: 0.06,
        interactive: false,
      }).addTo(map);
      L.marker(zone.center, { icon: pinIcon("kitchen"), title: "Lakeside", interactive: false }).addTo(map);
      map.fitBounds(circle.getBounds(), { padding: [12, 12], animate: false });
    }
    map.on("click", (event: L.LeafletMouseEvent) => onChangeRef.current({ lat: event.latlng.lat, lng: event.latlng.lng }));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [center, zone]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !value) return;
    if (!markerRef.current) {
      markerRef.current = L.marker(value, { icon: pinIcon("home"), draggable: true, title: "Your address" }).addTo(map);
      markerRef.current.on("dragend", () => {
        const at = markerRef.current?.getLatLng();
        if (at) onChangeRef.current({ lat: at.lat, lng: at.lng });
      });
      // First pin: come down to street level so the guest can check it's their road.
      map.setView(value, Math.max(map.getZoom(), 16), { animate: false });
      return;
    }
    markerRef.current.setLatLng(value);
    map.panTo(value);
  }, [value]);

  // Without a mouse: move the map with the arrow keys, then drop the pin in the middle.
  const pinAtCentre = () => {
    const at = mapRef.current?.getCenter();
    if (at) onChangeRef.current({ lat: at.lat, lng: at.lng });
  };

  return (
    <div className="live-map live-map--picker" role="group" aria-label="Delivery map">
      <div ref={elementRef} className="live-map__canvas" />
      <span className="live-map__crosshair" aria-hidden="true" />
      {!value && <p className="live-map__hint">Tap the map where we should bring it</p>}
      <button type="button" className="live-map__centre link-draw" onClick={pinAtCentre}>
        Put the pin in the middle of the map
      </button>
    </div>
  );
}
