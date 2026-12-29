"use client";

import * as THREE from "three";
import { atParts, azulejo, door, IRON, type Parts, profileWall, type RowHouse, rowHouse, sash, STONE, WHITE } from "@/lib/houseParts";
import { islandMaterials } from "@/lib/islandMaterials";
import { MeshBuilder } from "@/lib/meshBuilder";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { ball, bollard, facet, leafTree, person, quay, quayCorners, strut } from "@/lib/scenery";
import { Lamppost } from "@/components/three/props";

/**
 * Cais da Ria: the Beira-Mar quarter. The six-sided chapel of São Gonçalinho
 * on its feast day, sweet cavacas flying from the roof into nets on poles, and
 * the iron fish market with its stalls. +z faces the canal, y = 0 is the quay.
 */

type V3 = [number, number, number];

// ── the chapel ──────────────────────────────────────────────────────────────

const LIME = "#e6dfce";
const TILE_BLUE = "#3f6cab";
const APOTHEM = 1.38;
const SIDE = APOTHEM * 1.1547;
const WALL_H = 2.35;

/** Blue-and-white tile picture of the saint in a scrolled frame. */
function tilePanel(b: MeshBuilder, y: number) {
  profileWall(b, -0.24, 0.24, 6, y - 0.42, (x) => y + 0.42 + 0.1 * Math.cos((x / 0.24) * 1.5), 0, 0.02, TILE_BLUE);
  b.box([0, y, 0.022], [0.38, 0.72, 0.012], "#dfe8f3", "b");
  b.box([0, y - 0.05, 0.032], [0.13, 0.42, 0.01], "#5b83bd", "b");
  ball(b, [0, y + 0.23, 0.03], 0.055, TILE_BLUE);
}

/** The volutes either side of the niche over the door. */
function volute(b: MeshBuilder, k: number) {
  b.add(new THREE.TorusGeometry(0.13, 0.035, 5, 12, 4.7).rotateZ(k > 0 ? 0.2 : 2.9).translate(k * 0.42, 1.47, 0.07), LIME);
}

