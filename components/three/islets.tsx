"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { Foliage, foliageMaterial, grassTuft } from "@/lib/foliage";
import { atParts, door, type Parts, PLANKS, railing, sash, WHITE } from "@/lib/houseParts";
import { islandGround, SEABED } from "@/lib/islandGround";
import { islandMaterials } from "@/lib/islandMaterials";
import { MeshBuilder } from "@/lib/meshBuilder";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { CANAL, ISLET_TS, mulberry32 } from "@/lib/ports";
import { ball, GREYS, leafTree, person, rock, strut } from "@/lib/scenery";

/**
 * The three islets off the outer bank: a fisherman's hut on stilts, the pine
 * dunes of São Jacinto, and a pasture with Marinhoa cattle. +z faces the
 * canal, y = 0 is the ground.
 */

type V3 = [number, number, number];
const { smoothstep } = THREE.MathUtils;

export const ISLET_Y = 0.5;

export const ISLETS = ISLET_TS.map((t) => {
  const p = CANAL.getPointAt(t);
  const tan = CANAL.getTangentAt(t);
  const out = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  if (out.dot(p) < 0) out.negate();
  const c = p.clone().addScaledVector(out, 14.5);
  return { x: c.x, z: c.z, rotY: Math.atan2(-out.x, -out.z) };
});

/** Relief of islet `i`. */
export const isletOutline = (i: number) => (a: number) => 4.95 + 0.22 * Math.sin(a * 2 + i * 2) + 0.16 * Math.sin(a * 3 + 1 + i) + 0.07 * Math.sin(a * 7 + i);
const HILLS: Array<Array<[number, number, number, number]>> = [
  [[-2.3, -1.6, 0.35, 1.3]],
  [[-1.5, -1.4, 0.95, 1.5], [1.7, -0.7, 0.7, 1.2], [0.2, -2.6, 0.5, 1.0]],
  [[1.5, -1.5, 0.3, 1.8]],
];
export function isletY(i: number, x: number, z: number) {
  const d = isletOutline(i)(Math.atan2(z, x)) - Math.hypot(x, z);
  const k = smoothstep(d, 0, 1.9);
  let y = SEABED * (1 - k);
  for (const [cx, cz, h, r] of HILLS[i]) y += h * k * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  return y;
}

const WET = new THREE.Color("#9c845c");
const SAND = new THREE.Color("#efdcb0");
const MUD = new THREE.Color("#8f8058");
const TURF = [new THREE.Color("#93a45a"), new THREE.Color("#a5b273"), new THREE.Color("#83a552")];

const landGeometry = (i: number) =>
  islandGround(isletOutline(i), (x, z) => isletY(i, x, z), (c, x, y, z) => {
    const patch = 0.5 + 0.5 * Math.sin(x * 1.7 + Math.sin(z * 1.4 + i) * 2);
    c.lerpColors(i === 0 ? MUD : SAND, TURF[i], smoothstep(y, i === 1 ? 0.25 : -0.12, i === 1 ? 0.8 : 0.02) * (i === 1 ? 0.55 : 0.65 + 0.35 * patch));
    c.lerp(WET, 1 - smoothstep(y, -0.55, -0.2));
  });

/** A bateira: the little double-ended working boat, bow toward +x. */
function bateira(b: MeshBuilder, at: V3, turn: number, stripe: string, len = 2.5) {
  b.at(at, () => {
    const n = 10;
    const ring = (i: number, inset: number): V3[] => {
      const t = i / n;
      const w = Math.max(0.02, 0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.04)), 0.7)) - inset;
      const x = (t - 0.5) * len;
      const lift = 0.5 * Math.pow(Math.abs(2 * t - 1), 3.2);
      return [[x, 0.3 + lift, -w], [x, 0.04 + lift * 0.6 + inset, -w * 0.7], [x, 0.04 + lift * 0.6 + inset, w * 0.7], [x, 0.3 + lift, w]];
    };
    for (let i = 0; i < n; i++) {
      const [a, c, ia, ic] = [ring(i, 0), ring(i + 1, 0), ring(i, 0.03), ring(i + 1, 0.03)];
      for (let k = 0; k < 3; k++) {
        b.poly([a[k], c[k], c[k + 1], a[k + 1]], k === 1 ? "#2a2522" : "#1d2023");
        b.poly([ia[k + 1], ic[k + 1], ic[k], ia[k]], "#9a7a52");
      }
      // painted gunwale
      for (const k of [0, 3]) strut(b, a[k], c[k], 0.025, 0.025, stripe, 4);
    }
    for (const x of [-0.45, 0.35]) b.box([x, 0.24, 0], [0.16, 0.03, 0.62], PLANKS[0], "");
  }, turn);
}

