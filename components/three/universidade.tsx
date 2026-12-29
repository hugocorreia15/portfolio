"use client";

import * as THREE from "three";
import { Foliage, foliageMaterial } from "@/lib/foliage";
import { atParts, type Parts, STONE, WHITE } from "@/lib/houseParts";
import { islandGround, SEABED } from "@/lib/islandGround";
import { BRICK_TILE, islandMaterials } from "@/lib/islandMaterials";
import { MeshBuilder } from "@/lib/meshBuilder";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { ball, cypress, leafTree, palmCrown, palmTrunk, person, strut } from "@/lib/scenery";
import { Lamppost } from "@/components/three/props";

/**
 * Cais da Universidade: the Aveiro campus. Siza's library with its bowed brick
 * wall and rows of skylights, his water tower, a slit-windowed department
 * block, the reflecting pool and students in capes on the lawn.
 * +z faces the canal, y = 0 is the quay.
 */

type V3 = [number, number, number];
const { smoothstep, lerp } = THREE.MathUtils;

const BRICK = "#ffd8bd";
const BRICK_DARK = "#e2b094";
const CONCRETE = "#d9d5ca";

// ── the lawn ────────────────────────────────────────────────────────────────

export const outline = (a: number) => 7.25 + 0.16 * Math.sin(a * 2 + 0.4) + 0.14 * Math.sin(a * 3 + 2) + 0.06 * Math.sin(a * 7);
export const groundY = (x: number, z: number) => SEABED * (1 - smoothstep(outline(Math.atan2(z, x)) - Math.hypot(x, z), 0, 0.75));

const LAWN = new THREE.Color("#86a653");
const MOWN = new THREE.Color("#96b45f");
const BANK = new THREE.Color("#75684a");
const lawnGeometry = () =>
  islandGround(outline, groundY, (c, x, y, z) => {
    c.lerpColors(LAWN, MOWN, 0.5 + 0.5 * Math.sin((x * 0.7 + z) * 2.1));
    c.lerp(BANK, 1 - smoothstep(y, -0.55, -0.08));
  });

// ── the library ─────────────────────────────────────────────────────────────

const LW = 5.6;
const LD = 2.7;
const LH = 2.5;
/** The front wall bows inward, as if leaning away from the marsh wind. */
const bow = (x: number) => -0.62 * Math.cos((x / (LW / 2)) * (Math.PI / 2)) ** 1.4;
const slope = (x: number) => Math.atan((bow(x + 0.01) - bow(x - 0.01)) / 0.02);