function chapel(p: Parts) {
  const s = p.solid;
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    atParts([s, p.glass], [Math.sin(a) * APOTHEM, 0, Math.cos(a) * APOTHEM], () => {
      const h = SIDE / 2;
      s.poly([[-h, 0, 0], [h, 0, 0], [h, WALL_H, 0], [-h, WALL_H, 0]], k === 0 ? LIME : WHITE);
      s.box([0, 0.1, 0.02], [SIDE + 0.05, 0.2, 0.09], LIME, "b");
      for (const e of [-1, 1]) s.box([e * (h - 0.07), WALL_H / 2, 0.02], [0.17, WALL_H, 0.06], LIME, "b");
      // entablature, and the parapet the cavacas are thrown from
      s.box([0, WALL_H - 0.18, 0.03], [SIDE + 0.03, 0.07, 0.08], LIME, "b");
      s.box([0, WALL_H, 0.02], [SIDE + 0.16, 0.1, 0.24], LIME, "");
      s.box([0, WALL_H + 0.2, -0.04], [SIDE + 0.03, 0.32, 0.1], WHITE, "");
      s.box([0, WALL_H + 0.38, -0.04], [SIDE + 0.08, 0.05, 0.15], LIME, "");
      if (k === 0) {
        s.box([0, 0.56, 0.03], [0.76, 1.12, 0.07], STONE, "b");
        s.box([0, 0.52, 0.07], [0.56, 1.02, 0.03], "#26362d", "b");
        for (const y of [0.3, 0.75]) for (const x of [-0.14, 0.14]) s.box([x, y, 0.09], [0.19, 0.34, 0.015], "#31453a", "b");
        s.box([0, 1.17, 0.07], [1.0, 0.07, 0.14], LIME, "");
        s.box([0, 1.5, 0.04], [0.32, 0.56, 0.09], LIME, "b");
        s.box([0, 1.47, 0.09], [0.18, 0.38, 0.01], "#6d7a84", "b");
        strut(s, [0, 1.3, 0.1], [0, 1.52, 0.1], 0.05, 0.035, LIME, 6);
        ball(s, [0, 1.57, 0.1], 0.04, LIME);
        volute(s, -1);
        volute(s, 1);
      } else if (k === 1 || k === 5) {
        door(p, 0, 0.36, 0.86, "#26362d", false);
        tilePanel(s, 1.55);
      } else sash(p, 0, 1.4, 0.32, 0.5, k !== 3);
    }, a);
  }
  // the bell gable
  s.at([0, WALL_H + 0.05, APOTHEM - 0.06], () => {
    const curve = (x: number) => {
      const k = Math.abs(x) / 0.78;
      return k < 0.3 ? 1.12 : 0.36 + 0.55 * Math.pow(1 - (k - 0.3) / 0.7, 1.9);
    };
    profileWall(s, -0.78, 0.78, 18, 0, curve, -0.07, 0.07, WHITE);
    s.box([0, 0.73, 0.075], [0.2, 0.42, 0.01], "#59646d", "b");
    s.add(new THREE.CylinderGeometry(0.03, 0.08, 0.14, 8).translate(0, 0.73, 0.1), "#8a6a34");
    s.box([0, 1.14, 0], [0.58, 0.07, 0.22], LIME, "");
    s.box([0, 1.38, 0], [0.04, 0.42, 0.04], "#4a4f52");
    s.box([0, 1.45, 0], [0.24, 0.04, 0.04], "#4a4f52", "");
  });
  // low ribbed dome and its lantern
  const roof = (r0: number, r1: number, y: number, h: number, color: string) =>
    s.add(facet(new THREE.CylinderGeometry(r1, r0, h, 6, 1)).rotateY(Math.PI / 6).translate(0, y + h / 2, 0), color);
  roof(1.42, 1.42, WALL_H, 0.06, "#cfc8b8");
  roof(1.2, 0.85, WALL_H + 0.06, 0.32, "#62747f");
  roof(0.85, 0.24, WALL_H + 0.38, 0.22, "#6f828d");
  roof(0.22, 0.2, WALL_H + 0.58, 0.36, WHITE);
  roof(0.28, 0.02, WALL_H + 0.94, 0.24, LIME);
  strut(s, [0, WALL_H + 1.15, 0], [0, WALL_H + 1.45, 0], 0.014, 0.01, IRON, 4);
}

/** The feast: throwers on the roof, cavacas in the air, a net held up to them. */
function feast(b: MeshBuilder, [cx, , cz]: V3) {
  const roofY = WALL_H + 0.08;
  person(b, [cx + 0.92, roofY, cz + 0.62], 1.0, { top: "#c94f45", legs: "#2f3a4a", reach: true });
  person(b, [cx + 1.12, roofY, cz + 0.05], 1.5, { top: "#e9e4d6", legs: "#4a4036", reach: true, hair: "#6d4a2c" });
  const rnd = mulberry32(110);
  for (let i = 0; i < 9; i++) {
    const t = 0.12 + rnd() * 0.75;
    const x = cx + 1.3 + t * 1.5;
    b.add(new THREE.IcosahedronGeometry(0.05, 0).scale(1.3, 0.7, 1).translate(x, roofY + 1.0 + t * 0.7 - t * t * 2.2, cz + 0.4 + rnd() * 1.4), "#fbf3df");
  }
  const catcher = (x: number, z: number, rot: number, h: number, look: Parameters<typeof person>[3], net: string) => {
    person(b, [x, 0, z], rot, look);
    b.at([x, 0, z], () => {
      strut(b, [0.2, 0.75, 0.12], [0.2, h, 0.2], 0.014, 0.012, "#a78955", 5);
      b.add(new THREE.CylinderGeometry(0.2, 0.05, 0.34, 9, 1, true).translate(0.2, h + 0.14, 0.2), net);
      b.add(new THREE.CylinderGeometry(0.2, 0.05, 0.34, 9, 1, true).scale(-0.97, 1, 0.97).translate(0.2, h + 0.14, 0.2), net);
      b.add(new THREE.TorusGeometry(0.2, 0.014, 4, 12).rotateX(Math.PI / 2).translate(0.2, h + 0.31, 0.2), "#6b5840");
    }, rot);
  };
  catcher(cx + 2.35, cz + 1.0, -1.9, 2.0, { top: "#3f6cab", legs: "#3b3b3b", reach: true }, "#d9c48f");
  catcher(cx + 1.7, cz + 2.25, -2.6, 1.7, { top: "#e2b13c", legs: "#5a4a3a", reach: true, hair: "#8a5a30" }, "#8fb7a5");
  person(b, [cx + 0.4, 0, cz + 2.5], 2.9, { top: "#8d5f8a", legs: "#33404f", hair: "#c49a5a" });
}