// ── the fisherman's hut ─────────────────────────────────────────────────────

function hut(p: Parts, small: MeshBuilder) {
  const s = p.solid;
  const floor = 0.55;
  const [w, d, h] = [2.5, 1.9, 1.25];
  atParts([s, p.glass, p.roof, small], [0.5, 0, -0.3], () => {
    for (const x of [-1.15, 0, 1.15]) for (const z of [-0.85, 0.2, 1.35]) strut(s, [x, -0.5, z], [x, floor, z], 0.06, 0.055, "#5f5140", 6);
    for (let i = 0; i < 12; i++) s.box([0, floor, -0.88 + i * 0.21], [w + 0.2, 0.05, 0.195], PLANKS[i % 3], "");
    // tarred boards with pale battens
    const n = 17;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * (i + 0.5)) / n;
      for (const [z, k] of [[d / 2 - 0.1, 1], [-d / 2 - 0.1, -1]]) s.at([x, floor + h / 2, z], () => s.box([0, 0, 0], [w / n - 0.012, h, 0.04], i % 3 ? "#5a4636" : "#665140", ""), k < 0 ? Math.PI : 0);
    }
    const m = 13;
    for (const k of [-1, 1]) {
      for (let i = 0; i < m; i++) {
        const z = -d / 2 + (d * (i + 0.5)) / m;
        const top = h + 0.62 * (1 - Math.abs(z) / (d / 2));
        s.box([(k * w) / 2, floor + top / 2, z - 0.1], [0.04, top, d / m - 0.012], i % 3 ? "#5a4636" : "#665140", "");
      }
    }
    // tiled roof, ridge along x, and a stove pipe
    const [x, z, y0, y1] = [w / 2 + 0.18, d / 2 + 0.2, floor + h - 0.08, floor + h + 0.64];
    for (const k of [1, -1]) {
      p.roof.poly([[-x * k, y0, z * k - 0.1], [x * k, y0, z * k - 0.1], [x * k, y1, -0.1], [-x * k, y1, -0.1]], "#ffffff", [[0, 0], [x * 0.84, 0], [x * 0.84, 0.6], [0, 0.6]]);
      s.poly([[-x * k, y0, z * k - 0.1], [-x * k, y1, -0.1], [x * k, y1, -0.1], [x * k, y0, z * k - 0.1]], "#6b5742");
    }
    strut(s, [0.7, y1 - 0.4, -0.4], [0.7, y1 + 0.35, -0.4], 0.06, 0.06, "#3a3d40", 7);
    s.add(new THREE.ConeGeometry(0.11, 0.09, 7).translate(0.7, y1 + 0.4, -0.4), "#3a3d40");
    atParts([s, p.glass], [0, floor + 0.02, d / 2 - 0.07], () => {
      door(p, -0.55, 0.42, 0.95, "#2f6fae", true);
      sash(p, 0.5, 0.68, 0.44, 0.44, true, "#2f6fae");
    });
    railing(s, -0.1, 1.3, floor, 1.42, 0.32, WHITE, 0.16);
    // a stair down and strings of drying fish
    for (let i = 0; i < 3; i++) s.box([-0.75, floor - 0.14 - i * 0.16, 1.56 + i * 0.2], [0.7, 0.04, 0.2], PLANKS[i % 3], "");
    for (let i = 0; i < 9; i++) small.box([-0.15 + i * 0.16, floor + 1.02, 1.02], [0.05, 0.16, 0.02], i % 2 ? "#a9b4b5" : "#c9b48a", "");
  });
  // jetty running out over the shallows
  for (let i = 0; i < 12; i++) s.box([-1.9, 0.12, 1.3 + i * 0.28], [0.8, 0.05, 0.25], PLANKS[i % 3], "");
  for (const z of [1.5, 2.9, 4.3]) for (const k of [-0.36, 0.36]) strut(s, [-1.9 + k, -1.2, z], [-1.9 + k, 0.42, z], 0.05, 0.045, "#5f5140", 6);
  bateira(s, [1.7, isletY(0, 1.7, 2.7) + 0.02, 2.7], 0.5, "#c9281f");
  // nets hung to dry
  for (let i = 0; i < 4; i++) strut(s, [-3.3 + i * 0.75, 0, -0.4 - i * 0.55], [-3.3 + i * 0.75, 1.35, -0.4 - i * 0.55], 0.035, 0.028, "#6f5a42", 5);
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k <= 9; k++) {
      const at = (t: number, y: number): V3 => [-3.3 + (i + t) * 0.75, y - 0.22 * 4 * t * (1 - t), -0.4 - (i + t) * 0.55];
      strut(small, at(k / 9, 1.28), at(Math.min(1, k / 9 + 0.12), 0.35), 0.006, 0.006, "#3f7f78", 3);
      strut(small, at(k / 9, 1.28), at(Math.max(0, k / 9 - 0.12), 0.35), 0.006, 0.006, "#3f7f78", 3);
    }
  }
  // eel traps and floats
  for (let i = 0; i < 4; i++) small.at([0.6 + (i % 2) * 0.35, 0.12 + (i > 2 ? 0.2 : 0), 1.75 + i * 0.12], () => small.add(new THREE.CylinderGeometry(0.11, 0.13, 0.42, 7).rotateZ(Math.PI / 2), i % 2 ? "#b08a5c" : "#9b774b"), i * 0.4);
  for (let i = 0; i < 6; i++) ball(small, [-2.4 + (i % 3) * 0.16, 0.1, 0.9 + Math.floor(i / 3) * 0.17], 0.08, i % 2 ? "#e07b2c" : "#f1ece0", 1);
  person(small, [-1.8, 0.15, 3.6], 0.5, { top: "#e0a11b", legs: "#2b3b4f", reach: true });
  strut(small, [-1.62, 1.15, 3.8], [-0.7, 1.8, 5.2], 0.014, 0.006, "#b08a5c", 4);
}

