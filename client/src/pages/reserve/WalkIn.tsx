// Ownership: Member 1 (project owner) — UI/UX.
//
// The 3D walk-in (lazy chunk: three.js is only downloaded for this page).
//
// One idea, told in four camera moves, all GSAP tweens of ONE pose (the
// single source of truth for the camera):
//   walk in   the double door swings open and you walk through (~2.6 s)
//   look      the room: free tables have their candle lit, taken ones are dark
//   sit       choosing a table glides you to a chair at it, a little arc over
//             the furniture so you never pass through a chair
//   leave     after booking you turn round and walk back out of the door
// To look around, press and hold, then drag (mouse or finger): the view turns
// like a head, wide enough to see the whole room, and stays where you leave
// it. Plain mouse movement never moves the view. There is no free walking.
//
// Rendering is on demand: frames are drawn only while something moves.
import { AdaptiveDpr, Environment, Html, Lightformer, PerformanceMonitor, useGLTF, useProgress } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useLenis } from "lenis/react";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  Color,
  Euler,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Vector3,
} from "three";

import { Signature } from "../../components/motion/Signature";
import { gsap } from "../../lib/gsap";
import type { AvailableTable } from "../../types/reservation";
import { dressEveningRoom, reflectRoom, type Candle } from "./eveningRoom";
import { FLOOR_PLAN, tableName, type PlanTable } from "./roomLayout";
import { DRACO_PATH, EVENING_MODEL, modelUrl } from "./walkInSupport";

export type WalkPhase = "outside" | "walking" | "room" | "seat" | "booked" | "leaving";

export type WalkInProps = {
  phase: WalkPhase;
  /** Free tables by number; null until availability has loaded. */
  free: Map<string, AvailableTable> | null;
  guestCount: number;
  selected: string | null;
  /** The booking panel is folded down, so nothing covers the view. */
  panelFolded?: boolean;
  /** A table focused from the keyboard list: show its label. */
  focused: string | null;
  /** Bumped by the Skip button: jump to the end of the current move. */
  skip: number;
  onReady: () => void;
  onArrived: () => void;
  onLeft: () => void;
  onSelect: (tableNumber: string) => void;
  onStruggling: () => void;
};

// ------------------------------------------------------------ Coordinates
/** Blender top-view metres (plan) -> three.js world (Y up). */
const fromPlan = (x: number, y: number, height = 0) => new Vector3(x, height, -y);

/** Phones show the confirm panel as a bottom sheet (Reserve.css, 48rem). */
const SHEET_MAX_WIDTH = 768;
/** How far the picture slides up under the sheet, as a share of its height. */
const SHEET_SHIFT = 0.3;

/** How far you can turn your head, in radians, and how fast a drag turns it. */
const LOOK = { yaw: 2.2, pitchUp: 0.35, pitchDown: -0.5, yawPerWidth: 2.6, pitchPerHeight: 1.3 };

/** The evening outside the windows. */
const SKY = "#16222f";
const LAKE = { color: "#0b1a24", emissive: "#04090d" };

const WICKER = new Color("#c7a465");
const CANDLE = new Color("#ff8a3d");
const LIGHT = { candle: 1.1, candleBooked: 4.5, eveningBooked: 2.2, pendant: 5, canopy: 3, sconce: 3.5, oven: 3 };

type Pose = { position: Vector3; quaternion: Quaternion };

function poseOf(object: Object3D | undefined): Pose {
  const position = new Vector3();
  const quaternion = new Quaternion();
  object?.getWorldPosition(position);
  object?.getWorldQuaternion(quaternion);
  return { position, quaternion };
}

/** Vertical field of view that keeps the model camera's ~80° across, but no more than 72° tall. */
function fovFor(aspect: number): number {
  const horizontal = (80 * Math.PI) / 180;
  const vertical = 2 * Math.atan(Math.tan(horizontal / 2) / aspect);
  return Math.min((vertical * 180) / Math.PI, 72);
}

// ------------------------------------------------------------ Scene parts
type TableParts = {
  plan: PlanTable;
  top: MeshStandardMaterial | null;
  baseColor: Color;
  glass: MeshStandardMaterial | null;
  candle: PointLight | null;
  /** The evening model only: its candle, flame and all. */
  flame: Candle | null;
};

function findLight(root: Object3D | undefined): PointLight | null {
  let found: PointLight | null = null;
  root?.traverse((child) => {
    if (!found && child instanceof PointLight) found = child;
  });
  return found;
}

