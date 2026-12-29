import * as THREE from "three";
import { TOWN_AT, TOWN_QUAY, TOWN_Y } from "@/components/three/beiraMar";
import * as costaNova from "@/components/three/costaNova";
import * as farol from "@/components/three/farol";
import { ISLET_Y, ISLETS, isletOutline, isletY } from "@/components/three/islets";
import * as salinas from "@/components/three/salinas";
import * as universidade from "@/components/three/universidade";
import { SEABED } from "@/lib/islandGround";
import { PORTS } from "@/lib/ports";
import { quayCorners } from "@/lib/scenery";

/**
 * How far every bit of water is from the nearest shore, as a small texture
 * worked out once from the islands' own outlines. The water shader reads it
 * for its shallows and for the foam that laps at the banks.
 */

type V2 = [number, number];

/** Half the side of the square it covers, and the distance it saturates at. */
export const SHORE_HALF = 62;
export const SHORE_RANGE = 7;
const SIZE = 256;

/** Quay level of the landmark islands. */
const PORT_Y = 0.64;

/** Where a sloping island meets the water, going round it. */
function beach(outline: (a: number) => number, height: (x: number, z: number) => number, level: number): V2[] {
  return Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    let r = outline(a);
    while (r > 1 && height(c * r, s * r) < -level) r -= 0.05;
    return [c * r, s * r];
  });
}

/** A quay's foot leans out by 6% on its way down to the seabed. */
const quayside = (corners: V2[], level: number) => corners.map(([x, z]): V2 => [x * (1 + (0.06 * level) / -SEABED), z * (1 + (0.06 * level) / -SEABED)]);

const PORT_SHORES: Record<(typeof PORTS)[number]["id"], () => V2[]> = {
  about: () => quayside(quayCorners(1), PORT_Y),
  experience: () => quayside(quayCorners(4), PORT_Y),
  publications: () => quayside(quayCorners(7), PORT_Y),
  projects: () => beach(costaNova.outline, costaNova.groundY, PORT_Y),
  skills: () => beach(salinas.outline, salinas.groundY, PORT_Y),
  education: () => beach(universidade.outline, universidade.groundY, PORT_Y),
  contact: () => beach(farol.outline, farol.groundY, PORT_Y),
};

function place(points: V2[], x: number, z: number, rotY: number): V2[] {
  const [c, s] = [Math.cos(rotY), Math.sin(rotY)];
  return points.map(([px, pz]) => [x + px * c + pz * s, z - px * s + pz * c]);
}

function shores(): V2[][] {
  return [
    place(quayside(TOWN_QUAY, TOWN_Y), TOWN_AT[0], TOWN_AT[2], 0),
    ...PORTS.map((p) => place(PORT_SHORES[p.id](), p.landmarkPos.x, p.landmarkPos.z, p.faceIn)),
    ...ISLETS.map((at, i) => place(beach(isletOutline(i), (x, z) => isletY(i, x, z), ISLET_Y), at.x, at.z, at.rotY)),
  ];
}

let texture: THREE.DataTexture | null = null;

export function shoreTexture() {
  if (texture) return texture;
  const data = new Uint8Array(SIZE * SIZE).fill(255);
  const cell = (2 * SHORE_HALF) / SIZE;
  const toCell = (v: number) => Math.min(SIZE - 1, Math.max(0, Math.round((v + SHORE_HALF) / cell - 0.5)));
  for (const shore of shores()) {
    const n = shore.length;
    const xs = shore.map((p) => p[0]);
    const zs = shore.map((p) => p[1]);
    const ex = xs.map((x, k) => xs[(k + 1) % n] - x);
    const ez = zs.map((z, k) => zs[(k + 1) % n] - z);
    const inv = ex.map((x, k) => 1 / (x * x + ez[k] * ez[k]));
    const [i0, i1] = [toCell(Math.min(...xs) - SHORE_RANGE), toCell(Math.max(...xs) + SHORE_RANGE)];
    const [j0, j1] = [toCell(Math.min(...zs) - SHORE_RANGE), toCell(Math.max(...zs) + SHORE_RANGE)];
    for (let j = j0; j <= j1; j++) {
      const z = (j + 0.5) * cell - SHORE_HALF;
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * cell - SHORE_HALF;
        let best = Infinity;
        let inside = false;
        for (let k = 0; k < n; k++) {
          const dx = x - xs[k];
          const dz = z - zs[k];
          const t = Math.min(1, Math.max(0, (dx * ex[k] + dz * ez[k]) * inv[k]));
          const px = dx - ex[k] * t;
          const pz = dz - ez[k] * t;
          const d = px * px + pz * pz;
          if (d < best) best = d;
          if (dz < 0 !== dz < ez[k] && dx < (ex[k] * dz) / ez[k]) inside = !inside;
        }
        const v = inside ? 0 : Math.min(255, (Math.sqrt(best) / SHORE_RANGE) * 255);
        if (v < data[j * SIZE + i]) data[j * SIZE + i] = v;
      }
    }
  }
  texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
