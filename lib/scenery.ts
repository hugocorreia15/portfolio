import * as THREE from "three";
import type { Foliage } from "@/lib/foliage";
import { STONE } from "@/lib/houseParts";
import { SEABED } from "@/lib/islandGround";
import { MeshBuilder } from "@/lib/meshBuilder";

/** Trees, rocks, people and quays for the hand-modelled islands. */

type V3 = [number, number, number];
const { lerp } = THREE.MathUtils;

/** A round bar between two points: limbs, poles, ironwork. */
export function strut(b: MeshBuilder, from: V3, to: V3, r0: number, r1: number, color: string, segs = 6) {
  const a = new THREE.Vector3(...from);
  const dir = new THREE.Vector3(...to).sub(a);
  const g = new THREE.CylinderGeometry(r1, r0, dir.length(), segs);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  b.add(g.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2), color);
}

/** Flat-shaded copy: every facet of a tin roof or a parasol catches its own light. */
export function facet(g: THREE.BufferGeometry) {
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

export const ball = (b: MeshBuilder, [x, y, z]: V3, r: number, color: string, detail = 0, sy = 1) =>
  b.add(new THREE.IcosahedronGeometry(r, detail).scale(1, sy, 1).translate(x, y, z), color);

// ── plants ──────────────────────────────────────────────────────────────────

const palmLean = (k: number) => 0.32 * k * k;

export function palmTrunk(b: MeshBuilder, [x, y, z]: V3, h: number, side: number) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const r = lerp(0.17, 0.11, k);
    // each ring flares a little over the next: the scars of old fronds
    const g = new THREE.CylinderGeometry(r * 1.16, r * 0.94, h / n + 0.01, 8, 1, true);
    g.translate(x + palmLean(k) * side, y + (i + 0.5) * (h / n) - 0.05, z);
    b.add(g, i % 2 ? "#8b7355" : "#7a6347");
  }
}

const PALM_DARK = new THREE.Color("#3f6b34");
const PALM_LIGHT = new THREE.Color("#7fa04c");
const PALM_DRY = new THREE.Color("#a08d55");

export function palmCrown(f: Foliage, rnd: () => number, [x, y, z]: V3, h: number, side: number) {
  const cx = x + palmLean(1) * side;
  const cy = y + h - 0.05;
  const count = 20;
  for (let i = 0; i < count; i++) {
    const a = i * 2.399 + rnd() * 0.3;
    const old = i / count; // later fronds are older and hang lower
    const len = 1.0 + rnd() * 0.28;
    const lift = lerp(1.15, -0.25, old);
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const rib = (t: number): V3 => [
      cx + dx * len * t * lerp(0.75, 1, old),
      cy + len * (lift * t - 1.05 * t * t),
      z + dz * len * t * lerp(0.75, 1, old),
    ];
    const dry = old > 0.86;
    const tone = dry ? PALM_DRY : PALM_DARK;
    const leaves = 11;
    for (let k = 1; k <= leaves; k++) {
      const t = k / leaves;
      const p0 = rib(t - 0.07);
      const p1 = rib(t);
      const reach = 0.36 * Math.sin(Math.PI * (0.16 + t * 0.8));
      for (const s of [-1, 1]) {
        const e = rib(Math.min(t + 0.16, 1.12));
        const tip: V3 = [e[0] - dz * s * reach, e[1] - reach * 0.45, e[2] + dx * s * reach];
        f.tri([p0, p1, tip], [tone, tone, dry ? PALM_DRY : PALM_LIGHT], [t * 0.5, t * 0.5, t], [dx * 0.35, 0.87, dz * 0.35]);
      }
    }
  }
}

/** Move every corner by a hash of where it is, so shared corners stay together. */
function crumple(g: THREE.BufferGeometry, seed: number, amount: number, scale: V3) {
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k);
    const h = Math.sin(Math.round(v.x * 99) * 1.3 + Math.round(v.y * 99) * 2.1 + Math.round(v.z * 99) * 3.7 + seed);
    v.multiplyScalar(1 + h * amount);
    pos.setXYZ(k, v.x * scale[0], v.y * scale[1], v.z * scale[2]);
  }
  return g;
}

const LEAVES = ["#4f7534", "#5b833b", "#466a30"];

/** A leafy tree: a forked trunk under a few lumps of canopy. */
export function leafTree(b: MeshBuilder, [x, y, z]: V3, h: number, seed: number, tones = LEAVES) {
  const fork: V3 = [x, y + h * 0.42, z];
  strut(b, [x, y - 0.05, z], fork, h * 0.045, h * 0.03, "#6f5a42", 7);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + seed;
    const top = i === 4;
    const c: V3 = top
      ? [x, y + h * 0.84, z]
      : [x + Math.cos(a) * h * 0.17, y + h * (0.62 + 0.05 * (i % 2)), z + Math.sin(a) * h * 0.17];
    if (!top) strut(b, fork, c, h * 0.022, h * 0.012, "#6f5a42", 5);
    const g = crumple(new THREE.IcosahedronGeometry(h * (top ? 0.19 : 0.21), 1), seed + i, 0.09, [1, 0.85, 1]);
    g.computeVertexNormals();
    b.add(g.translate(...c), tones[i % tones.length]);
  }
}

