// Ownership: Member 1 (project owner) — UI/UX.
//
// Finishing touches for the evening model (lakeside-evening.glb).
//
// Its lighting is baked into the vertex colours and its parts are merged by
// material, so two things have to happen after it loads:
//   split    each table top, flame and candle is cut out of the merged mesh,
//            so a taken table can go dark on its own
//   finish   the shine on the wood, the lake, the glasses and the velvet,
//            which a .glb file can't carry
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CubeCamera,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  PointLight,
  Points,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLCubeRenderTarget,
  type Material,
  type Object3D,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from "three";

import { ADDED, finishStreet, isReplaced, outdoorGlow, shoreWall, streetBackdrop, waterByTheRoad } from "./eveningStreet";
import type { PlanTable } from "./roomLayout";

const CANDLE_HEIGHT = 1.02;
const PENDANTS = [1.64, 3.15, 4.65, 6.1].map((x) => new Vector3(x, 2.72, -3.02));
const OVEN = new Vector3(-1.95, 1.65, -4.86);

const HALO = { color: "#ff9d49", opacity: 0.52, candle: 0.38, pendant: 1.46, oven: 0.83 };
/** The red seats come out too bright, so pull them back to a deep oxblood. */
const OXBLOOD = [0.46, 1.05, 1.1] as const;
const VELVET = { olive: "#8c9162", oxblood: "#7d4433" };

/** One candle. `strength` is 0 when it is out, 1 when lit, more when it blazes. */
export class Candle {
  private value = 1;
  private readonly flame: Mesh | null;
  private readonly wax: Mesh | null;
  private readonly halo: Sprite;
  private readonly glints: number[];
  private readonly index: number;
  private readonly flameGlow: number;
  private readonly waxGlow: number;

  constructor(flame: Mesh | null, wax: Mesh | null, halo: Sprite, glints: number[], index: number) {
    this.flame = flame;
    this.wax = wax;
    this.halo = halo;
    this.glints = glints;
    this.index = index;
    this.flameGlow = flame ? (flame.material as MeshStandardMaterial).emissiveIntensity : 0;
    this.waxGlow = wax ? (wax.material as MeshStandardMaterial).emissiveIntensity : 0;
  }

  get strength() {
    return this.value;
  }

  set strength(value: number) {
    this.value = value;
    if (this.flame) {
      this.flame.visible = value > 0.02;
      (this.flame.material as MeshStandardMaterial).emissiveIntensity = this.flameGlow * value;
    }
    if (this.wax) {
      const wax = this.wax.material as MeshStandardMaterial;
      wax.emissiveIntensity = this.waxGlow * value;
      // The candlelight is baked into the wax as well, so darken it when the flame is out.
      wax.color.setScalar(0.3 + 0.7 * Math.min(1, value));
    }
    this.halo.visible = value > 0.02;
    this.halo.material.opacity = Math.min(1, HALO.opacity * value);
    this.halo.scale.setScalar(HALO.candle * Math.max(1, value));
    this.glints[this.index] = Math.min(1.2, value);
  }
}

export type EveningRoom = {
  tops: Map<string, MeshStandardMaterial>;
  candles: Map<string, Candle>;
  /** Lights up the chosen table once it is booked. */
  bookedLight: PointLight;
  dispose: () => void;
};

// ------------------------------------------------------------ Splitting
type Cut = { from: number; to: number; reach: (table: PlanTable) => number };

const TABLE_TOP: Cut = { from: 0.76, to: 0.94, reach: (table) => Math.max(table.width, table.depth) / 2 + 0.06 };
const CANDLE: Cut = { from: 0.88, to: 1.2, reach: () => 0.2 };

/** Shares the vertices with the merged mesh and draws only the given triangles. */
function withTriangles(source: BufferGeometry, triangles: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(triangles);
  return geometry;
}

