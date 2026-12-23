// Ownership: Member 1 (project owner) — UI/UX.
//
// What you see outside the evening model: the road, the lake shore and the
// far side of the street.
import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Vector3,
  type Material,
  type MeshStandardMaterial,
  type Texture,
} from "three";

/** The lake starts here; the road and the lawn stop. */
const SHORE_X = -9.3;

/** The photo of the far shore is wrapped on a circle round this point. */
const PHOTO = { x: -4, radius: 34, bottom: -1, top: 49 };

/** Plain block buildings and trees. The dusk photo stands in for them. */
const REPLACED = ["Street |", "Far shore |", "Roadside leaf", "Roadside trunks"];
const ON_LAND = ["Road", "Street furniture", "Pale limestone"];

const TINTS: Record<string, [number, number, number]> = {
  "Roadside lawn": [0.3, 0.36, 0.42],
  "Road | limestone pavement": [0.72, 0.72, 0.8],
};
/** Bulbs that came out plain white, turned down until their warm colour shows. */
const BULBS: Record<string, number> = {
  "Festoon bulb | warm glow": 1.1,
  "Streetlight | opal": 1.1,
};

/** Meshes made here rather than loaded, so the room can clean them up. */
export const ADDED = ["StreetBackdrop", "WaterByTheRoad", "ShoreWall"];

const startsWithAny = (name: string, starts: string[]) => starts.some((start) => name.startsWith(start));

export const isReplaced = (material: Material) => startsWithAny(material.name, REPLACED);

export function finishStreet(material: MeshStandardMaterial) {
  const tint = TINTS[material.name];
  if (tint) material.color.setRGB(...tint);
  const glow = BULBS[material.name];
  if (glow) {
    material.emissiveIntensity = glow;
    material.emissive.set("#ffb45e");
    material.color.setScalar(0.12);
  }
  if (!startsWithAny(material.name, ON_LAND)) return;
  material.customProgramCacheKey = () => "evening-land";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying float vAcross;\n${shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  vAcross = (modelMatrix * vec4(transformed, 1.0)).x;",
    )}`;
    shader.fragmentShader = `varying float vAcross;\n${shader.fragmentShader.replace(
      "#include <clipping_planes_fragment>",
      `if (vAcross < ${SHORE_X.toFixed(2)}) discard;\n#include <clipping_planes_fragment>`,
    )}`;
  };
}

/** Carries the photo on from the end of the lake, round behind the street. */
export function streetBackdrop(photo: MeshBasicMaterial): Mesh {
  const height = PHOTO.top - PHOTO.bottom;
  const geometry = new CylinderGeometry(PHOTO.radius, PHOTO.radius, height, 48, 1, true, 0.1, 1.6);
  const material = photo.clone();
  material.side = BackSide;
  const backdrop = new Mesh(geometry, material);
  backdrop.name = "StreetBackdrop";
  backdrop.position.set(PHOTO.x, PHOTO.bottom + height / 2, 0);
  return backdrop;
}

/** The model has no water where the road used to cross the lake. This fills it in. */
export function waterByTheRoad(lake: MeshStandardMaterial): Mesh {
  const [west, near, far] = [-17, 5.9, 41];
  const material = lake.clone();
  material.vertexColors = false;
  material.color.setRGB(0.02, 0.06, 0.13);
  const water = new Mesh(new PlaneGeometry(SHORE_X - west, far - near).rotateX(-Math.PI / 2), material);
  water.name = "WaterByTheRoad";
  water.position.set((west + SHORE_X) / 2, -0.06, (near + far) / 2);
  return water;
}

/** A low stone edge where the street meets the lake. */
export function shoreWall(): Mesh {
  const wall = new Mesh(new BoxGeometry(0.35, 0.6, 35.2), new MeshBasicMaterial({ color: "#34333a" }));
  wall.name = "ShoreWall";
  wall.position.set(SHORE_X, -0.12, 23.4);
  return wall;
}

/** A soft glow round every bulb in a merged mesh, drawn in one go. */
export function outdoorGlow(bulbs: Mesh, texture: Texture): Points {
  const position = bulbs.geometry.getAttribute("position");
  const centres: Vector3[] = [];
  const corner = new Vector3();
  const isStreet = (bulbs.material as Material).name.startsWith("Streetlight");
  for (let i = 0; i < position.count; i++) {
    corner.fromBufferAttribute(position, i).applyMatrix4(bulbs.matrixWorld);
    if (!centres.some((centre) => centre.distanceTo(corner) < 0.3)) centres.push(corner.clone());
  }
  const material = new PointsMaterial({
    map: texture,
    color: "#ff9d49",
    size: isStreet ? 6 : 1.5,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0.95,
  });
  return new Points(new BufferGeometry().setFromPoints(centres), material);
}