function ownMaterial(root: Object3D | undefined): MeshStandardMaterial | null {
  let material: MeshStandardMaterial | null = null;
  root?.traverse((child) => {
    if (material || !(child instanceof Mesh)) return;
    const own = (child.material as MeshStandardMaterial).clone();
    child.material = own;
    material = own;
  });
  return material;
}

function useRestaurant(url: string) {
  const gltf = useGLTF(url, DRACO_PATH);
  const restaurant = useMemo(() => {
    // useGLTF caches one scene for the whole app. Work on a copy, so coming back
    // to the page starts with the doors shut and the tables in their own colours.
    const scene = gltf.scene.clone(true);
    const evening = url === EVENING_MODEL ? dressEveningRoom(scene, FLOOR_PLAN.tables) : null;
    const tables = new Map<string, TableParts>();
    for (const plan of FLOOR_PLAN.tables) {
      const top = evening ? (evening.tops.get(plan.tableNumber) ?? null) : ownMaterial(scene.getObjectByName(`Table_${plan.tableNumber}`));
      tables.set(plan.tableNumber, {
        plan,
        top,
        baseColor: top?.color.clone() ?? new Color(),
        glass: ownMaterial(scene.getObjectByName(`CandleGlass_${plan.tableNumber}`)),
        candle: findLight(scene.getObjectByName(`Candle_${plan.tableNumber}`)),
        flame: evening?.candles.get(plan.tableNumber) ?? null,
      });
    }
    const lights = { pendants: [] as PointLight[], outside: [] as PointLight[] };
    scene.traverse((child) => {
      if (!(child instanceof PointLight)) return;
      const name = `${child.name} ${child.parent?.name ?? ""}`;
      child.decay = 2;
      child.castShadow = false;
      if (name.includes("Pendant")) {
        child.intensity = LIGHT.pendant;
        lights.pendants.push(child);
      } else if (name.includes("Canopy")) {
        child.intensity = LIGHT.canopy;
        lights.outside.push(child);
      } else if (name.includes("sconce")) {
        child.intensity = LIGHT.sconce;
        lights.outside.push(child);
      } else if (name.includes("Oven")) {
        // The fire in the wood-fired oven, seen through the kitchen pass.
        child.intensity = LIGHT.oven;
      }
    });
    // Floor shadows baked in Cycles (export script): drawn unlit, just above the boards.
    const shadow = scene.getObjectByName("FloorShadow");
    if (shadow instanceof Mesh) {
      const baked = shadow.material as MeshStandardMaterial;
      shadow.material = new MeshBasicMaterial({
        map: baked.map,
        color: "#000000",
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      shadow.renderOrder = 1;
    }
    // Blue hour on the lake: deep, glossy water that mirrors the sky instead
    // of the flat, pale teal the Cycles material exports as.
    scene.traverse((child) => {
      if (evening || !(child instanceof Mesh)) return;
      const material = child.material as MeshStandardMaterial;
      if (!material.name?.startsWith("Lake |")) return;
      material.color.set(LAKE.color);
      material.emissive.set(LAKE.emissive);
      material.emissiveIntensity = 1;
      material.roughness = 0.12;
      material.metalness = 0.35;
      material.map = null;
      material.needsUpdate = true;
    });
    const doors = {
      left: scene.getObjectByName("DoorLeft") ?? null,
      right: scene.getObjectByName("DoorRight") ?? null,
    };
    const poses = {
      entrance: poseOf(scene.getObjectByName(FLOOR_PLAN.cameras.entrance)),
      inside: poseOf(scene.getObjectByName(FLOOR_PLAN.cameras.inside)),
      seat: (tableNumber: string) => poseOf(scene.getObjectByName(`Seat_${tableNumber}`)),
    };
    return { scene, evening, tables, lights, doors, poses };
  }, [gltf, url]);

  useEffect(
    () => () => {
      restaurant.evening?.dispose();
      for (const table of restaurant.tables.values()) {
        table.top?.dispose();
        table.glass?.dispose();
      }
      const shadow = restaurant.scene.getObjectByName("FloorShadow");
      if (shadow instanceof Mesh) (shadow.material as MeshBasicMaterial).dispose();
    },
    [restaurant],
  );

  return restaurant;
}

type Restaurant = ReturnType<typeof useRestaurant>;

/** Tween numbers and redraw while they move (the canvas renders on demand). */
function useTween() {
  const invalidate = useThree((state) => state.invalidate);
  return useCallback(
    (target: object, vars: gsap.TweenVars) => gsap.to(target, { ...vars, onUpdate: () => invalidate(), overwrite: "auto" }),
    [invalidate],
  );
}

// ------------------------------------------------------------ Tables
function Tables({
  restaurant,
  free,
  guestCount,
  selected,
  focused,
  booked,
  interactive,
  onSelect,
  onPointing,
}: {
  restaurant: Restaurant;
  free: Map<string, AvailableTable> | null;
  guestCount: number;
  selected: string | null;
  focused: string | null;
  booked: boolean;
  interactive: boolean;
  onSelect: (tableNumber: string) => void;
  onPointing: (overFreeTable: boolean) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const tween = useTween();
  const labelled = interactive ? (hovered ?? focused) : null;

  // Candles lit at free tables, dark at taken ones; the chosen one blazes once booked.
  useEffect(() => {
    for (const [number, parts] of restaurant.tables) {
      const isFree = free === null || free.has(number);
      const isChosen = number === selected;
      const lit = isChosen && booked ? LIGHT.candleBooked : isFree ? LIGHT.candle : 0;
      const glow = !interactive ? 0.06 : isChosen ? (booked ? 0.55 : 0.3) : number === labelled && isFree ? 0.32 : isFree ? 0.08 : 0;
      const dim = isFree || isChosen ? 1 : 0.42;
      if (parts.candle) {
        parts.candle.color.copy(CANDLE);
        tween(parts.candle, { intensity: lit, duration: 0.6, ease: "power2.out" });
      }
      if (parts.flame) {
        tween(parts.flame, { strength: isChosen && booked ? 1.8 : isFree || isChosen ? 1 : 0, duration: 0.6, ease: "power2.out" });
      }
      if (parts.glass) {
        parts.glass.emissive.copy(CANDLE);
        tween(parts.glass, { emissiveIntensity: lit > 0 ? 1.4 : 0, duration: 0.6 });
      }
      if (parts.top) {
        parts.top.emissive.copy(WICKER);
        tween(parts.top, { emissiveIntensity: glow, duration: 0.35, ease: "power2.out" });
        const target = parts.baseColor.clone().multiplyScalar(dim);
        tween(parts.top.color, { r: target.r, g: target.g, b: target.b, duration: 0.5 });
      }
    }
    const chosen = selected ? restaurant.tables.get(selected)?.plan : undefined;
    if (restaurant.evening && chosen) {
      const { bookedLight } = restaurant.evening;
      bookedLight.position.copy(fromPlan(chosen.x, chosen.y, 1.15));
      tween(bookedLight, { intensity: booked ? LIGHT.eveningBooked : 0, duration: 0.6, ease: "power2.out" });
    }
    // Booked: the rest of the room settles down around the chosen table.
    for (const pendant of restaurant.lights.pendants) {
      tween(pendant, { intensity: booked ? LIGHT.pendant * 0.55 : LIGHT.pendant, duration: 1.2, ease: "power2.inOut" });
    }
  }, [restaurant, free, selected, labelled, booked, interactive, tween]);

  // Over a free table the cursor says "choose"; anywhere else it says "drag".
  useEffect(() => {
    onPointing(interactive && hovered !== null && (free === null || free.has(hovered)));
  }, [hovered, free, interactive, onPointing]);

  return (
    <group>
      {FLOOR_PLAN.tables.map((table) => {
        const radius = Math.max(table.width, table.depth) / 2 + 0.45;
        const isFree = free === null || free.has(table.tableNumber);
        return (
          <mesh
            key={table.tableNumber}
            position={fromPlan(table.x, table.y, 0.6)}
            onPointerOver={(event: ThreeEvent<PointerEvent>) => {
              event.stopPropagation();
              setHovered(table.tableNumber);
            }}
            onPointerOut={() => setHovered((current) => (current === table.tableNumber ? null : current))}
            onClick={(event: ThreeEvent<MouseEvent>) => {
              event.stopPropagation();
              // A drag to look around ends over a table too: that isn't a choice.
              if (event.delta > 6) return;
              if (interactive && isFree) onSelect(table.tableNumber);
            }}
          >
            <cylinderGeometry args={[radius, radius, 1.2, 16]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        );
      })}
      {interactive &&
        free &&
        FLOOR_PLAN.tables
          .filter((table) => free.has(table.tableNumber) && table.tableNumber !== labelled)
          .map((table) => (
            <Html
              key={table.tableNumber}
              position={fromPlan(table.x, table.y, 1.3)}
              center
              zIndexRange={[9, 1]}
              style={{ pointerEvents: "none" }}
            >
              <span className="table-dot numerals" aria-hidden="true">
                {tableName(table.tableNumber)}
              </span>
            </Html>
          ))}
      {labelled && <TableLabel table={restaurant.tables.get(labelled)!.plan} free={free} guestCount={guestCount} />}
    </group>
  );
}

function TableLabel({ table, free, guestCount }: { table: PlanTable; free: Map<string, AvailableTable> | null; guestCount: number }) {
  const isFree = free === null || free.has(table.tableNumber);
  const status = isFree ? "Free" : table.seats < guestCount ? `Seats ${table.seats}, too small for ${guestCount}` : "Taken";
  return (
    <Html position={fromPlan(table.x, table.y, 1.45)} center zIndexRange={[20, 10]} style={{ pointerEvents: "none" }}>
      <div className="table-tag" data-free={isFree ? "true" : undefined}>
        <span className="table-tag__name">{tableName(table.tableNumber)}</span>
        <span className="table-tag__meta numerals">
          {status}, {table.seats} seats
        </span>
      </div>
    </Html>
  );
}

// ------------------------------------------------------------ Camera
function CameraRig({
  restaurant,
  phase,
  selected,
  panelFolded = false,
  skip,
  onArrived,
  onLeft,
  onLooking,
}: {
  restaurant: Restaurant;
  phase: WalkPhase;
  selected: string | null;
  panelFolded?: boolean;
  skip: number;
  onArrived: () => void;
  onLeft: () => void;
  onLooking: (looking: boolean) => void;
}) {
  const get = useThree((state) => state.get);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const regress = useThree((state) => state.performance.regress);
  const gl = useThree((state) => state.gl);
  const pose = useRef<Pose>({ position: restaurant.poses.entrance.position.clone(), quaternion: restaurant.poses.entrance.quaternion.clone() });
  const look = useRef({ yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 });
  /** On phones the confirm sheet covers the lower part of the screen, so the
   * picture slides up (a projection shift, not a camera move) to keep your
   * table in the part you can still see. */
  const frame = useRef({ shift: 0 });
  const tween = useTween();
  const sheetOpen = (phase === "seat" || phase === "booked") && !panelFolded && size.width <= SHEET_MAX_WIDTH;
  useEffect(() => {
    tween(frame.current, { shift: sheetOpen ? SHEET_SHIFT : 0, duration: 0.9, ease: "power3.inOut" });
  }, [sheetOpen, tween]);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const callbacks = useRef({ onArrived, onLeft });
  useEffect(() => {
    callbacks.current = { onArrived, onLeft };
  }, [onArrived, onLeft]);

  useEffect(() => {
    const camera = get().camera as PerspectiveCamera;
    camera.fov = fovFor(size.width / size.height);
    camera.near = 0.05;
    camera.far = 160;
    camera.updateProjectionMatrix();
    invalidate();
  }, [get, size, invalidate]);

  /** Glide the pose to `to`, optionally rising in an arc of `lift` metres. */
  const glide = (to: Pose, duration: number, ease: string, lift = 0) => {
    const from = { position: pose.current.position.clone(), quaternion: pose.current.quaternion.clone() };
    const progress = { t: 0 };
    return gsap.to(progress, {
      t: 1,
      duration,
      ease,
      onUpdate: () => {
        pose.current.position.lerpVectors(from.position, to.position, progress.t);
        pose.current.position.y += Math.sin(Math.PI * progress.t) * lift;
        pose.current.quaternion.slerpQuaternions(from.quaternion, to.quaternion, progress.t);
        regress();
        invalidate();
      },
    });
  };

  // Each phase owns one move.
  useEffect(() => {
    timeline.current?.kill();
    const tl = gsap.timeline();
    const { doors, poses } = restaurant;
    const open = FLOOR_PLAN.door.openAngle;

    if (phase === "walking") {
      if (doors.left) tl.to(doors.left.rotation, { y: open, duration: 1.25, ease: "power2.inOut", onUpdate: invalidate }, 0);
      if (doors.right) tl.to(doors.right.rotation, { y: -open, duration: 1.25, ease: "power2.inOut", onUpdate: invalidate }, 0);
      tl.add(glide(poses.inside, 2.2, "power2.inOut"), 0.45);
      tl.call(() => callbacks.current.onArrived());
    } else if (phase === "room" || phase === "booked") {
      if (doors.left) tl.set(doors.left.rotation, { y: open }, 0);
      if (doors.right) tl.set(doors.right.rotation, { y: -open }, 0);
      if (phase === "room") tl.add(glide(poses.inside, 1.3, "power3.inOut", 0.35));
    } else if (phase === "seat" && selected) {
      tl.add(glide(poses.seat(selected), 1.5, "power3.inOut", 0.45));
    } else if (phase === "leaving") {
      // Turn round to face the street and walk out of the door.
      const outward = poses.inside.quaternion.clone().premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));
      tl.add(glide({ position: poses.inside.position, quaternion: outward }, 0.9, "power2.inOut"));
      tl.add(glide({ position: poses.entrance.position, quaternion: outward }, 1.5, "power2.in"));
      tl.call(() => callbacks.current.onLeft());
    }
    timeline.current = tl;
    invalidate();
    return () => {
      tl.kill();
    };
    // glide reads refs only; re-running per render would restart moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, selected, restaurant]);

  // Skip: finish the current move now.
  useEffect(() => {
    if (skip > 0) timeline.current?.progress(1);
  }, [skip]);

  // Look around: press, hold and drag. Dragging "grabs" the room, as in a
  // street-view photo: drag right and the room follows your hand.
  useEffect(() => {
    const element = gl.domElement;
    let drag: { id: number; x: number; y: number; yaw: number; pitch: number } | null = null;
    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: look.current.toYaw, pitch: look.current.toPitch };
      element.setPointerCapture(event.pointerId);
      onLooking(true);
    };
    const onMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const rect = element.getBoundingClientRect();
      const dx = (event.clientX - drag.x) / rect.width;
      const dy = (event.clientY - drag.y) / rect.height;
      look.current.toYaw = clamp(drag.yaw + dx * LOOK.yawPerWidth, -LOOK.yaw, LOOK.yaw);
      look.current.toPitch = clamp(drag.pitch + dy * LOOK.pitchPerHeight, LOOK.pitchDown, LOOK.pitchUp);
      invalidate();
    };
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
      drag = null;
      onLooking(false);
    };
    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointercancel", onUp);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointercancel", onUp);
    };
  }, [gl, invalidate, onLooking]);

  // Moving to a new place re-centres the look.
  useEffect(() => {
    look.current.toYaw = 0;
    look.current.toPitch = 0;
  }, [phase, selected]);

  const yawQ = useMemo(() => new Quaternion(), []);
  const pitchQ = useMemo(() => new Quaternion(), []);
  const euler = useMemo(() => new Euler(), []);
  useFrame(({ camera }, delta) => {
    const l = look.current;
    const k = 1 - Math.exp(-9 * delta);
    l.yaw += (l.toYaw - l.yaw) * k;
    l.pitch += (l.toPitch - l.pitch) * k;
    yawQ.setFromEuler(euler.set(0, l.yaw, 0));
    pitchQ.setFromEuler(euler.set(l.pitch, 0, 0));
    camera.position.copy(pose.current.position);
    camera.quaternion.copy(yawQ).multiply(pose.current.quaternion).multiply(pitchQ);
    const lens = camera as PerspectiveCamera;
    const { width, height } = size;
    if (frame.current.shift > 0.001) lens.setViewOffset(width, height, 0, frame.current.shift * height, width, height);
    else if (lens.view?.enabled) lens.clearViewOffset();
    if (Math.abs(l.toYaw - l.yaw) > 0.0005 || Math.abs(l.toPitch - l.pitch) > 0.0005) invalidate();
  });

  return null;
}