function library(p: Parts, brick: MeshBuilder) {
  const s = p.solid;
  const n = 18;
  const x = (i: number) => -LW / 2 + (LW * i) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [x(i), x(i + 1)];
    const [za, zb] = [bow(a), bow(b)];
    // world-length uvs keep the courses level round the curve
    const uv = (u: number, v: number): [number, number] => [u * BRICK_TILE, v * BRICK_TILE];
    brick.poly([[a, 0.3, za], [b, 0.3, zb], [b, LH, zb], [a, LH, za]], BRICK, [uv(a, 0.3), uv(b, 0.3), uv(b, LH), uv(a, LH)]);
    s.poly([[a, 0, za + 0.03], [b, 0, zb + 0.03], [b, 0.3, zb + 0.03], [a, 0.3, za + 0.03]], CONCRETE);
    s.poly([[a, 0.3, za + 0.03], [b, 0.3, zb + 0.03], [b, 0.3, zb], [a, 0.3, za]], CONCRETE);
    s.poly([[a, LH, za + 0.04], [b, LH, zb + 0.04], [b, LH + 0.08, zb + 0.04], [a, LH + 0.08, za + 0.04]], CONCRETE);
    s.poly([[a, LH + 0.08, za + 0.04], [b, LH + 0.08, zb + 0.04], [b, LH + 0.08, -LD], [a, LH + 0.08, -LD]], "#cfcabd");
  }
  brick.box([0, LH / 2, -LD + 0.05], [LW, LH, 0.1], BRICK);
  for (const k of [-1, 1]) brick.box([k * (LW / 2 - 0.05), LH / 2, -LD / 2], [0.1, LH, LD], BRICK);
  s.box([0, LH + 0.04, -LD - 0.01], [LW + 0.04, 0.08, 0.06], CONCRETE);
  // the long strip window that follows the bow, and two stray ones
  const strip = (x0: number, x1: number, y0: number, y1: number, m: number) => {
    for (let i = 0; i < m; i++) {
      const [a, b] = [lerp(x0, x1, i / m), lerp(x0, x1, (i + 1) / m)];
      const [za, zb] = [bow(a) + 0.02, bow(b) + 0.02];
      p.glass.poly([[a, y0, za], [b, y0, zb], [b, y1, zb], [a, y1, za]], "#ffffff");
      s.at([a, (y0 + y1) / 2, za], () => s.box([0, 0, 0.005], [0.03, y1 - y0, 0.03], CONCRETE, "bd"), -slope(a));
      for (const y of [y0, y1]) {
        s.poly([[a, y - 0.025, za + 0.035], [b, y - 0.025, zb + 0.035], [b, y + 0.025, zb + 0.035], [a, y + 0.025, za + 0.035]], CONCRETE);
        s.poly([[a, y + 0.025, za + 0.035], [b, y + 0.025, zb + 0.035], [b, y + 0.025, zb - 0.03], [a, y + 0.025, za - 0.03]], CONCRETE);
      }
    }
  };
  strip(-2.3, 1.1, 1.5, 1.86, 14);
  strip(1.65, 2.25, 0.95, 1.3, 3);
  strip(-2.2, -1.5, 0.72, 1.0, 3);
  // white entrance block cantilevered at the end, with its sheltering slab
  s.box([LW / 2 + 0.42, 1.72, -0.95], [0.86, 1.72, 1.7], WHITE, "");
  s.box([LW / 2 + 0.5, 0.84, -0.7], [1.25, 0.09, 2.3], CONCRETE, "");
  strut(s, [LW / 2 + 0.95, 0, 0.3], [LW / 2 + 0.95, 0.82, 0.3], 0.05, 0.05, CONCRETE, 8);
  atParts([s, p.glass], [LW / 2 + 0.42, 0, -0.62], () => {
    p.glass.poly([[-0.4, 0.04, 0], [0.4, 0.04, 0], [0.4, 0.8, 0], [-0.4, 0.8, 0]], "#ffffff");
    for (const dx of [-0.4, 0, 0.4]) s.box([dx, 0.42, 0.01], [0.03, 0.78, 0.03], "#4a4f52", "bd");
  });
  p.glass.poly([[LW / 2 + 0.12, 1.65, -0.095], [LW / 2 + 0.72, 1.65, -0.095], [LW / 2 + 0.72, 2.1, -0.095], [LW / 2 + 0.12, 2.1, -0.095]], "#ffffff");
  // drum skylights over the reading rooms
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 3; j++) {
      const [sx, sz] = [-2.35 + i * 0.585, -1.0 - j * 0.62];
      s.add(new THREE.CylinderGeometry(0.17, 0.19, 0.22, 10, 1, true).translate(sx, LH + 0.18, sz), WHITE);
      p.glass.add(new THREE.CircleGeometry(0.165, 10).rotateX(-Math.PI / 2).translate(sx, LH + 0.285, sz), "#ffffff");
    }
  }
}

// ── department block and portico ────────────────────────────────────────────

function department(p: Parts, brick: MeshBuilder) {
  const s = p.solid;
  const [w, d, h] = [3.3, 2.0, 2.05];
  brick.box([0, h / 2, 0], [w, h, d], BRICK);
  brick.box([-0.7, h + 0.16, -0.2], [1.2, 0.34, 1.1], BRICK_DARK);
  s.box([0, h + 0.03, 0], [w + 0.08, 0.07, d + 0.08], CONCRETE);
  s.box([-0.7, h + 0.35, -0.2], [1.26, 0.05, 1.16], CONCRETE);
  s.box([0, 0.06, 0], [w + 0.06, 0.12, d + 0.06], CONCRETE);
  const face = (len: number, count: number) => {
    const step = (len - 0.3) / count;
    for (let i = 0; i < count; i++) {
      const cx = -len / 2 + 0.15 + step * (i + 0.5);
      const hw = step * 0.27;
      // deep slits between brick fins
      p.glass.poly([[cx - hw, 0.3, 0.012], [cx + hw, 0.3, 0.012], [cx + hw, 1.75, 0.012], [cx - hw, 1.75, 0.012]], i % 4 === 2 ? "#5a6a70" : "#ffffff");
      s.box([cx, 1.02, 0.015], [hw * 2, 0.14, 0.02], CONCRETE, "b");
      brick.box([cx + step / 2, 1.02, 0.05], [step * 0.3, 1.6, 0.12], BRICK_DARK, "b");
    }
    s.box([0, 1.8, 0.05], [len - 0.2, 0.07, 0.14], CONCRETE, "b");
  };
  atParts([s, p.glass, brick], [0, 0, d / 2], () => face(w, 8));
  atParts([s, p.glass, brick], [w / 2, 0, 0], () => face(d, 5), Math.PI / 2);
  atParts([s, p.glass, brick], [-w / 2, 0, 0], () => face(d, 5), -Math.PI / 2);
  atParts([s, p.glass, brick], [0, 0, -d / 2], () => face(w, 8), Math.PI);
}

