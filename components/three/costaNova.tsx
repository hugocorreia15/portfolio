"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { MeshBuilder } from "@/lib/meshBuilder";
import { Foliage, foliageMaterial, grassTuft } from "@/lib/foliage";
import { door, type Parts, pitchedRoof, PLANKS, railing, sash, STONE, stripedWall, WHITE } from "@/lib/houseParts";
import { islandGround, SEABED } from "@/lib/islandGround";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { NO_MIRROR_LAYER } from "@/lib/reflection";
import { getSurface, getTexture } from "@/lib/textures";
import { Lamppost } from "@/components/three/props";

/**
 * Costa Nova: five striped palheiros between the dunes and a beach, modelled
 * from photographs. Local space: y = 0 is the quay level (0.64 above the
 * water), +z faces the canal. Everything fixed is merged by material, so the
 * whole island is a handful of draw calls.
 */

type V3 = [number, number, number];
const { smoothstep, lerp } = THREE.MathUtils;

// ── the ground ──────────────────────────────────────────────────────────────

/** The island's outline: longer at the beach, never the same twice around. */
function outline(a: number) {
  const front = Math.max(0, Math.sin(a));
  return 7.35 + 0.65 * front + 0.2 * Math.sin(a * 3 + 1) + 0.13 * Math.sin(a * 5 + 2.2);
}

const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);

function dune(x: number, z: number) {
  return (
    0.95 * bump(x, z, -2.6, -4.9, 2.6, 0.95) +
    0.8 * bump(x, z, 2.2, -5.1, 2.4, 0.9) +
    0.5 * bump(x, z, -5.6, 3.3, 1.1, 0.75) +
    0.32 * bump(x, z, 3.6, 3.75, 1.2, 0.55)
  );
}

/** Height of the sand; the beach shelves into the water at the front. */
function groundY(x: number, z: number) {
  const a = Math.atan2(z, x);
  const inward = outline(a) - Math.hypot(x, z);
  const shelf = lerp(1.7, 4.3, smoothstep(Math.sin(a), 0.35, 0.85));
  const k = smoothstep(inward, 0, shelf);
  return SEABED * (1 - k) + dune(x, z) * smoothstep(k, 0.45, 1);
}

const DRY = new THREE.Color("#f3e3bd");
const WET = new THREE.Color("#a98f66");
const sandGeometry = () =>
  islandGround(outline, groundY, (c, _x, y) => c.lerpColors(WET, DRY, smoothstep(y, -0.62, -0.2)));

// ── the promenade ───────────────────────────────────────────────────────────

const PROM_TOP = 0.05;
/** The promenade follows the houses' gentle arc. */
const promZ = (x: number) => 0.55 + 0.022 * x * x;
const PROM_HALF = 5.15;
const PROM_DEPTH = 1.95;

function promenadeGeometry() {
  const b = new MeshBuilder();
  const n = 14;
  const uv = (x: number, z: number): [number, number] => [x * 0.32, z * 0.32];
  for (let i = 0; i < n; i++) {
    const x0 = lerp(-PROM_HALF, PROM_HALF, i / n);
    const x1 = lerp(-PROM_HALF, PROM_HALF, (i + 1) / n);
    const [b0, b1] = [promZ(x0), promZ(x1)];
    const [f0, f1] = [b0 + PROM_DEPTH, b1 + PROM_DEPTH];
    b.poly(
      [[x0, PROM_TOP, f0], [x1, PROM_TOP, f1], [x1, PROM_TOP, b1], [x0, PROM_TOP, b0]],
      "#ffffff",
      [uv(x0, f0), uv(x1, f1), uv(x1, b1), uv(x0, b0)]
    );
  }
  return b.build();
}

// ── the palheiros ───────────────────────────────────────────────────────────