// ── the dunes of São Jacinto ────────────────────────────────────────────────

/** A stone pine, leaning from the north wind under a flat crown. */
function pine(b: MeshBuilder, x: number, z: number, h: number, seed: number) {
  const y = isletY(1, x, z) - 0.05;
  const lean = 0.16 * h;
  const mid: V3 = [x + lean * 0.35, y + h * 0.5, z];
  const top: V3 = [x + lean, y + h * 0.86, z - 0.05];
  strut(b, [x, y, z], mid, 0.1, 0.075, "#7a5640", 7);
  strut(b, mid, top, 0.075, 0.045, "#7a5640", 6);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + seed;
    const r = i === 5 ? 0 : h * 0.2;
    const c: V3 = [top[0] + Math.cos(a) * r, top[1] + (i === 5 ? h * 0.13 : 0.02 * i), top[2] + Math.sin(a) * r];
    if (i < 5) strut(b, [mid[0] + lean * 0.4, mid[1] + h * 0.18, mid[2]], c, 0.035, 0.02, "#7a5640", 4);
    const g = new THREE.IcosahedronGeometry(h * (i === 5 ? 0.22 : 0.19), 1).scale(1, 0.5, 1).rotateY(seed + i);
    b.add(g.translate(...c), ["#3f6538", "#4a7340", "#37592f"][i % 3]);
  }
}