// ── the fish market ─────────────────────────────────────────────────────────

const IRONWORK = "#2f4844";
const [MW, MD, MH] = [3.3, 2.5, 1.45];

/** A hipped roof from one rectangle up to a smaller one. */
function hip(b: MeshBuilder, y0: number, y1: number, [w0, d0]: [number, number], [w1, d1]: [number, number], color: string) {
  const c = (w: number, d: number, y: number): V3[] => [[-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]];
  const [lo, hi] = [c(w0, d0, y0), c(w1, d1, y1)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.poly([lo[i], lo[j], hi[j], hi[i]], color);
    b.poly([lo[j], lo[i], hi[i], hi[j]], "#39413f");
  }
}

function market(p: Parts) {
  const s = p.solid;
  s.box([0, 0.06, 0], [MW + 0.5, 0.12, MD + 0.5], STONE);
  const wall = (len: number, bays: number) => {
    const bay = len / bays;
    s.box([0, 0.32, 0], [len, 0.4, 0.06], "#8f4a38", "");
    p.glass.poly([[-len / 2, 0.52, 0], [len / 2, 0.52, 0], [len / 2, MH, 0], [-len / 2, MH, 0]], "#ffffff");
    for (let i = 0; i <= bays; i++) strut(s, [-len / 2 + i * bay, 0.1, 0.02], [-len / 2 + i * bay, MH, 0.02], 0.045, 0.035, IRONWORK, 6);
    for (const y of [0.54, 1.18, MH]) s.box([0, y, 0.02], [len, 0.04, 0.05], IRONWORK, "");
    for (let i = 0; i < bays * 2; i++) if (i % 2) s.box([-len / 2 + (i * bay) / 2, 0.86, 0.02], [0.022, 0.64, 0.03], IRONWORK, "bd");
    // cast brackets under the eaves
    for (let i = 0; i <= bays; i++) strut(s, [-len / 2 + i * bay, 1.12, 0.03], [-len / 2 + i * bay, 1.42, 0.34], 0.018, 0.018, IRONWORK, 4);
  };
  const sides: Array<[number, number, number, number, number]> = [
    [0, MD / 2, 0, MW, 4],
    [0, -MD / 2, Math.PI, MW, 4],
    [MW / 2, 0, Math.PI / 2, MD, 3],
    [-MW / 2, 0, -Math.PI / 2, MD, 3],
  ];
  for (const [x, z, rot, len, bays] of sides) atParts([s, p.glass], [x, 0, z], () => wall(len, bays), rot);
  const zinc = "#7d8c8c";
  hip(s, MH - 0.02, MH + 0.42, [MW + 0.9, MD + 0.9], [1.7, 1.0], zinc);
  // standing seams, and a pierced valance along the eaves
  for (let i = 0; i <= 12; i++) {
    const k = i / 12 - 0.5;
    for (const f of [-1, 1]) strut(s, [k * (MW + 0.9), MH, (f * (MD + 0.9)) / 2], [k * 1.7, MH + 0.44, f * 0.5], 0.014, 0.014, "#6c7b7b", 3);
  }
  for (const [x, z, rot, len] of [[0, (MD + 0.9) / 2, 0, MW + 0.9], [0, -(MD + 0.9) / 2, Math.PI, MW + 0.9], [(MW + 0.9) / 2, 0, Math.PI / 2, MD + 0.9], [-(MW + 0.9) / 2, 0, -Math.PI / 2, MD + 0.9]]) {
    s.at([x, MH - 0.03, z], () => {
      const n = Math.round(len / 0.17);
      for (let i = 0; i < n; i++) {
        const xi = -len / 2 + (len * i) / n;
        const xj = xi + len / n;
        s.poly([[(xi + xj) / 2, -0.13, 0.004], [xj, 0.03, 0.004], [xi, 0.03, 0.004]], IRONWORK);
      }
    }, rot);
  }
  // the raised lantern that lets the smell out
  atParts([s, p.glass], [0, MH + 0.4, 0], () => {
    for (const [x, z, rot, len] of [[0, 0.46, 0, 1.6], [0, -0.46, Math.PI, 1.6], [0.8, 0, Math.PI / 2, 0.92], [-0.8, 0, -Math.PI / 2, 0.92]]) {
      atParts([s, p.glass], [x, 0, z], () => {
        p.glass.poly([[-len / 2, 0, 0], [len / 2, 0, 0], [len / 2, 0.34, 0], [-len / 2, 0.34, 0]], "#ffffff");
        const n = Math.round(len / 0.23);
        for (let i = 0; i <= n; i++) s.box([-len / 2 + (len * i) / n, 0.17, 0.01], [0.03, 0.34, 0.03], IRONWORK, "bd");
      }, rot);
    }
    hip(s, 0.32, 0.62, [1.95, 1.3], [1.1, 0.06], zinc);
  });
}