/** Cut the pieces that belong to a table out of a merged mesh. */
function splitByTable(mesh: Mesh, tables: PlanTable[], cut: Cut): Map<string, Mesh> {
  const parts = new Map<string, Mesh>();
  const { index } = mesh.geometry;
  const position = mesh.geometry.getAttribute("position");
  if (!index || !mesh.parent) return parts;

  const rest: number[] = [];
  const byTable = new Map<string, number[]>();
  const corner = new Vector3();
  const centre = new Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    centre.set(0, 0, 0);
    for (const vertex of triangle) centre.add(corner.fromBufferAttribute(position, vertex).applyMatrix4(mesh.matrixWorld));
    centre.divideScalar(3);
    const inHeight = centre.y > cut.from && centre.y < cut.to;
    const table = inHeight ? tables.find((t) => Math.hypot(centre.x - t.x, centre.z + t.y) < cut.reach(t)) : undefined;
    if (!table) {
      rest.push(...triangle);
      continue;
    }
    const list = byTable.get(table.tableNumber) ?? [];
    list.push(...triangle);
    byTable.set(table.tableNumber, list);
  }

  for (const [tableNumber, triangles] of byTable) {
    const part = mesh.clone(false);
    part.name = `${mesh.name}_${tableNumber}`;
    part.geometry = withTriangles(mesh.geometry, triangles);
    part.material = (mesh.material as Material).clone();
    mesh.parent.add(part);
    parts.set(tableNumber, part);
  }
  mesh.geometry = withTriangles(mesh.geometry, rest);
  return parts;
}

// ------------------------------------------------------------ Finishes
const WORLD_POSITION = `#include <worldpos_vertex>
  vRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;`;

/** Candles, pendants and the oven glint on polished wood and stone. */
function polish(material: MeshStandardMaterial, lamps: Vector3[], glints: number[]) {
  const list = lamps.map((lamp) => `vec3(${lamp.toArray().map((n) => n.toFixed(3)).join(", ")})`).join(", ");
  const candles = glints.length;
  material.roughness = Math.min(material.roughness, 0.65);
  material.customProgramCacheKey = () => "evening-wood";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.candleLit = { value: glints };
    shader.vertexShader = `varying vec3 vRoom;\n${shader.vertexShader.replace("#include <worldpos_vertex>", WORLD_POSITION)}`;
    shader.fragmentShader = `uniform float candleLit[${candles}];\nvarying vec3 vRoom;\n${shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec3 bounce = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
      vec3 lamps[${lamps.length}] = vec3[${lamps.length}](${list});
      for (int i = 0; i < ${lamps.length}; i++) {
        vec3 toLamp = lamps[i] - vRoom;
        float shine = pow(max(0.0, dot(bounce, normalize(toLamp))), i < ${candles} ? 105.0 : 58.0);
        float strength = 1.0;
        if (i < ${candles}) strength = candleLit[i] * (vRoom.y < 0.72 ? 0.1 : 1.0);
        outgoingLight += vec3(1.0, 0.485, 0.17) * strength * shine * (0.57 / (0.39 + dot(toLamp, toLamp)));
      }
      #include <opaque_fragment>`,
    )}`;
  };
}

/** The lake mirrors the far shore, broken up by small ripples. */
function ripple(material: MeshStandardMaterial, shore: Texture | null) {
  material.customProgramCacheKey = () => "evening-lake";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.shore = { value: shore };
    shader.vertexShader = `varying vec3 vRoom;\n${shader.vertexShader.replace("#include <worldpos_vertex>", WORLD_POSITION)}`;
    shader.fragmentShader = `uniform sampler2D shore;\nvarying vec3 vRoom;\n${shader.fragmentShader
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        float wave = sin(vRoom.x * 25.0 + 2.0 * sin(vRoom.z * 5.0)) + 0.47 * sin(vRoom.z * 8.0 + vRoom.x * 44.0);
        normal = normalize(normal + vec3(0.074 * wave, 0.026 * sin(vRoom.x * 27.0), 0.0));`,
      )
      .replace(
        "#include <opaque_fragment>",
        `vec3 ray = normalize(vRoom - cameraPosition);
        float along = atan(-ray.z, -ray.x) / 3.3615 + 0.5;
        float row = 0.563 + min(0.425, -ray.y * 1.54);
        vec3 mirrored = texture2D(shore, vec2(clamp(along + wave * 0.001, 0.002, 0.998), row + 0.003 * wave)).rgb;
        outgoingLight = outgoingLight * 0.14 + mirrored * 0.92;
        #include <opaque_fragment>`,
      )}`;
  };
}

/** Wine glasses: nearly clear in the middle, bright at the rim. */
function rimLight(material: MeshStandardMaterial) {
  material.customProgramCacheKey = () => "evening-glass";
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
      outgoingLight += vec3(0.78, 0.63, 0.43) * rim;
      diffuseColor.a = 0.105 + rim * 0.61;
      #include <opaque_fragment>`,
    );
  };
}