function dunes(p: Parts, small: MeshBuilder, leaves: Foliage, rnd: () => number) {
  const s = p.solid;
  for (const [x, z, h] of [[-2.0, -1.7, 2.9], [-0.7, -2.5, 2.5], [1.7, -1.5, 2.7], [2.7, -0.4, 2.1], [-2.9, -0.2, 2.0]]) pine(s, x, z, h, x * 3);
  // boardwalk on posts, winding up from the beach
  let last: V3 | null = null;
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const [x, z] = [0.35 * Math.sin(t * 5), 3.9 - t * 4.6];
    const y = Math.max(isletY(1, x, z), -0.35) + 0.16;
    s.at([x, y, z], () => s.box([0, 0, 0], [0.78, 0.04, 0.17], PLANKS[i % 3], ""), 0.35 * Math.cos(t * 5) * -0.6);
    if (i % 5 === 0) {
      for (const k of [-0.42, 0.42]) strut(s, [x + k, y - 0.4, z], [x + k, y + 0.42, z], 0.03, 0.026, "#8a6f4e", 5);
      const here: V3 = [x, y + 0.36, z];
      if (last) for (const k of [-0.42, 0.42]) strut(small, [last[0] + k, last[1], last[2]], [here[0] + k, here[1], here[2]], 0.012, 0.012, "#d3bd8f", 4);
      last = here;
    }
  }
  // the bird hide at the top, open to the ria
  const hy = isletY(1, 0.1, -1.0) + 0.42;
  atParts([s, small], [0.1, hy, -1.15], () => {
    for (const x of [-0.6, 0.6]) for (const z of [-0.45, 0.45]) strut(s, [x, -0.8, z], [x, 1.25, z], 0.045, 0.04, "#6f5a42", 6);
    s.box([0, 0, 0], [1.4, 0.06, 1.1], PLANKS[1], "");
    for (let i = 0; i < 5; i++) s.box([0, 0.12 + i * 0.13, 0.47], [1.3, 0.11, 0.03], PLANKS[i % 3], "");
    for (const k of [-0.62, 0.62]) for (let i = 0; i < 8; i++) s.box([k, 0.12 + i * 0.13, 0], [0.03, 0.11, 0.95], PLANKS[(i + 1) % 3], "");
    for (let i = 0; i < 8; i++) s.box([0, 0.12 + i * 0.13, -0.47], [1.3, 0.11, 0.03], PLANKS[i % 3], "");
    s.at([0, 1.28, 0], () => {
      for (let i = 0; i < 6; i++) s.box([0, 0.035 * i, -0.66 + i * 0.25], [1.7, 0.05, 0.28], i % 2 ? "#a58d5c" : "#96804f", "");
    });
    person(small, [0.2, 0.03, 0.1], 0.1, { top: "#4f7f5a", legs: "#5a4a3a" });
    strut(small, [0.2, 0.96, 0.2], [0.2, 0.96, 0.42], 0.04, 0.05, "#23272b", 6);
  });
  // marram grass on the crests
  const root = new THREE.Color("#7f8a4a");
  const tips = [new THREE.Color("#c2bf7c"), new THREE.Color("#a3ad62"), new THREE.Color("#d6cb8f")];
  for (let i = 0; i < 95; i++) {
    const a = rnd() * 6.283;
    const r = 3.5 * Math.sqrt(rnd());
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const y = isletY(1, x, z);
    if (y < 0.1 || Math.abs(x - 0.2) < 0.7) continue;
    grassTuft(leaves, rnd, [x, y - 0.02, z], 0.34, root, tips, 7);
  }
  for (let i = 0; i < 5; i++) rock(s, [2.6 + 0.4 * (i % 3), -0.2, 1.6 + i * 0.3], 0.18 + rnd() * 0.12, i, i, GREYS[i % 4]);
  small.poly([[-2.2, isletY(1, -2.2, 2) + 0.02, 2.3], [-1.6, isletY(1, -1.6, 2.4) + 0.02, 2.5], [-1.4, isletY(1, -1.4, 1.5) + 0.02, 1.5], [-2.0, isletY(1, -2, 1.3) + 0.02, 1.3]], "#c9524a");
}

// ── the pasture ─────────────────────────────────────────────────────────────