interface House {
  x: number;
  w: number;
  d: number;
  /** wall height to the eaves */
  eave: number;
  /** eaves to ridge */
  rise: number;
  color: string;
  stripes: "v" | "h";
  balcony: "full" | "small" | null;
  /** painted wood of the balcony and fence */
  rail: string;
  door: string;
  pots?: boolean;
  /** single-storey cottage */
  low?: boolean;
}

const HOUSES: House[] = [
  { x: -4.62, w: 1.9, d: 2.1, eave: 1.35, rise: 0.8, color: "#c4574a", stripes: "h", balcony: null, rail: WHITE, door: "#8e3029", low: true },
  { x: -2.4, w: 2.3, d: 2.4, eave: 2.4, rise: 1.05, color: "#b8202c", stripes: "v", balcony: "full", rail: WHITE, door: WHITE },
  { x: 0.03, w: 2.25, d: 2.4, eave: 2.35, rise: 0.78, color: "#17523a", stripes: "h", balcony: "full", rail: "#17523a", door: WHITE },
  { x: 2.36, w: 2.1, d: 2.3, eave: 2.3, rise: 0.75, color: "#2f8fd0", stripes: "v", balcony: "small", rail: "#2f8fd0", door: "#1d6da8" },
  { x: 4.62, w: 2.05, d: 2.2, eave: 2.35, rise: 0.92, color: "#eaa414", stripes: "v", balcony: "small", rail: WHITE, door: WHITE, pots: true },
];

const PLINTH = 0.2;
const YARD = 0.72;
/** Second-floor level above the plinth. */
const UPPER = 1.18;

function balcony(p: Parts, hs: House, w: number, depth: number) {
  const b = p.solid;
  const y = UPPER;
  b.box([0, y - 0.04, depth / 2], [w, 0.08, depth], hs.rail === WHITE ? STONE : hs.rail, "b");
  // brackets under the slab
  for (const k of [-1, 1]) b.box([k * (w / 2 - 0.12), y - 0.16, depth * 0.35], [0.07, 0.17, depth * 0.65], WHITE, "b");
  railing(b, -w / 2 + 0.03, w / 2 - 0.03, y, depth - 0.03, 0.34, hs.rail);
  // the two short returns to the wall
  for (const k of [-1, 1]) {
    b.at([k * (w / 2 - 0.03), 0, 0], () => railing(b, 0.05, depth - 0.05, y, 0, 0.34, hs.rail), -Math.PI / 2);
  }
}

function frontYard(p: Parts, hs: House, steps: number) {
  const b = p.solid;
  const w = hs.w - 0.06;
  const [z0, z1] = [hs.d / 2, hs.d / 2 + YARD];
  const gap = 0.46;
  b.box([0, PLINTH / 2, (z0 + z1) / 2], [w, PLINTH, YARD], STONE, "b");
  const runs: Array<[number, number]> = [
    [-w / 2, steps - gap / 2],
    [steps + gap / 2, w / 2],
  ];
  for (const [x0, x1] of runs) {
    if (x1 - x0 < 0.12) continue;
    // low whitewashed wall with the painted fence on it
    b.box([(x0 + x1) / 2, 0.17, z1 - 0.03], [x1 - x0, 0.34, 0.11], WHITE);
    railing(b, x0 + 0.04, x1 - 0.04, 0.34, z1 - 0.03, 0.26, hs.rail, 0.125);
  }
  for (const k of [-1, 1]) b.box([(k * (w - 0.08)) / 2, 0.27, (z0 + z1) / 2], [0.08, 0.54, YARD - 0.1], WHITE, "b");
  b.box([steps, 0.05, z1 + 0.12], [gap, 0.13, 0.26], "#c9c1b0");
}

function flowerPot(b: MeshBuilder, x: number, y: number, z: number, s: number, bloom: string) {
  b.at([x, y, z], () => {
    b.add(new THREE.CylinderGeometry(0.07 * s, 0.05 * s, 0.12 * s, 7).translate(0, 0.06 * s, 0), "#a9532f");
    b.add(new THREE.IcosahedronGeometry(0.1 * s, 0).translate(0, 0.18 * s, 0), "#4d7a3a");
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7;
      b.add(new THREE.IcosahedronGeometry(0.034 * s, 0).translate(Math.cos(a) * 0.07 * s, 0.25 * s, Math.sin(a) * 0.07 * s), bloom);
    }
  });
}