// ------------------------------------------------------------ Lighting
/** The .blend lights the room with Cycles area lights, which glTF can't carry; these stand in. */
function RoomLight() {
  return (
    <>
      <hemisphereLight args={["#ffe4c8", "#2b1c12", 0.22]} />
      {/* The softbox over the room. */}
      <directionalLight position={[0, 10, 2]} intensity={0.35} color="#ffd9b3" />
      {/* Blue hour through the lake windows. */}
      <directionalLight position={[-8, 5, 0]} intensity={0.25} color="#9cc4ff" />
      {/* Honey wash over the bar. */}
      <pointLight position={fromPlan(3, 3, 3.1)} intensity={5} distance={7} decay={2} color="#ffb070" />
      <Environment resolution={64} frames={1} environmentIntensity={0.18}>
        <Lightformer intensity={2.2} color="#ffe2c2" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 9, 1]} />
        <Lightformer intensity={1} color="#a9c8ff" position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[9, 3, 1]} />
        <Lightformer intensity={1.4} color="#ffb070" position={[4, 2.5, -6]} scale={[6, 2, 1]} />
      </Environment>
    </>
  );
}

/** The evening model has its lamps baked in, so it only needs an even fill. */
function EveningLight() {
  return (
    <>
      <hemisphereLight args={["#fffcf7", "#f9e7da", 4.24]} />
      <directionalLight position={[-4, 8, 5]} intensity={0.54} color="#ffdbb1" />
    </>
  );
}