/** Wrap the photo of the far shore round the lake and fade it into the night sky. */
function wrapShore(material: MeshBasicMaterial) {
  material.toneMapped = false;
  material.customProgramCacheKey = () => "evening-shore";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vRoom;\n${shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  vRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;",
    )}`;
    shader.fragmentShader = `varying vec3 vRoom;\n${shader.fragmentShader.replace(
      "#include <map_fragment>",
      `float along = atan(-vRoom.z, -vRoom.x - 4.0) / 3.361504 + 0.5;
      float row = clamp(0.559 - vRoom.y / 32.8, 0.003, 0.999);
      vec3 view = texture2D(map, vec2(clamp(abs(along), 0.001, 0.999), row)).rgb;
      // Behind the street the photo has run out: carry on with another stretch of it, blended in among the trees.
      vec3 street = texture2D(map, vec2(clamp(along + 0.63, 0.001, 0.999), row)).rgb;
      view = mix(street, view, smoothstep(-0.02, 0.0, along));
      float night = smoothstep(5.0, 16.0, vRoom.y);
      diffuseColor.rgb *= mix(view, vec3(0.012, 0.029, 0.079), night);`,
    )}`;
  };
}

function velvet(source: MeshStandardMaterial): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial();
  MeshStandardMaterial.prototype.copy.call(material, source);
  const olive = source.name.startsWith("Olive");
  if (olive) material.color.setRGB(1.08, 1.13, 1.12);
  else material.color.setRGB(...OXBLOOD);
  material.sheen = 0.64;
  material.sheenRoughness = 0.57;
  material.sheenColor = new Color(olive ? VELVET.olive : VELVET.oxblood);
  return material;
}

function finish(source: Material, shore: Texture | null, lamps: Vector3[], glints: number[]): Material {
  const { name } = source;
  if (name.includes("velvet") && !name.startsWith("Welt")) return velvet(source as MeshStandardMaterial);

  const material = source.clone() as MeshStandardMaterial;
  if (material.map) material.map.anisotropy = 4;
  if (name.startsWith("Panorama")) {
    wrapShore(material as unknown as MeshBasicMaterial);
    return material;
  }
  if (name.startsWith("Sunset")) {
    material.toneMapped = false;
    return material;
  }
  if (name === "Welt | Oxblood velvet") material.color.setRGB(...OXBLOOD);
  if (name.startsWith("Oak ")) material.color.setRGB(0.91, 1, 1.05);
  if (name === "Smoked walnut") material.color.setRGB(0.83, 1.17, 1.29);
  if (name.startsWith("Oak ") || name === "Smoked walnut" || name === "Dark terrazzo") polish(material, lamps, glints);
  finishStreet(material);
  if (name.startsWith("Lake |")) ripple(material, shore);
  if (name.startsWith("Crystal")) rimLight(material);
  if (material.metalness > 0.45) material.envMapIntensity = 1.7;
  if (name.startsWith("Spirits")) {
    material.metalness = 0.35;
    material.roughness = 0.13;
    material.envMapIntensity = 1.48;
  }
  if (material.transparent) {
    material.depthWrite = false;
    material.envMapIntensity = 2.7;
  }
  return material;
}

function haloTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255, 255, 255, 0.72)");
    gradient.addColorStop(0.14, "rgba(255, 255, 255, 0.34)");
    gradient.addColorStop(0.32, "rgba(255, 255, 255, 0.145)");
    gradient.addColorStop(0.64, "rgba(255, 255, 255, 0.046)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
}

// ------------------------------------------------------------ The room
export function dressEveningRoom(scene: Object3D, tables: PlanTable[]): EveningRoom {
  scene.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  scene.traverse((child) => {
    if (child instanceof Mesh) meshes.push(child);
  });
  const named = (name: string) => meshes.find((mesh) => (mesh.material as Material).name === name);
  const cutOut = (name: string, cut: Cut) => {
    const mesh = named(name);
    return mesh ? splitByTable(mesh, tables, cut) : new Map<string, Mesh>();
  };
  const tops = cutOut("Smoked walnut", TABLE_TOP);
  const flames = cutOut("Flame | heart", CANDLE);
  const wax = cutOut("Wax | beeswax", CANDLE);

  for (const mesh of meshes) mesh.visible = !isReplaced(mesh.material as Material);
  const farShore = named("Panorama | Colombo dusk");
  const shore = (farShore?.material as MeshBasicMaterial | undefined)?.map ?? null;
  if (farShore) {
    const backdrop = streetBackdrop(farShore.material as MeshBasicMaterial);
    scene.add(backdrop);
    meshes.push(backdrop);
  }
  const lake = named("Lake | blue rippled water");
  if (lake) {
    const water = waterByTheRoad(lake.material as MeshStandardMaterial);
    const wall = shoreWall();
    scene.add(water, wall);
    meshes.push(water, wall);
  }

  const lamps = [...tables.map((table) => new Vector3(table.x, CANDLE_HEIGHT, -table.y)), ...PENDANTS, OVEN];
  const glints = tables.map(() => 1);
  for (const mesh of [...meshes, ...tops.values(), ...flames.values(), ...wax.values()]) {
    mesh.material = finish(mesh.material as Material, shore, lamps, glints);
  }

  const glow = haloTexture();
  const addHalo = (position: Vector3, size: number) => {
    const halo = new Sprite(
      new SpriteMaterial({
        map: glow,
        color: HALO.color,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        opacity: HALO.opacity,
      }),
    );
    halo.position.copy(position);
    halo.scale.setScalar(size);
    scene.add(halo);
    return halo;
  };
  const candles = new Map<string, Candle>();
  tables.forEach((table, i) => {
    const { tableNumber } = table;
    const halo = addHalo(lamps[i], HALO.candle);
    candles.set(tableNumber, new Candle(flames.get(tableNumber) ?? null, wax.get(tableNumber) ?? null, halo, glints, i));
  });
  // In front of the shades, so the glow isn't hidden inside them.
  for (const pendant of PENDANTS) addHalo(pendant.clone().setZ(pendant.z + 0.256), HALO.pendant);
  addHalo(OVEN, HALO.oven);

  const bulbs = ["Festoon bulb | warm glow", "Streetlight | opal"].map(named).filter((mesh) => mesh !== undefined);
  for (const bulb of bulbs) scene.add(outdoorGlow(bulb, glow));

  // The back wall stops just short of the ceiling and the sky showed through as a blue line.
  const trim = new Mesh(new BoxGeometry(13.4, 0.45, 0.03), new MeshBasicMaterial({ color: "#120806" }));
  trim.position.set(0, 3.52, -4.67);
  scene.add(trim);

  const bookedLight = new PointLight(HALO.color, 0, 2.6, 2);
  scene.add(bookedLight);

  return {
    tops: new Map([...tops].map(([tableNumber, mesh]) => [tableNumber, mesh.material as MeshStandardMaterial])),
    candles,
    bookedLight,
    dispose: () => {
      glow.dispose();
      trim.geometry.dispose();
      for (const mesh of meshes) if (ADDED.includes(mesh.name)) mesh.geometry.dispose();
      for (const child of scene.children) if (child instanceof Points) child.geometry.dispose();
      scene.traverse((child) => {
        if (child instanceof Mesh || child instanceof Sprite || child instanceof Points) (child.material as Material).dispose();
      });
    },
  };
}

/** Photograph the finished room once, so brass and glass reflect it. Returns the clean-up. */
export function reflectRoom(gl: WebGLRenderer, scene: Scene): () => void {
  const target = new WebGLCubeRenderTarget(256, { type: HalfFloatType });
  const camera = new CubeCamera(0.07, 135, target);
  camera.position.set(-0.35, 1.56, 0.6);
  camera.update(gl, scene);
  const generator = new PMREMGenerator(gl);
  const reflections = generator.fromCubemap(target.texture);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.64;
  target.dispose();
  generator.dispose();
  return () => {
    scene.environment = null;
    reflections.dispose();
  };
}