function palheiro(p: Parts, hs: House, seed: number) {
  const { w, d, eave, rise, color, stripes } = hs;
  const { solid, glass } = p;
  const rnd = mulberry32(seed * 131 + 7);
  const lit = () => rnd() > 0.28;
  const doorX = hs.low ? w * 0.27 : hs.balcony === "full" ? w * 0.33 : 0;

  frontYard(p, hs, doorX);
  const shell = (b: MeshBuilder, draw: () => void) => b.at([0, PLINTH, 0], draw);
  shell(solid, () => {
    solid.at([0, 0, d / 2], () => stripedWall(solid, w, eave, rise, color, stripes));
    solid.at([0, 0, -d / 2], () => stripedWall(solid, w, eave, rise, color, stripes), Math.PI);
    solid.at([w / 2, 0, 0], () => stripedWall(solid, d, eave, 0, color, stripes), Math.PI / 2);
    solid.at([-w / 2, 0, 0], () => stripedWall(solid, d, eave, 0, color, stripes), -Math.PI / 2);
    // corner boards and the band between the floors
    for (const kx of [-1, 1]) solid.box([(kx * w) / 2, eave / 2, d / 2], [0.07, eave, 0.05], color);
    if (!hs.low && stripes === "v") solid.box([0, UPPER - 0.02, d / 2], [w, 0.07, 0.04], color, "b");
  });
  // foundation, down through the sand
  solid.box([0, PLINTH / 2 - 0.2, 0], [w + 0.06, PLINTH + 0.4, d + 0.04], STONE);
  shell(p.roof, () => shell(solid, () => pitchedRoof(p, hs)));

  const onFront = (draw: () => void) =>
    solid.at([0, PLINTH, d / 2], () => glass.at([0, PLINTH, d / 2], draw));
  onFront(() => {
    const shutter = hs.rail === WHITE ? WHITE : undefined;
    if (hs.low) {
      door(p, doorX, 0.4, 0.98, hs.door, true);
      sash(p, -w * 0.2, 0.66, 0.44, 0.52, true, shutter);
    } else if (hs.balcony === "full") {
      door(p, doorX, 0.38, 0.95, hs.door, true);
      door(p, -doorX, 0.38, 0.95, hs.door, true);
      sash(p, 0, 0.6, 0.36, 0.48, true, shutter);
      solid.at([0, UPPER, 0], () => glass.at([0, UPPER, 0], () => {
        if (stripes === "h") door(p, 0, 0.44, 0.92, hs.door, true);
        else for (const k of [-1, 1]) door(p, k * w * 0.36, 0.32, 0.9, hs.door, true);
        const wx = stripes === "h" ? w * 0.32 : w * 0.12;
        for (const k of [-1, 1]) sash(p, k * wx, 0.6, stripes === "h" ? 0.4 : 0.3, 0.46, lit());
      }));
      balcony(p, hs, w - 0.04, 0.46);
    } else {
      door(p, 0, 0.5, 1.0, hs.door, true);
      for (const k of [-1, 1]) sash(p, k * w * 0.32, 0.62, 0.34, 0.5, lit());
      solid.at([0, UPPER, 0], () => glass.at([0, UPPER, 0], () => {
        door(p, 0, 0.42, 0.9, hs.door, true);
        for (const k of [-1, 1]) sash(p, k * w * 0.32, 0.6, 0.32, 0.48, lit());
      }));
      balcony(p, hs, 0.95, 0.42);
    }
    if (hs.pots) {
      for (const x of [-0.3, 0.02, 0.32]) flowerPot(solid, x, UPPER + 0.36, 0.39, 0.8, x > 0.1 ? "#e5556b" : "#d6608f");
      for (const x of [-0.46, 0.46]) flowerPot(solid, x, 0, 0.18, 1.5, "#e5556b");
    }
  });
  // one window on each open flank and one at the back
  for (const k of [-1, 1]) {
    solid.at([(k * w) / 2, PLINTH, 0], () =>
      glass.at([(k * w) / 2, PLINTH, 0], () => sash(p, 0, hs.low ? 0.66 : UPPER + 0.6, 0.36, 0.48, lit()), (k * Math.PI) / 2),
      (k * Math.PI) / 2
    );
  }
  solid.at([0, PLINTH, -d / 2], () =>
    glass.at([0, PLINTH, -d / 2], () => sash(p, 0, hs.low ? 0.7 : UPPER + 0.55, 0.42, 0.5, lit()), Math.PI),
    Math.PI
  );
  // chimney
  if (seed % 2 === 0) {
    const cy = PLINTH + eave + rise * 0.75;
    solid.box([w * 0.2, cy + 0.15, -d * 0.22], [0.26, 0.7, 0.26], WHITE);
    solid.box([w * 0.2, cy + 0.53, -d * 0.22], [0.34, 0.07, 0.34], "#b9603f", "");
  }
}

