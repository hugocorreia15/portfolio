"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { Foliage, foliageMaterial, grassTuft } from "@/lib/foliage";
import { type Parts, pitchedRoof, PLANKS, sash, STONE, stripedWall } from "@/lib/houseParts";
import { islandGround, SEABED } from "@/lib/islandGround";
import { MeshBuilder } from "@/lib/meshBuilder";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { NO_MIRROR_LAYER } from "@/lib/reflection";
import { getSurface, getTexture } from "@/lib/textures";
import { Lamppost } from "@/components/three/props";
import { Flamingos } from "@/components/three/wildlife";

/**
 * A marinha: a low marsh island given over to salt pans, with the crimson
 * double-gabled salt warehouse of the Canal de São Roque, the season's heaps
 * and two marnotos raking. Local space as in Costa Nova: y = 0 is the quay
 * level, +z faces the canal.
 */

type V3 = [number, number, number];
const { smoothstep, lerp } = THREE.MathUtils;

const SALT = "#fbfaf6";
const MUD = "#8a7857";
const BOARD = "#5b4a35";

// ── the marsh ───────────────────────────────────────────────────────────────

function outline(a: number) {
  return 7.35 - 0.2 * Math.max(0, Math.sin(a)) + 0.24 * Math.sin(a * 2 + 0.6) + 0.17 * Math.sin(a * 5 + 1) + 0.08 * Math.sin(a * 9);
}

const inwardAt = (x: number, z: number) => outline(Math.atan2(z, x)) - Math.hypot(x, z);

/** Flat inside, with a grassy bank all round that slumps into the ria. */
function groundY(x: number, z: number) {
  const d = inwardAt(x, z);
  const bank = 0.2 * Math.exp(-(((d - 1.35) / 0.4) ** 2)) * smoothstep(Math.abs(x), 0.7, 1.4);
  return SEABED * (1 - smoothstep(d, 0, 1.25)) + bank;
}

const GRASSY = new THREE.Color("#868a56");
const EARTH = new THREE.Color("#b09b74");
const SLIME = new THREE.Color("#5d5238");
const marshGeometry = () =>
  islandGround(outline, groundY, (c, x, y, z) => {
    const patch = 0.5 + 0.5 * Math.sin(x * 1.9 + Math.sin(z * 1.3) * 2);
    c.lerpColors(EARTH, GRASSY, (1 - smoothstep(inwardAt(x, z), 1.3, 2.5)) * (0.55 + 0.45 * patch));
    c.lerp(SLIME, 1 - smoothstep(y, -0.6, -0.15));
  });

// ── the pans ────────────────────────────────────────────────────────────────

const BRINE = 0.055;
const RIM = 0.1;
/** Colours of brine at every stage: algae rose, clay, sky grey, crusting white. */
const BRINES = ["#c79c8a", "#b9a98a", "#93aab2", "#a9b9ba", "#c4b59c", "#b5806a", "#d8d3c6", "#86a0ac"];

const PAN_X: Array<[number, number]> = [
  [-5.5, -3.2],
  [-3.05, -0.85],
  [0.85, 3.05],
  [3.2, 5.5],
];
const PAN_Z0 = -2.35;
const PAN_D = 0.98;
const PAN_ROWS = 7;

