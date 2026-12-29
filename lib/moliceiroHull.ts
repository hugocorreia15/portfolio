import * as THREE from "three";
import type { MeshBuilder } from "@/lib/meshBuilder";

/**
 * The lines of a moliceiro, seen from the side: the keel sweeping up into the
 * hooked prow, and the gunwale that meets it at the beak. Every section of the
 * hull (and everything painted on it) is measured between those two curves:
 * `s` runs from the sternpost (0) to the tip of the prow (13), `v` from the
 * keel (0) up to the gunwale (1). x points to the bow, y = 0 is the waterline.
 */

type V2 = [number, number];
type V3 = [number, number, number];

// [keel x, y, gunwale x, y, half beam]
const LINES: Array<[number, number, number, number, number]> = [
  [-3.62, 1.06, -3.42, 1.26, 0.045],
  [-3.6, 0.5, -2.98, 0.9, 0.2],
  [-3.22, 0.02, -2.42, 0.61, 0.4],
  [-2.2, -0.18, -1.6, 0.44, 0.55],
  [-0.8, -0.24, -0.5, 0.36, 0.62],
  [0.8, -0.23, 0.65, 0.37, 0.61],
  [2.1, -0.12, 1.5, 0.48, 0.49],
  [3.0, 0.2, 2.06, 0.74, 0.3],
  [3.56, 0.76, 2.42, 1.14, 0.13],
  [3.86, 1.44, 2.76, 1.64, 0.07],
  [3.82, 2.12, 2.99, 2.1, 0.06],
  [3.45, 2.6, 2.98, 2.4, 0.055],
  [2.95, 2.79, 2.8, 2.58, 0.05],
  [2.42, 2.7, 2.42, 2.6, 0.035],
];
export const TIP = LINES.length - 1;

/** Catmull-Rom through one column of the table. */
function along(s: number, k: number) {
  const i = Math.min(TIP - 1, Math.max(0, Math.floor(s)));
  const t = s - i;
  const at = (j: number) => LINES[Math.min(TIP, Math.max(0, j))][k];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

/** A point of the side elevation. */
export function hullAt(s: number, v: number): V2 {
  return [along(s, 0) * (1 - v) + along(s, 2) * v, along(s, 1) * (1 - v) + along(s, 3) * v];
}
export const beamAt = (s: number) => Math.max(0.03, along(s, 4));

// cross-section, keel to gunwale: (share of the half beam, share of the height)
const SECTION: V2[] = [[0, 0], [0.6, 0], [0.82, 0.1], [0.95, 0.48], [1, 1]];

/** How far out the planking is at height `v`. */
function flare(v: number) {
  for (let i = 1; i < SECTION.length; i++) {
    const [f1, v1] = SECTION[i];
    const [f0, v0] = SECTION[i - 1];
    if (v <= v1 && v1 > v0) return f0 + ((f1 - f0) * (v - v0)) / (v1 - v0);
  }
  return 1;
}

/** A point on the planking (or `inset` inside it). */
export function skinAt(s: number, v: number, side: number, inset = 0): V3 {
  const [x, y] = hullAt(s, v);
  return [x, y, side * Math.max(0, beamAt(s) * flare(v) - inset)];
}

// ── painted planking ────────────────────────────────────────────────────────

/** Atlas the hull is painted on: both sides of prow and stern, and a strip for the rest. */
export const ATLAS = 1024;
export type Patch = "bow" | "stern";
const PATCHES: Record<Patch, { x0: number; x1: number; y1: number; k: number; left: [number, number]; top: number }> = {
  bow: { x0: 1.45, x1: 3.93, y1: 2.84, k: 205, left: [2, 514], top: 2 },
  stern: { x0: -3.7, x1: -1.55, y1: 1.33, k: 190, left: [2, 414], top: 646 },
};
const STRIP = { x: 830, w: 188, y: 650, h: 368 };
const STERN_END = 3;
const BOW_START = 6;

/** Where a point of the side elevation lands on the canvas; `side` +1 is seen with the bow to the right. */
export function toCanvas(patch: Patch, side: number, [x, y]: V2): V2 {
  const p = PATCHES[patch];
  return [p.left[side > 0 ? 0 : 1] + (side > 0 ? x - p.x0 : p.x1 - x) * p.k, p.top + (p.y1 - y) * p.k];
}
export const patchScale = (patch: Patch) => PATCHES[patch].k;
export const stripRect = STRIP;
export const patchRange: Record<Patch, V2> = { bow: [BOW_START, TIP], stern: [0, STERN_END] };

const ROWS = SECTION.length;

export function hullGeometry() {
  const steps = 78;
  // smooth normals come from one continuous skin per side …
  const pos: number[] = [];
  const idx: number[] = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const s = (i / steps) * TIP;
      for (const [f, v] of SECTION) {
        const [x, y] = hullAt(s, v);
        pos.push(x, y, side * beamAt(s) * f);
      }
    }
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < ROWS - 1; k++) {
        const a = base + i * ROWS + k;
        const b = a + ROWS;
        if (side > 0) idx.push(a, b, b + 1, a, b + 1, a + 1);
        else idx.push(a, b + 1, b, a, a + 1, b + 1);
      }
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  skin.setIndex(idx);
  skin.computeVertexNormals();
  // … then every face takes its paint from its own patch of the atlas
  const g = skin.toNonIndexed();
  const P = g.attributes.position;
  const uv = new Float32Array(P.count * 2);
  const perSide = P.count / 2;
  const perStep = (ROWS - 1) * 6;
  for (let n = 0; n < P.count; n++) {
    const side = n < perSide ? 1 : -1;
    const src = idx[n] % ((steps + 1) * ROWS);
    const step = Math.floor((n % perSide) / perStep);
    const mid = ((step + 0.5) / steps) * TIP;
    const s = (Math.floor(src / ROWS) / steps) * TIP;
    let c: V2;
    if (mid >= BOW_START) c = toCanvas("bow", side, [P.getX(n), P.getY(n)]);
    else if (mid <= STERN_END) c = toCanvas("stern", side, [P.getX(n), P.getY(n)]);
    else {
      const k = (s - STERN_END) / (BOW_START - STERN_END);
      c = [STRIP.x + 4 + k * (STRIP.w - 8), STRIP.y + (1 - SECTION[src % ROWS][1]) * (STRIP.h - 4) + 2];
    }
    uv[n * 2] = c[0] / ATLAS;
    uv[n * 2 + 1] = 1 - c[1] / ATLAS;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  skin.dispose();
  return g;
}