// ── beach, boardwalk, rocks ─────────────────────────────────────────────────

/** Deck from the promenade to the head of the pier, on piles over the beach. */
function boardwalk(b: MeshBuilder) {
  const z0 = promZ(0) + PROM_DEPTH;
  const z1 = 7.05;
  const n = 26;
  const step = (z1 - z0) / n;
  for (let i = 0; i < n; i++) b.box([0, -0.03, z0 + step * (i + 0.5)], [1.6, 0.07, step * 0.86], PLANKS[(i * 7) % 3], "");
  for (const x of [-0.6, 0.6]) {
    b.box([x, -0.12, (z0 + z1) / 2], [0.1, 0.12, z1 - z0], "#6d5233", "");
    for (const z of [3.6, 4.8, 6.0, 6.9]) {
      b.add(new THREE.CylinderGeometry(0.06, 0.07, 1.5, 7).translate(x * 1.2, -0.7, z), "#5c4226");
    }
  }
  // rope posts along one side of the deck
  for (const z of [3.2, 4.4, 5.6, 6.8]) b.box([-0.76, 0.2, z], [0.07, 0.42, 0.07], "#7a5c38");
  b.box([-0.76, 0.36, 5], [0.03, 0.03, 3.6], "#d9c9a4", "");
}

function dunePath(b: MeshBuilder) {
  // sand-blown planks climbing between the houses into the dunes
  for (let i = 0; i < 16; i++) {
    const z = -1.9 - i * 0.2;
    const x = 5.8 - i * 0.1 - (i > 6 ? (i - 6) * 0.12 : 0);
    b.at([x, groundY(x, z) + 0.05, z], () => b.box([0, 0, 0], [0.7, 0.05, 0.16], PLANKS[i % 3], ""), i > 6 ? 0.55 : 0.1);
  }
}

/** Riprap armouring the island's right shoulder. */
function rocks(b: MeshBuilder) {
  const rnd = mulberry32(404);
  const v = new THREE.Vector3();
  const greys = ["#8f8a80", "#a29c90", "#7b766d", "#b0a999"];
  for (let i = 0; i < 34; i++) {
    const a = lerp(-0.12, 0.78, rnd());
    const r = outline(a) - 0.45 - rnd() * 1.25;
    const s = 0.3 + rnd() * 0.32;
    const g = new THREE.IcosahedronGeometry(s, 0);
    const pos = g.attributes.position;
    const seed = rnd() * 50;
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      // the same corner must move the same way in every face that shares it
      const h = Math.sin(Math.round(v.x * 99) * 1.3 + Math.round(v.y * 99) * 2.1 + Math.round(v.z * 99) * 3.7 + seed);
      v.multiplyScalar(1 + h * 0.2);
      pos.setXYZ(k, v.x * 1.15, v.y * 0.78, v.z);
    }
    g.rotateY(rnd() * 6.28);
    g.computeVertexNormals();
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    g.translate(x, Math.max(groundY(x, z), -0.85) + s * 0.25, z);
    b.add(g, greys[i % greys.length]);
  }
}