function cow(b: MeshBuilder, x: number, z: number, turn: number, graze: boolean, coat: string) {
  b.at([x, isletY(2, x, z), z], () => {
    b.add(new THREE.IcosahedronGeometry(0.3, 1).scale(1.6, 0.98, 0.78).translate(0, 0.62, 0), coat);
    ball(b, [-0.3, 0.66, 0], 0.23, coat, 1);
    ball(b, [0.32, 0.67, 0], 0.22, coat, 1);
    for (const lx of [-0.32, 0.3]) for (const k of [-1, 1]) {
      strut(b, [lx, 0.55, k * 0.13], [lx + 0.02, 0.26, k * 0.13], 0.075, 0.045, coat, 5);
      strut(b, [lx + 0.02, 0.26, k * 0.13], [lx, 0, k * 0.13], 0.04, 0.045, "#4a3626", 5);
    }
    const head: V3 = graze ? [0.72, 0.24, 0.02] : [0.7, 0.92, 0.04];
    strut(b, [0.4, 0.7, 0], head, 0.15, 0.09, coat, 6);
    b.add(new THREE.IcosahedronGeometry(0.115, 1).scale(1.45, 1, 0.9).rotateZ(graze ? -1.0 : -0.35).translate(...head), coat);
    const nose: V3 = graze ? [head[0] + 0.07, head[1] - 0.13, head[2]] : [head[0] + 0.15, head[1] - 0.06, head[2]];
    ball(b, nose, 0.065, "#e6cfae", 0);
    for (const k of [-1, 1]) {
      strut(b, [head[0] - 0.05, head[1] + 0.08, k * 0.06], [head[0] + 0.02, head[1] + 0.17, k * 0.2], 0.022, 0.016, "#e9e0c8", 4);
      strut(b, [head[0] + 0.02, head[1] + 0.17, k * 0.2], [head[0] + 0.1, head[1] + 0.27, k * 0.19], 0.016, 0.005, "#4a4038", 4);
      strut(b, [head[0] - 0.07, head[1] + 0.04, k * 0.08], [head[0] - 0.09, head[1] + 0.05, k * 0.19], 0.035, 0.02, coat, 4);
    }
    strut(b, [-0.48, 0.74, 0], [-0.53, 0.3, 0.02], 0.018, 0.012, coat, 4);
    ball(b, [-0.53, 0.26, 0.02], 0.04, "#3a2a20");
    ball(b, [-0.12, 0.42, 0], 0.09, "#e0b49a");
  }, turn);
}

/** White cattle egrets keep the herd company. */
function egret(b: MeshBuilder, [x, y, z]: V3, turn: number) {
  b.at([x, y, z], () => {
    for (const k of [-1, 1]) strut(b, [0, 0.14, k * 0.02], [0, 0, k * 0.02], 0.007, 0.007, "#5a5038", 3);
    b.add(new THREE.IcosahedronGeometry(0.07, 1).scale(1.5, 0.9, 0.8).rotateZ(0.4).translate(0, 0.18, 0), "#ffffff");
    strut(b, [0.07, 0.21, 0], [0.09, 0.33, 0], 0.022, 0.016, "#ffffff", 5);
    ball(b, [0.1, 0.35, 0], 0.028, "#ffffff");
    strut(b, [0.12, 0.35, 0], [0.19, 0.33, 0], 0.01, 0.002, "#e0a030", 4);
  }, turn);
}