function Model({ restaurant, onReady }: { restaurant: Restaurant; onReady: () => void }) {
  const ready = useRef(onReady);
  const get = useThree((state) => state.get);
  useEffect(() => {
    if (!restaurant.evening) return;
    const { gl, scene, invalidate } = get();
    const clear = reflectRoom(gl, scene);
    invalidate();
    return clear;
  }, [restaurant, get]);
  useEffect(() => {
    ready.current();
  }, []);
  return <primitive object={restaurant.scene} />;
}

function Room({ url, ...props }: WalkInProps & { url: string; onPointing: (over: boolean) => void; onLooking: (looking: boolean) => void }) {
  const restaurant = useRestaurant(url);
  const interactive = props.phase === "room";
  return (
    <>
      <Model restaurant={restaurant} onReady={props.onReady} />
      <Tables
        restaurant={restaurant}
        free={props.free}
        guestCount={props.guestCount}
        selected={props.selected}
        focused={props.focused}
        booked={props.phase === "booked" || props.phase === "leaving"}
        interactive={interactive}
        onSelect={props.onSelect}
        onPointing={props.onPointing}
      />
      <CameraRig
        restaurant={restaurant}
        phase={props.phase}
        selected={props.selected}
        panelFolded={props.panelFolded}
        skip={props.skip}
        onArrived={props.onArrived}
        onLeft={props.onLeft}
        onLooking={props.onLooking}
      />
    </>
  );
}