/** The covered way that strings the departments together. */
function portico(b: MeshBuilder, x0: number, x1: number, z: number) {
  b.box([(x0 + x1) / 2, 1.0, z], [x1 - x0, 0.08, 0.72], WHITE, "");
  const n = Math.round((x1 - x0) / 0.62);
  for (let i = 0; i <= n; i++) b.box([lerp(x0 + 0.1, x1 - 0.1, i / n), 0.48, z + 0.24], [0.08, 0.96, 0.08], WHITE);
}

/** Siza's water tower: a tank held up by one blade wall and one thin column. */
function waterTower(b: MeshBuilder) {
  const h = 5.6;
  b.box([0, 0.08, 0], [1.7, 0.16, 1.1], CONCRETE);
  b.box([-0.42, h / 2, 0], [0.2, h, 0.78], CONCRETE);
  strut(b, [0.48, 0.1, 0], [0.48, h, 0], 0.075, 0.075, "#c9c4b7", 10);
  b.box([0, h + 0.5, 0], [1.55, 1.04, 1.1], CONCRETE, "");
  b.box([0, h + 1.04, 0], [1.62, 0.06, 1.17], "#c2bdb0", "");
  for (const y of [0.2, 0.5, 0.8]) b.box([0, h + y, 0], [1.565, 0.018, 1.115], "#b5b0a3", "");
  // service ladder up the blade
  for (const z of [-0.07, 0.07]) b.box([-0.54, h / 2 + 0.2, z], [0.02, h - 0.2, 0.02], "#6d7478");
  for (let i = 0; i < 26; i++) b.box([-0.54, 0.4 + i * 0.205, 0], [0.015, 0.015, 0.14], "#6d7478", "");
  for (const x of [-0.6, 0.6]) strut(b, [x, h + 1.07, 0.4], [x, h + 1.5, 0.4], 0.01, 0.006, "#6d7478", 4);
}

// ── the garden ──────────────────────────────────────────────────────────────

const POOL: [number, number, number, number] = [2.85, 1.35, 3.5, 1.7];

function pool(b: MeshBuilder, brick: MeshBuilder, water: MeshBuilder) {
  const [x, z, w, d] = POOL;
  for (const k of [-1, 1]) {
    brick.box([x, 0.12, z + k * (d / 2)], [w + 0.2, 0.24, 0.2], BRICK, "");
    brick.box([x + k * (w / 2), 0.12, z], [0.2, 0.24, d - 0.2], BRICK, "");
    b.box([x, 0.255, z + k * (d / 2)], [w + 0.24, 0.04, 0.24], CONCRETE, "");
    b.box([x + k * (w / 2), 0.255, z], [0.24, 0.04, d - 0.24], CONCRETE, "");
  }
  water.poly([[x - w / 2, 0.17, z + d / 2], [x + w / 2, 0.17, z + d / 2], [x + w / 2, 0.17, z - d / 2], [x - w / 2, 0.17, z - d / 2]], "#6fa3b3");
  for (let i = 0; i < 5; i++) {
    const jx = x - 1.2 + i * 0.6;
    strut(water, [jx, 0.17, z], [jx, 0.62 + 0.12 * (i % 2), z], 0.025, 0.008, "#e4f1f4", 5);
  }
}

/** A slab path across the grass. */
function slabs(b: MeshBuilder, from: [number, number], to: [number, number], w: number) {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const len = Math.hypot(dx, dz);
  const n = Math.round(len / 0.46);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    b.at([from[0] + dx * t, 0.02, from[1] + dz * t], () => b.box([0, 0, 0], [w, 0.05, (len / n) * 0.93], i % 3 ? "#d8d2c2" : "#cdc6b5"), Math.atan2(dx, dz));
  }
}

const BLACK = "#1d1d22";
/** A student in capa e batina, coloured ribbons on the shoulder. */
function caped(b: MeshBuilder, x: number, z: number, rot: number, ribbon: string, reach = false) {
  person(b, [x, 0.04, z], rot, { top: BLACK, legs: BLACK, cape: BLACK, reach });
  b.at([x, 0.04, z], () => {
    b.box([0.06, 0.66, 0.115], [0.035, 0.22, 0.012], ribbon, "");
    b.box([0, 0.79, 0.09], [0.09, 0.07, 0.03], "#f4f1e8", "");
  }, rot);
}