/** Crates of the morning's catch on ice. */
function fishCrate(b: MeshBuilder, x: number, y: number, z: number, rot: number, seed: number) {
  const rnd = mulberry32(seed);
  b.at([x, y, z], () => {
    b.box([0, 0.09, 0], [0.52, 0.18, 0.36], ["#3f7fb0", "#c9b58a", "#cf6a4a"][seed % 3]);
    b.box([0, 0.185, 0], [0.46, 0.02, 0.3], "#eef4f6");
    for (let i = 0; i < 6; i++) {
      const fx = -0.18 + i * 0.072;
      const tone = seed % 3 === 2 ? "#d98a78" : i % 2 ? "#8fa3b0" : "#b9c6cd";
      b.add(new THREE.IcosahedronGeometry(0.03, 0).scale(1, 0.7, 3.4).translate(fx, 0.21, (rnd() - 0.5) * 0.05), tone);
      b.poly([[fx - 0.03, 0.215, -0.15], [fx, 0.215, -0.09], [fx + 0.03, 0.215, -0.15]], tone);
    }
  }, rot);
}

/** A varina, basket of sardines on her head. */
function varina(b: MeshBuilder, x: number, z: number, rot: number) {
  person(b, [x, 0, z], rot, { top: "#b8434a", legs: "#2d2d33", cape: "#35506e", hair: "#e8dcc0", reach: true });
  b.at([x, 0, z], () => {
    b.add(new THREE.CylinderGeometry(0.21, 0.15, 0.1, 10).translate(0.02, 1.08, 0.01), "#b08a4e");
    for (let i = 0; i < 6; i++) b.add(new THREE.IcosahedronGeometry(0.03, 0).scale(3, 0.8, 1).rotateY(i).translate(Math.cos(i) * 0.07, 1.145, Math.sin(i * 1.9) * 0.08), "#a9bac4");
  }, rot);
}