function bench(b: MeshBuilder, x: number, rotY: number) {
  b.at([x, PROM_TOP, promZ(x) + PROM_DEPTH - 0.4], () => {
    for (const z of [-0.13, 0, 0.13]) b.box([0, 0.33, z], [1.15, 0.045, 0.1], PLANKS[0], "");
    for (const k of [-0.42, 0.42]) b.box([k, 0.155, 0], [0.12, 0.31, 0.36], WHITE);
  }, rotY);
}

// ── plants ──────────────────────────────────────────────────────────────────

/** Marram grass (estorno) on the dunes. */
function grassGeometry() {
  const f = new Foliage();
  const rnd = mulberry32(88);
  const root = new THREE.Color("#8a8a4e");
  const tips = ["#b9b878", "#a3ab68", "#cfc489"].map((c) => new THREE.Color(c));
  let placed = 0;
  for (let tries = 0; placed < 210 && tries < 6000; tries++) {
    const x = (rnd() - 0.5) * 14;
    const z = (rnd() - 0.5) * 14;
    if (dune(x, z) * (0.6 + rnd()) < 0.24 || groundY(x, z) < 0.08) continue;
    if (x > 3.4 && z < -1.5 && z > -5.3) continue; // the plank path
    placed++;
    grassTuft(f, rnd, [x, groundY(x, z) - 0.03, z], 0.32 + rnd() * 0.3, root, tips);
  }
  return f.build();
}

const PALMS: Array<[number, number, number]> = [
  [-5.6, 2.05, 3.7],
  [5.55, 1.95, 3.2],
];

const palmLean = (k: number) => 0.32 * k * k;

function palmTrunk(b: MeshBuilder, [x, z, h]: [number, number, number], side: number) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const r = lerp(0.17, 0.11, k);
    // each ring flares a little over the next: the scars of old fronds
    const g = new THREE.CylinderGeometry(r * 1.16, r * 0.94, h / n + 0.01, 8, 1, true);
    g.translate(x + palmLean(k) * side, groundY(x, z) + (i + 0.5) * (h / n) - 0.05, z);
    b.add(g, i % 2 ? "#8b7355" : "#7a6347");
  }
}

function palmCrowns() {
  const f = new Foliage();
  const rnd = mulberry32(12);
  const dark = new THREE.Color("#3f6b34");
  const light = new THREE.Color("#7fa04c");
  const dry = new THREE.Color("#a08d55");
  PALMS.forEach(([x, z, h], pi) => {
    const cx = x + palmLean(1) * (pi ? -1 : 1);
    const cy = groundY(x, z) + h - 0.05;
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
      const tone = old > 0.86 ? dry : dark;
      const leaves = 11;
      for (let k = 1; k <= leaves; k++) {
        const t = k / leaves;
        const p0 = rib(t - 0.07);
        const p1 = rib(t);
        const reach = 0.36 * Math.sin(Math.PI * (0.16 + t * 0.8));
        for (const s of [-1, 1]) {
          const e = rib(Math.min(t + 0.16, 1.12));
          const tip: V3 = [e[0] - dz * s * reach, e[1] - reach * 0.45, e[2] + dx * s * reach];
          f.tri([p0, p1, tip], [tone, tone, old > 0.86 ? dry : light], [t * 0.5, t * 0.5, t], [dx * 0.35, 0.87, dz * 0.35]);
        }
      }
    }
  });
  return f.build();
}

// ── component ───────────────────────────────────────────────────────────────