function pans(solid: MeshBuilder, brine: MeshBuilder) {
  const rnd = mulberry32(2024);
  PAN_X.forEach(([a0, a1], c) => {
    for (let r = 0; r < PAN_ROWS; r++) {
      const [z0, z1] = [PAN_Z0 + r * PAN_D, PAN_Z0 + (r + 1) * PAN_D];
      // outer pans stop short of the bank, following the shore
      const side = Math.sign(a0);
      const near = Math.min(Math.abs(a0), Math.abs(a1));
      let far = Math.max(Math.abs(a0), Math.abs(a1));
      while (far > near && Math.min(inwardAt(side * far, z0), inwardAt(side * far, z1)) < 1.5) far -= 0.1;
      if (far - near < 0.8) continue;
      const [x0, x1] = side < 0 ? [-far, -near] : [near, far];
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const [w, d] = [x1 - x0, PAN_D];
      const color = BRINES[Math.floor(rnd() * BRINES.length)];
      brine.poly([[x0, BRINE, z1], [x1, BRINE, z1], [x1, BRINE, z0], [x0, BRINE, z0]], color);
      // thin boards between pans, clay dikes between columns
      for (const z of [z0, z1]) solid.box([cx, RIM / 2, z], [w, RIM + 0.02, 0.05], BOARD);
      for (const x of [x0, x1]) solid.box([x, RIM / 2, cz], [0.13, RIM + 0.05, d + 0.06], MUD);
      // the crust creeps in from the edges
      const crusts = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < crusts; i++) {
        const [px, pz] = [lerp(x0 + 0.35, x1 - 0.35, rnd()), rnd() > 0.5 ? z0 + 0.14 : z1 - 0.14];
        const [rx, rz] = [0.15 + rnd() * 0.35, 0.05 + rnd() * 0.08];
        const blob: V3[] = Array.from({ length: 9 }, (_, k) => {
          const a = (-k / 9) * Math.PI * 2;
          const j = 0.75 + rnd() * 0.35;
          return [px + Math.cos(a) * rx * j, BRINE + 0.006, pz + Math.sin(a) * rz * j];
        });
        solid.poly(blob, "#ece6da");
      }
      // raked salt waits in little cones along the inner dike
      if ((c === 1 || c === 2) && rnd() > 0.25) {
        const hx = c === 1 ? x1 + 0.02 : x0 - 0.02;
        heap(solid, [hx, RIM + 0.02, cz], 0.17 + rnd() * 0.05, 0.2 + rnd() * 0.06, 8, r * 7 + c);
      }
    }
  });
}

/** A cone of salt, slumped and uneven, smooth-shaded. */
function heap(b: MeshBuilder, [x, y, z]: V3, r: number, h: number, segs: number, seed: number) {
  // rounded summit, straight flanks, a skirt spreading at the foot
  const profile = [[0.001, 1], [0.1, 0.95], [0.34, 0.68], [0.66, 0.34], [0.88, 0.1], [1, -0.04]].map(
    ([pr, py]) => new THREE.Vector2(pr * r, py * h)
  );
  const g = new THREE.LatheGeometry(profile.reverse(), segs);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.06 * Math.sin(a * 3 + seed) + 0.035 * Math.sin(a * 7 + seed * 2.3 + p.getY(i) * 4);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  b.add(g.translate(x, y, z), SALT);
}

// ── the warehouse ───────────────────────────────────────────────────────────

const CRIMSON = "#9c2f38";
const CRIMSON_ALT = "#8c2932";
const TIMBER = "#6e1f28";

function warehouse(p: Parts) {
  const s = p.solid;
  const [w, d, eave, rise] = [2.15, 2.5, 1.95, 0.62];
  for (const k of [-1, 1]) {
    const at = (y: number, z: number, draw: () => void, rot = 0) =>
      s.at([(k * w) / 2, y, z], () => p.glass.at([(k * w) / 2, y, z], () => p.roof.at([(k * w) / 2, y, z], draw, rot), rot), rot);
    at(0.12, d / 2, () => {
      stripedWall(s, w, eave, rise, CRIMSON, "h", CRIMSON_ALT);
      // the beam between the floors, big plank doors below, a window above
      s.box([0, 1.12, 0.03], [w, 0.07, 0.07], STONE, "b");
      s.box([0, 0.5, 0.02], [1.36, 1.04, 0.05], TIMBER, "b");
      for (let i = 0; i < 8; i++) s.box([-0.56 + i * 0.16, 0.49, 0.05], [0.14, 0.98, 0.03], i % 2 ? CRIMSON : "#a53640", "b");
      s.box([0, 0.49, 0.07], [0.025, 0.98, 0.02], "#2e1a1a", "b");
      for (const y of [0.22, 0.78]) s.box([0, y, 0.07], [1.26, 0.05, 0.02], TIMBER, "b");
      sash(p, 0, 1.62, 0.36, 0.42, k > 0);
    });
    at(0.12, -d / 2, () => stripedWall(s, w, eave, rise, CRIMSON, "h", CRIMSON_ALT), Math.PI);
    at(0.12, 0, () => pitchedRoof(p, { w, d, eave, rise, color: TIMBER }));
    s.at([k * w, 0.12, 0], () => stripedWall(s, d, eave, 0, CRIMSON, "h", CRIMSON_ALT), (k * Math.PI) / 2);
  }
  s.box([0, -0.12, 0], [2 * w + 0.08, 0.5, d + 0.08], STONE);
  // the sign over the doors
  s.box([0, 1.36, d / 2 + 0.03], [0.6, 0.2, 0.04], "#efe8d6", "b");
  for (const y of [1.4, 1.33]) s.box([0, y, d / 2 + 0.052], [0.44, 0.025, 0.01], "#4a4038", "b");
  // threshold spilling salt
  heap(s, [-1.0, 0, d / 2 + 0.42], 0.42, 0.34, 12, 3);
}