export function cypress(b: MeshBuilder, [x, y, z]: V3, h: number, seed: number) {
  const profile = [[0.001, 1], [0.05, 0.84], [0.095, 0.55], [0.11, 0.3], [0.085, 0.1], [0.02, 0.05]].map(
    ([r, k]) => new THREE.Vector2(r * h, k * h)
  );
  const g = crumple(new THREE.LatheGeometry(profile.reverse(), 9), seed, 0.03, [1, 1, 1]);
  g.computeVertexNormals();
  b.add(g.translate(x, y, z), "#3d5f36");
  strut(b, [x, y - 0.05, z], [x, y + h * 0.1, z], 0.05, 0.05, "#5f4b36", 5);
}

export const GREYS = ["#8f8a80", "#a29c90", "#7b766d", "#b0a999"];

export function rock(b: MeshBuilder, at: V3, s: number, seed: number, turn: number, color: string) {
  const g = crumple(new THREE.IcosahedronGeometry(s, 0), seed, 0.2, [1.15, 0.78, 1]);
  g.rotateY(turn);
  g.computeVertexNormals();
  b.add(g.translate(...at), color);
}

// ── people ──────────────────────────────────────────────────────────────────

export interface PersonLook {
  top: string;
  legs: string;
  hair?: string;
  /** a long skirt or cape falling from `cape` colour */
  cape?: string;
  /** right arm raised, holding something */
  reach?: boolean;
  sit?: boolean;
}

/** Someone about a door's height, facing +z. */
export function person(b: MeshBuilder, at: V3, rotY: number, look: PersonLook) {
  const skin = "#c08a68";
  const lift = look.sit ? -0.2 : 0;
  b.at([at[0], at[1] + lift, at[2]], () => {
    for (const k of [-1, 1]) {
      const hip: V3 = [k * 0.05, 0.47, 0];
      const knee: V3 = look.sit ? [k * 0.06, 0.46, 0.22] : [k * 0.055, 0.24, k * 0.03];
      const foot: V3 = look.sit ? [k * 0.06, 0.22, 0.24] : [k * 0.055, 0, k * 0.05];
      strut(b, hip, knee, 0.058, 0.048, look.legs, 5);
      strut(b, knee, foot, 0.045, 0.036, look.legs, 5);
      const up = look.reach && k > 0;
      const elbow: V3 = up ? [0.2, 0.88, 0.06] : [k * 0.155, 0.6, 0.02];
      strut(b, [k * 0.11, 0.77, 0], elbow, 0.035, 0.028, look.top, 5);
      strut(b, elbow, up ? [0.2, 1.06, 0.12] : [k * 0.13, 0.46, 0.1], 0.026, 0.02, skin, 5);
    }
    strut(b, [0, 0.44, 0], [0, 0.82, 0], 0.085, 0.105, look.top, 7);
    if (look.cape) strut(b, [0, 0.1, -0.02], [0, 0.8, -0.01], 0.17, 0.11, look.cape, 8);
    ball(b, [0, 0.94, 0.01], 0.075, skin, 1);
    ball(b, [0, 0.965, -0.015], 0.078, look.hair ?? "#3a2a20", 1);
  }, rotY);
}

// ── town quays ──────────────────────────────────────────────────────────────

/** Corners of a dressed-stone quay: a many-sided block, no two sides alike. */
export function quayCorners(seed: number, sides = 12): Array<[number, number]> {
  return Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    // the two corners either side of the pier stay put
    const front = Math.abs(a - Math.PI / 2) < Math.PI / sides + 0.01;
    const r = front ? 7.42 : 7.38 + 0.3 * Math.sin(i * 2.7 + seed);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

const PAVING = 0.3;

/** The paved top and the ashlar wall of a quay; its kerb goes into `solid`. */
export function quay(solid: MeshBuilder, corners: Array<[number, number]>) {
  const top = new MeshBuilder(PAVING);
  const wall = new MeshBuilder();
  top.poly([...corners].reverse().map(([x, z]): V3 => [x, 0, z]), "#ffffff");
  let run = 0;
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % corners.length];
    const len = Math.hypot(bx - ax, bz - az);
    const [u0, u1] = [run / 1.4, (run + len) / 1.4];
    // battered: the wall leans out toward its foot
    const f = 1.06;
    wall.poly(
      [[bx * f, SEABED, bz * f], [ax * f, SEABED, az * f], [ax, 0, az], [bx, 0, bz]],
      "#ffffff",
      [[u1, -2], [u0, -2], [u0, 0], [u1, 0]]
    );
    run += len;
    const k = 0.955;
    const y = 0.05;
    solid.poly([[bx * 1.008, y, bz * 1.008], [ax * 1.008, y, az * 1.008], [ax * k, y, az * k], [bx * k, y, bz * k]], STONE);
    solid.poly([[bx * 1.008, -0.12, bz * 1.008], [ax * 1.008, -0.12, az * 1.008], [ax * 1.008, y, az * 1.008], [bx * 1.008, y, bz * 1.008]], STONE);
    solid.poly([[ax * k, 0, az * k], [bx * k, 0, bz * k], [bx * k, y, bz * k], [ax * k, y, az * k]], STONE);
  });
  return { top: top.build(), wall: wall.build() };
}

/** A cast-iron mooring bollard. */
export function bollard(b: MeshBuilder, x: number, z: number) {
  strut(b, [x, 0, z], [x, 0.26, z], 0.09, 0.065, "#2b3033", 8);
  strut(b, [x, 0.26, z], [x, 0.33, z], 0.1, 0.085, "#2b3033", 8);
}