function buildIsland() {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  HOUSES.forEach((hs, i) => {
    // a shallow arc: the end houses turn toward the pier
    const z = promZ(hs.x) - YARD - hs.d / 2 - 0.12;
    const place = (b: MeshBuilder, draw: () => void) => b.at([hs.x, 0, z], draw, -0.044 * hs.x);
    place(p.solid, () => place(p.glass, () => place(p.roof, () => palheiro(p, hs, i))));
  });
  // the promenade's stone kerb, front and ends
  const n = 14;
  for (let i = 0; i < n; i++) {
    const x0 = lerp(-PROM_HALF, PROM_HALF, i / n);
    const x1 = lerp(-PROM_HALF, PROM_HALF, (i + 1) / n);
    const [f0, f1] = [promZ(x0) + PROM_DEPTH, promZ(x1) + PROM_DEPTH];
    p.solid.poly([[x0, PROM_TOP + 0.02, f0 + 0.14], [x1, PROM_TOP + 0.02, f1 + 0.14], [x1, PROM_TOP + 0.02, f1], [x0, PROM_TOP + 0.02, f0]], STONE);
    p.solid.poly([[x0, -0.75, f0 + 0.14], [x1, -0.75, f1 + 0.14], [x1, PROM_TOP + 0.02, f1 + 0.14], [x0, PROM_TOP + 0.02, f0 + 0.14]], STONE);
  }
  for (const k of [-1, 1]) {
    const zc = promZ(PROM_HALF) + PROM_DEPTH / 2 + 0.07;
    p.solid.box([k * (PROM_HALF + 0.06), -0.2, zc], [0.14, 0.54, PROM_DEPTH + 0.14], STONE);
  }
  boardwalk(p.solid);
  dunePath(p.solid);
  const riprap = new MeshBuilder();
  rocks(riprap);
  bench(p.solid, -2.5, 0.1);
  bench(p.solid, 2.7, -0.1);
  PALMS.forEach((palm, i) => palmTrunk(p.solid, palm, i ? -1 : 1));
  return {
    solid: p.solid.build(),
    rocks: riprap.build(),
    glass: p.glass.build(),
    roof: p.roof.build(),
    sand: sandGeometry(),
    promenade: promenadeGeometry(),
    grass: grassGeometry(),
    palms: palmCrowns(),
  };
}

let island: ReturnType<typeof buildIsland> | null = null;
/** Built once and shared by both maps. */
const getIsland = () => (island ??= buildIsland());

/** The Costa Nova landmark, platform included; `inland` when it stands on dry sand. */
export default function CostaNova({ inland = false }: { inland?: boolean }) {
  const g = getIsland();
  const mats = useMemo(() => {
    // on the Aveiro map the sand lies flush with the spit: win the tie
    const flush = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
    return {
      sand: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: getTexture("sand"), ...flush }),
      promenade: new THREE.MeshStandardMaterial({ color: "#f2ede2", ...getSurface("calcada"), ...flush }),
      solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
      roof: new THREE.MeshStandardMaterial({ color: "#ffb48c", ...getSurface("roofTiles") }),
    };
  }, []);
  return (
    <group position-y={0.64}>
      <mesh geometry={g.sand} material={mats.sand} receiveShadow />
      <mesh geometry={g.promenade} material={mats.promenade} receiveShadow />
      <mesh geometry={g.solid} material={mats.solid} castShadow receiveShadow />
      {!inland && <mesh geometry={g.rocks} material={mats.solid} castShadow receiveShadow />}
      <mesh geometry={g.roof} material={mats.roof} castShadow receiveShadow />
      <mesh geometry={g.glass} material={getWindowGlassMaterial()} />
      <mesh geometry={g.palms} material={foliageMaterial()} castShadow />
      <mesh geometry={g.grass} material={foliageMaterial()} receiveShadow layers={NO_MIRROR_LAYER} />
      <Lamppost position={[3.95, PROM_TOP, 2.35]} s={0.9} power={1.6} />
    </group>
  );
}