/** Lid over the open hull: writes depth only, so no water shows inside the boat. */
export function lidGeometry() {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const s = 0.2 + (i / n) * 8;
    const [x, y] = hullAt(s, 1);
    const w = beamAt(s) + 0.02;
    pos.push(x, y, -w, x, y, w);
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Bare planks inside, the gunwale rail and the edge of the prow. */
export function hullTimber(b: MeshBuilder, rail: string, wood: string) {
  const at = (i: number, n: number, s0: number, s1: number) => s0 + ((s1 - s0) * i) / n;
  // the flat bottom
  deck(b, 0.3, 7.9, 0.06, [wood], 14);
  for (const side of [1, -1]) {
    const face = (pts: V3[], color: string) => b.poly(side > 0 ? pts : pts.reverse(), color);
    const n = 24;
    for (let i = 0; i < n; i++) {
      const [s0, s1] = [at(i, n, 0.3, 7.9), at(i + 1, n, 0.3, 7.9)];
      for (const [v0, v1] of [[0.06, 0.42], [0.42, 1]]) {
        face([skinAt(s1, v0, side, 0.04), skinAt(s0, v0, side, 0.04), skinAt(s0, v1, side, 0.04), skinAt(s1, v1, side, 0.04)], wood);
      }
    }
    // the rail stands on the gunwale; on the blade of the prow the two halves meet
    const m = 54;
    const edge = (s: number, up: number, z: number): V3 => {
      const [kx, ky] = hullAt(s, 0);
      const [gx, gy] = hullAt(s, 1);
      const d = Math.hypot(gx - kx, gy - ky) || 1;
      return [gx + ((gx - kx) / d) * up * 0.4, gy + ((gy - ky) / d) * up, side * z];
    };
    for (let i = 0; i < m; i++) {
      const [s0, s1] = [at(i, m, 0, TIP), at(i + 1, m, 0, TIP)];
      const [o0, o1] = [beamAt(s0) + 0.03, beamAt(s1) + 0.03];
      const inner = (o: number) => (o < 0.12 ? 0 : o - 0.1);
      face([edge(s0, 0.035, o0), edge(s1, 0.035, o1), edge(s1, 0.035, inner(o1)), edge(s0, 0.035, inner(o0))], rail);
      face([edge(s0, -0.04, o0), edge(s1, -0.04, o1), edge(s1, 0.035, o1), edge(s0, 0.035, o0)], rail);
    }
  }
}

/** A deck laid across the hull between two sections, `v` up its sides. */
export function deck(b: MeshBuilder, s0: number, s1: number, v: number, colors: string[], steps = 6) {
  for (let i = 0; i < steps; i++) {
    const [a, c] = [s0 + ((s1 - s0) * i) / steps, s0 + ((s1 - s0) * (i + 1)) / steps];
    b.poly([skinAt(a, v, 1, 0.03), skinAt(c, v, 1, 0.03), skinAt(c, v, -1, 0.03), skinAt(a, v, -1, 0.03)], colors[i % colors.length]);
  }
}

/** The board closing the space under a deck; `face` +1 looks to the bow. */
export function bulkhead(b: MeshBuilder, s: number, v: number, face: number, color: string) {
  const pts: V3[] = [skinAt(s, 0.02, -1, 0.03), skinAt(s, 0.5 * v, -1, 0.03), skinAt(s, v, -1, 0.03), skinAt(s, v, 1, 0.03), skinAt(s, 0.5 * v, 1, 0.03), skinAt(s, 0.02, 1, 0.03)];
  b.poly(face > 0 ? pts.reverse() : pts, color);
}