function flag(b: MeshBuilder, x: number, z: number) {
  strut(b, [x, 0, z], [x, 3.3, z], 0.035, 0.022, "#e6e3da", 6);
  ball(b, [x, 3.33, z], 0.045, "#d9a441");
  // caught mid-flutter, both faces
  const n = 6;
  const at = (i: number, y: number): V3 => [x + 0.03 + i * 0.14, y - i * 0.012, z + 0.07 * Math.sin(i * 1.1)];
  for (let i = 0; i < n; i++) {
    const quad: V3[] = [at(i, 2.68), at(i + 1, 2.68), at(i + 1, 3.22), at(i, 3.22)];
    b.poly(quad, "#159a5b");
    b.poly([...quad].reverse(), "#128a51");
  }
}

const PALMS: Array<[number, number, number]> = [
  [-5.75, 0.75, 2.5],
  [-4.55, 1.35, 2.8],
  [-3.35, 1.95, 2.4],
];

function build() {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  const brick = new MeshBuilder(BRICK_TILE);
  const water = new MeshBuilder();
  const s = p.solid;
  atParts([s, p.glass, brick], [-2.35, 0, -1.55], () => library(p, brick), 0.16);
  atParts([s, p.glass, brick], [3.0, 0, -3.0], () => department(p, brick), -0.12);
  s.at([5.35, 0, -0.95], () => waterTower(s), 0.25);
  portico(s, 1.25, 4.4, -1.35);
  pool(s, brick, water);
  slabs(s, [0, 7.0], [0, 0.1], 1.25);
  slabs(s, [0.3, 0.0], [4.4, -0.55], 0.8);
  slabs(s, [-0.4, 0.05], [-4.6, -0.35], 0.7);
  caped(s, -0.95, 2.5, 0.7, "#e2b13c");
  caped(s, -0.5, 2.85, -2.3, "#3f7fc0", true);
  caped(s, -1.25, 3.05, 1.7, "#c94f45");
  person(s, [1.55, 0.28, 2.3], 0.2, { top: "#e2b13c", legs: "#3b4a63", sit: true });
  person(s, [2.05, 0.28, 2.3], -0.2, { top: "#8fb7a5", legs: "#2f3a4a", hair: "#b98a4e", sit: true });
  person(s, [0.15, 0.04, 0.9], 3.0, { top: "#c65a4a", legs: "#4b5560" });
  s.box([0.15, 0.68, 1.04], [0.2, 0.28, 0.12], "#2f5f9e", ""); // backpack
  flag(s, 1.35, 4.15);
  const crowns = new Foliage();
  const rnd = mulberry32(73);
  PALMS.forEach(([x, z, h], i) => {
    palmTrunk(s, [x, 0, z], h, i % 2 ? 1 : -1);
    palmCrown(crowns, rnd, [x, 0, z], h, i % 2 ? 1 : -1);
  });
  cypress(s, [5.25, 0, 1.0], 2.2, 3);
  cypress(s, [5.2, 0, 2.3], 1.9, 9);
  leafTree(s, [-4.2, 0, 3.75], 1.7, 2);
  leafTree(s, [3.3, 0, 4.4], 1.6, 5);
  // stone edge where the path meets the pier
  s.box([0, -0.34, 6.96], [1.3, 0.66, 0.14], STONE, "");
  return {
    lawn: lawnGeometry(),
    solid: s.build(),
    glass: p.glass.build(),
    brick: brick.build(),
    water: water.build(),
    palms: crowns.build(),
  };
}

let island: ReturnType<typeof build> | null = null;

/** The campus, lawn included. */
export default function Universidade() {
  const g = (island ??= build());
  const m = islandMaterials();
  return (
    <>
      <mesh geometry={g.lawn} material={m.ground} receiveShadow />
      <mesh geometry={g.solid} material={m.solid} castShadow receiveShadow />
      <mesh geometry={g.brick} material={m.brick} castShadow receiveShadow />
      <mesh geometry={g.water} material={m.water} />
      <mesh geometry={g.glass} material={getWindowGlassMaterial()} />
      <mesh geometry={g.palms} material={foliageMaterial()} castShadow />
      <Lamppost position={[-1.05, 0, 4.7]} s={0.9} power={1.6} />
    </>
  );
}