// ── the island ──────────────────────────────────────────────────────────────

const HOUSES: Array<RowHouse & { x: number }> = [
  { x: -4.1, w: 1.55, d: 1.9, floors: 2, color: "#d9584a", door: WHITE },
  { x: -2.5, w: 1.6, d: 2.1, floors: 2, color: "#f4efe2", door: "#2f6f9e", tiles: "#4a7ab8" },
  { x: -0.8, w: 1.75, d: 2.2, floors: 3, color: "#f0c64c", door: "#2d5b46", balconies: true },
  { x: 0.92, w: 1.65, d: 2.2, floors: 2, color: "#86aecf", door: WHITE, gable: true },
  { x: 2.6, w: 1.65, d: 2.1, floors: 3, color: "#e9a58c", door: "#6d3a30", balconies: true },
  { x: 4.2, w: 1.5, d: 1.9, floors: 2, color: "#7fae8c", door: "#f0e6d0" },
];

function build() {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  const all = [p.solid, p.glass, p.roof];
  const ground = quay(p.solid, quayCorners(1));
  const rnd = mulberry32(61);
  for (const hs of HOUSES) atParts(all, [hs.x, 0, -4.15 + 0.035 * hs.x * hs.x], () => rowHouse(p, hs, rnd), -0.05 * hs.x);
  const chapelAt: V3 = [-3.05, 0, 0.35];
  atParts(all, chapelAt, () => chapel(p), 0.18);
  feast(p.solid, chapelAt);
  atParts(all, [3.25, 0, 0.35], () => market(p), -0.12);
  for (let i = 0; i < 5; i++) fishCrate(p.solid, 2.0 + i * 0.62, 0, 2.5 - i * 0.06, 0.1 * (i - 2), i);
  fishCrate(p.solid, 2.65, 0.2, 2.44, 0.2, 7);
  varina(p.solid, 1.45, 3.35, 0.4);
  person(p.solid, [2.75, 0, 3.15], 2.9, { top: "#e8e3d5", legs: "#4b5560" });
  // a small tiled drinking fountain against the quarter's back wall
  atParts(all, [0.1, 0, -2.45], () => {
    p.solid.box([0, 0.5, 0], [0.8, 1.0, 0.16], STONE);
    p.solid.at([0, 0.62, 0.085], () => azulejo(p.solid, 0.6, -0.3, 0.3, TILE_BLUE, 0.15));
    p.solid.box([0, 0.14, 0.24], [0.8, 0.28, 0.36], STONE);
    p.solid.box([0, 0.283, 0.24], [0.64, 0.01, 0.22], "#5f97a8");
  });
  leafTree(p.solid, [-5.7, 0, -1.9], 1.9, 2);
  leafTree(p.solid, [5.75, 0, -1.5], 2.1, 5);
  leafTree(p.solid, [-4.9, 0, 3.4], 1.7, 8);
  for (const x of [-3.2, -1.6, 1.6, 3.2]) bollard(p.solid, x, 6.35 - 0.05 * x * x);
  return { ...ground, solid: p.solid.build(), glass: p.glass.build(), roof: p.roof.build() };
}

let island: ReturnType<typeof build> | null = null;

/** The Beira-Mar landmark, quay included. */
export default function Ria() {
  const g = (island ??= build());
  const m = islandMaterials();
  return (
    <>
      <mesh geometry={g.top} material={m.paving} receiveShadow />
      <mesh geometry={g.wall} material={m.quay} receiveShadow />
      <mesh geometry={g.solid} material={m.solid} castShadow receiveShadow />
      <mesh geometry={g.roof} material={m.roof} castShadow receiveShadow />
      <mesh geometry={g.glass} material={getWindowGlassMaterial()} />
      <Lamppost position={[0.95, 0, 4.6]} s={0.9} power={1.6} />
    </>
  );
}