// ── walkway, salt table, tools ──────────────────────────────────────────────

const WALK_END = 7.05;
const WALK_START = -2.3;
/** Level with the pier's deck at the shore, then up over the dikes. */
const walkY = (z: number) => lerp(0.16, -0.03, smoothstep(z, 5.3, 6.9));

function walkway(b: MeshBuilder) {
  const n = 46;
  const step = (WALK_END - WALK_START) / n;
  for (let i = 0; i < n; i++) {
    const z = WALK_START + step * (i + 0.5);
    b.box([0, walkY(z), z], [1.16, 0.06, step * 0.86], PLANKS[(i * 5) % 3], "");
  }
  for (const x of [-0.45, 0.45]) {
    b.box([x, 0.05, 1.5], [0.1, 0.13, 7.4], "#5c4629", "");
    for (const z of [5.6, 6.25, 6.9]) b.add(new THREE.CylinderGeometry(0.06, 0.07, 1.4, 7).translate(x, -0.74, z), "#54391f");
  }
  // weathered hand rails, as on the Troncalhada boardwalk
  const [r0, r1] = [-2.1, 5.2];
  for (const x of [-0.55, 0.55]) {
    for (const y of [0.4, 0.62]) b.box([x, y, (r0 + r1) / 2], [0.05, 0.06, r1 - r0], "#7d6a50", "");
    for (let i = 0; i <= 6; i++) b.box([x, 0.37, lerp(r0, r1, i / 6)], [0.08, 0.6, 0.08], "#6b5840");
  }
}

/** The wooden table where flor de sal drains. */
function saltTable(b: MeshBuilder, x: number, z: number, rotY: number) {
  b.at([x, 0.02, z], () => {
    for (const kx of [-0.36, 0.36]) for (const kz of [-0.22, 0.22]) b.box([kx, 0.19, kz], [0.07, 0.38, 0.07], BOARD);
    b.box([0, 0.38, 0], [0.92, 0.05, 0.6], "#6d5a41", "");
    for (const k of [-1, 1]) {
      b.box([0, 0.45, k * 0.29], [0.92, 0.13, 0.04], "#6d5a41", "");
      b.box([k * 0.45, 0.45, 0], [0.04, 0.13, 0.6], "#6d5a41", "");
    }
    heap(b, [0, 0.4, 0], 0.33, 0.34, 12, 9);
  }, rotY);
}

/** A marnoto in straw hat and rolled trousers, pulling salt with his rodo. */
function marnoto(b: MeshBuilder, x: number, z: number, rotY: number, shirt: string) {
  const skin = "#b77f5c";
  const limb = (from: V3, to: V3, r0: number, r1: number, color: string) => {
    const [a, c] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const dir = c.clone().sub(a);
    const g = new THREE.CylinderGeometry(r1, r0, dir.length(), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    b.add(g.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2), color);
  };
  b.at([x, BRINE - 0.01, z], () => {
    for (const k of [-1, 1]) {
      const foot: V3 = [k * 0.075, 0, k * 0.09];
      const knee: V3 = [k * 0.07, 0.24, k * 0.06 + 0.03];
      limb(foot, knee, 0.026, 0.036, skin);
      limb(knee, [k * 0.055, 0.48, 0], 0.052, 0.066, "#4b5560");
      limb([k * 0.12, 0.76, 0.08], [k * 0.13, 0.6, 0.2], 0.034, 0.028, shirt);
      limb([k * 0.13, 0.6, 0.2], [k * 0.02, 0.57, 0.32], 0.024, 0.02, skin);
    }
    limb([0, 0.45, 0], [0, 0.8, 0.09], 0.105, 0.115, shirt);
    b.add(new THREE.SphereGeometry(0.075, 9, 7).translate(0, 0.92, 0.13), skin);
    b.add(new THREE.CylinderGeometry(0.17, 0.185, 0.018, 12).translate(0, 0.955, 0.13), "#d9bf82");
    b.add(new THREE.CylinderGeometry(0.066, 0.086, 0.085, 10).translate(0, 1.0, 0.13), "#d2b676");
    // the rake: a long pole ending in a wide board
    limb([0, 0.68, 0.14], [0, 0.03, 1.08], 0.013, 0.013, "#a78955");
    b.box([0, 0.05, 1.08], [0.44, 0.1, 0.025], "#8b6f45", "");
    heap(b, [0, -0.01, 0.97], 0.16, 0.08, 8, 5);
  }, rotY);
}