// ------------------------------------------------------------ Canvas
/** While the room loads, the name is written over it (no progress bar). */
function Loading() {
  const { progress, active } = useProgress();
  if (!active && progress >= 100) return null;
  return (
    <div className="walkin__loading" role="status" aria-label={`Setting the tables, ${Math.round(progress)}%`}>
      <Signature decorative mode="loop" duration={1.8} className="walkin__loading-name" />
    </div>
  );
}

export function WalkIn(props: WalkInProps) {
  const lenis = useLenis();
  // Pick the model once, so turning a tablet or resizing the window doesn't fetch the other one.
  const [url] = useState(modelUrl);
  const evening = url === EVENING_MODEL;
  const [dpr, setDpr] = useState(1.5);
  const [overTable, setOverTable] = useState(false);
  const [looking, setLooking] = useState(false);
  const cursor = looking ? "drag" : overTable ? "link" : "drag";

  // The canvas owns input while it is open.
  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  return (
    <div className="walkin" data-cursor={cursor} data-looking={looking ? "true" : undefined}>
      <Canvas
        className="walkin__canvas"
        frameloop="demand"
        dpr={[1, Math.min(dpr, 2)]}
        performance={{ min: 0.6 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ fov: 56, near: 0.05, far: 160 }}
        onCreated={({ gl }) => {
          gl.toneMapping = evening ? ACESFilmicToneMapping : AgXToneMapping;
          gl.toneMappingExposure = evening ? 0.98 : 0.9;
        }}
        aria-hidden="true"
      >
        <color attach="background" args={[SKY]} />
        {/* Frames only arrive while something moves, so the frame rate is
            measured during the walk-in, when they come back to back. */}
        {props.phase === "walking" && (
          <PerformanceMonitor
            ms={250}
            iterations={8}
            bounds={() => [24, 50]}
            onDecline={() => setDpr((value) => Math.max(1, value - 0.25))}
            onIncline={() => setDpr((value) => Math.min(2, value + 0.25))}
            onFallback={props.onStruggling}
            flipflops={2}
          />
        )}
        <AdaptiveDpr />
        {evening ? <EveningLight /> : <RoomLight />}
        <Suspense fallback={null}>
          <Room {...props} url={url} onPointing={setOverTable} onLooking={setLooking} />
        </Suspense>
      </Canvas>
      <Loading />
    </div>
  );
}