function pasture(p: Parts, small: MeshBuilder, leaves: Foliage, rnd: () => number) {
  const s = p.solid;
  const y = (x: number, z: number) => isletY(2, x, z);
  cow(s, -0.5, 1.6, 0.25, true, "#b5733c");
  cow(s, 1.5, 0.9, 2.5, false, "#a5642f");
  cow(s, -2.0, -0.3, -0.7, true, "#c08048");
  egret(small, [-0.55, y(-0.5, 1.6) + 0.88, 1.6], 0.4);
  egret(small, [0.5, y(0.5, 2.2), 2.2], 2.2);
  egret(small, [2.1, y(2.1, 1.8), 1.8], -1.0);
  // meda: the haystack built round its pole
  const hx = 0.2;
  const hz = -1.4;
  const profile = [[0.001, 1.75], [0.12, 1.62], [0.42, 1.15], [0.72, 0.62], [0.74, 0.3], [0.62, 0]].reverse().map(([r, h]) => new THREE.Vector2(r, h));
  s.add(new THREE.LatheGeometry(profile, 13).translate(hx, y(hx, hz) - 0.04, hz), "#c9a553");
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const h = 0.15 + (i / 26) * 1.1;
    const r = 0.76 - 0.45 * (h / 1.3);
    strut(small, [hx + Math.cos(a) * r, y(hx, hz) + h, hz + Math.sin(a) * r], [hx + Math.cos(a) * (r + 0.07), y(hx, hz) + h - 0.26, hz + Math.sin(a) * (r + 0.07)], 0.02, 0.008, i % 2 ? "#dcbd6c" : "#b58f43", 3);
  }
  strut(s, [hx, 1.5, hz], [hx, y(hx, hz) + 2.1, hz], 0.03, 0.022, "#6f5a42", 5);
  // moliço heaped at the landing, for the fields
  const weed = ["#4b5a2a", "#5d6b2f", "#3f4d27"];
  for (let i = 0; i < 9; i++) ball(s, [2.5 + Math.cos(i * 2.4) * 0.1 * i ** 0.6, y(2.5, 2.4) + 0.12 * (1 - i / 12), 2.4 + Math.sin(i * 2.4) * 0.13 * i ** 0.6], 0.24, weed[i % 3], 0, 0.6);
  bateira(s, [-2.4, y(-2.4, 2.6) + 0.04, 2.6], 2.5, "#2f6fae", 2.2);
  // post-and-rail fence round the back
  const posts = Array.from({ length: 12 }, (_, i): V3 => {
    const a = Math.PI * 1.02 + (i / 11) * Math.PI * 0.96;
    const [x, z] = [Math.cos(a) * 3.25, Math.sin(a) * 3.1];
    return [x, y(x, z), z];
  });
  posts.forEach((q, i) => {
    strut(s, [q[0], q[1] - 0.1, q[2]], [q[0], q[1] + 0.55, q[2]], 0.04, 0.034, "#7d6548", 5);
    const n = posts[i + 1];
    if (n) for (const h of [0.24, 0.45]) strut(small, [q[0], q[1] + h, q[2]], [n[0], n[1] + h, n[2]], 0.02, 0.02, "#947a58", 4);
  });
  leafTree(s, [-2.4, y(-2.4, -1.6), -1.6], 2.5, 2, ["#7f9a52", "#8fa95e", "#6f8a48"]);
  leafTree(s, [2.5, y(2.5, -1.2), -1.2], 2.1, 5, ["#7f9a52", "#8fa95e", "#6f8a48"]);
  person(small, [0.95, y(0.95, -0.6), -0.6], 0.6, { top: "#f0ece0", legs: "#4a4036", hair: "#c9b48a", reach: true });
  const root = new THREE.Color("#5f7a38");
  const tips = [new THREE.Color("#a9bf62"), new THREE.Color("#8fae52"), new THREE.Color("#c4c878")];
  for (let i = 0; i < 80; i++) {
    const a = rnd() * 6.283;
    const r = 3.0 + rnd() * 0.75;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    grassTuft(leaves, rnd, [x, y(x, z) - 0.02, z], 0.3, root, tips, 6);
  }
}

function build(i: number) {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  const small = new MeshBuilder();
  const leaves = new Foliage();
  const rnd = mulberry32(300 + i);
  if (i === 0) {
    hut(p, small);
    const tips = [new THREE.Color("#b9b46c"), new THREE.Color("#94a052")];
    for (let k = 0; k < 90; k++) {
      const a = rnd() * 6.283;
      const r = 3.1 + rnd() * 0.85;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      if (Math.sin(a) > 0.55) continue;
      grassTuft(leaves, rnd, [x, isletY(0, x, z) - 0.02, z], 0.55, new THREE.Color("#6a7038"), tips, 6);
    }
  } else if (i === 1) dunes(p, small, leaves, rnd);
  else pasture(p, small, leaves, rnd);
  return { land: landGeometry(i), solid: p.solid.build(), glass: i ? null : p.glass.build(), roof: i ? null : p.roof.build(), small: small.build(), leaves: leaves.build() };
}

let islets: Array<ReturnType<typeof build>> | null = null;

export default function Islets() {
  const parts = useMemo(() => (islets ??= ISLETS.map((_, i) => build(i))), []);
  const m = islandMaterials();
  return ISLETS.map((at, i) => {
    const g = parts[i];
    return (
      <group key={i} position={[at.x, ISLET_Y, at.z]} rotation-y={at.rotY}>
        <mesh geometry={g.land} material={m.ground} receiveShadow />
        <mesh geometry={g.solid} material={m.solid} castShadow receiveShadow />
        {g.roof && <mesh geometry={g.roof} material={m.roof} castShadow receiveShadow />}
        {g.glass && <mesh geometry={g.glass} material={getWindowGlassMaterial()} />}
        <mesh geometry={g.small} material={m.solid} />
        <mesh geometry={g.leaves} material={foliageMaterial()} />
      </group>
    );
  });
}