// ── component ───────────────────────────────────────────────────────────────

function marshGrass() {
  const f = new Foliage();
  const rnd = mulberry32(515);
  const root = new THREE.Color("#66703a");
  const tips = ["#a5ad5c", "#8c9a4c", "#c2b873"].map((c) => new THREE.Color(c));
  for (let placed = 0, tries = 0; placed < 230 && tries < 9000; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = outline(a) - 0.75 - rnd() * 1.0;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    // thick clumps, bare stretches between them, the landing kept clear
    if (Math.sin(a * 7 + 1) + Math.sin(a * 13) < rnd() * 1.6 - 0.9 || (Math.abs(x) < 1 && z > 0)) continue;
    grassTuft(f, rnd, [x, groundY(x, z) - 0.03, z], 0.26 + rnd() * 0.34, root, tips);
    placed++;
  }
  return f.build();
}

const FLAMINGOS: Array<{ position: V3; rotY: number }> = [
  { position: [-4.4, BRINE, 1.9], rotY: 0.6 },
  { position: [-3.8, BRINE, 2.3], rotY: 2.4 },
  { position: [-4.8, BRINE, 0.9], rotY: -0.9 },
  { position: [-2.1, BRINE, 3.1], rotY: 1.8 },
  { position: [4.0, BRINE, 2.0], rotY: -2.6 },
  { position: [4.5, BRINE, 1.3], rotY: -0.4 },
  { position: [2.3, BRINE, 3.4], rotY: 0.9 },
];

function buildSalinas() {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  const brine = new MeshBuilder();
  pans(p.solid, brine);
  walkway(p.solid);
  const spot: V3 = [0, 0, -4.05];
  p.solid.at(spot, () => p.glass.at(spot, () => p.roof.at(spot, () => warehouse(p))));
  heap(p.solid, [-3.6, 0, -3.65], 1.15, 1.25, 26, 1);
  heap(p.solid, [3.55, 0, -3.6], 1.2, 1.5, 26, 4);
  heap(p.solid, [-4.75, 0, -2.85], 0.5, 0.55, 18, 7);
  saltTable(p.solid, 1.55, -2.62, 0.12);
  marnoto(p.solid, -2.35, 0.35, 2.2, "#efe9db");
  marnoto(p.solid, 1.75, 1.3, -1.9, "#7f9bb0");
  return {
    solid: p.solid.build(),
    glass: p.glass.build(),
    roof: p.roof.build(),
    brine: brine.build(),
    marsh: marshGeometry(),
    grass: marshGrass(),
  };
}

let salinas: ReturnType<typeof buildSalinas> | null = null;
const getSalinas = () => (salinas ??= buildSalinas());

/** The salt-pan landmark, island included. */
export default function Salinas() {
  const g = getSalinas();
  const mats = useMemo(
    () => ({
      marsh: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 1,
        map: getTexture("sand"),
        // flush with the Troncalhada's ground on the Aveiro map
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      }),
      solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      brine: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.09, metalness: 0.15, envMapIntensity: 1.3 }),
      roof: new THREE.MeshStandardMaterial({ color: "#ffb48c", ...getSurface("roofTiles") }),
    }),
    []
  );
  return (
    <group position-y={0.64}>
      <mesh geometry={g.marsh} material={mats.marsh} receiveShadow />
      <mesh geometry={g.brine} material={mats.brine} receiveShadow layers={NO_MIRROR_LAYER} />
      <mesh geometry={g.solid} material={mats.solid} castShadow receiveShadow />
      <mesh geometry={g.roof} material={mats.roof} castShadow receiveShadow />
      <mesh geometry={g.glass} material={getWindowGlassMaterial()} />
      <mesh geometry={g.grass} material={foliageMaterial()} receiveShadow layers={NO_MIRROR_LAYER} />
      <Lamppost position={[2.55, 0, -2.75]} s={0.9} power={1.6} />
      <Flamingos spots={FLAMINGOS} />
    </group>
  );
}
