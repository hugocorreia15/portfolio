"use client";

import * as THREE from "three";
import { archBand, archSlab, archWindow, atParts, type Parts, PLANKS, STONE, WHITE } from "@/lib/houseParts";
import { BRICK_TILE, islandMaterials } from "@/lib/islandMaterials";
import { MeshBuilder } from "@/lib/meshBuilder";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { bollard, leafTree, person, quay, quayCorners, strut } from "@/lib/scenery";
import { Lamppost } from "@/components/three/props";

/**
 * Cais da Fábrica: the Jerónimo Pereira Campos ceramics works. A long brick
 * front of arched windows and pedimented pavilions, the tall chimney behind,
 * the old one standing in its basin, and a yard of bricks and tiles.
 * +z faces the canal, y = 0 is the quay.
 */

type V3 = [number, number, number];

const BRICK = "#ffe0c4";
const BRICK_DARK = "#d9a488";
const TRIM = "#c4703f";
const W = 9.4;
const D = 2.7;
const WALL = 2.75;
const FRONT = -1.55;

/** One bay: a tall recessed arch holding a window on each floor. */
function bay(p: Parts, brick: MeshBuilder, x: number, w: number, rnd: () => number) {
  const s = p.solid;
  atParts([s, p.glass, brick], [x, 0, 0], () => {
    archBand(s, 2.05, w / 2 + 0.1, w / 2 + 0.19, 0.07, TRIM, 10);
    for (const k of [-1, 1]) s.box([k * (w / 2 + 0.145), 1.12, 0.035], [0.09, 1.88, 0.07], TRIM, "b");
    atParts([s, p.glass], [0, 0.34, 0], () => archWindow(p, w, 0.78, { frame: TRIM, rim: 0.05, lit: rnd() > 0.25, z: 0.04 }));
    atParts([s, p.glass], [0, 1.5, 0], () => archWindow(p, w, 0.78, { frame: TRIM, rim: 0.05, lit: rnd() > 0.35, z: 0.04 }));
    for (const y of [0.27, 1.43]) s.box([0, y, 0.05], [w + 0.16, 0.05, 0.12], STONE, "b");
  });
}

/** A pavilion standing forward of the wall under a low stepped pediment. */
function pavilion(p: Parts, brick: MeshBuilder, x: number, w: number, main: boolean) {
  const s = p.solid;
  const out = 0.24;
  const top = WALL + 0.42;
  brick.box([x, top / 2, -D / 2 + out / 2], [w, top, D + out], BRICK);
  atParts([s, p.glass, brick], [x, 0, out], () => {
    for (const k of [-1, 1]) {
      brick.box([k * (w / 2 - 0.1), top / 2 + 0.05, 0.05], [0.24, top + 0.1, 0.12], BRICK_DARK, "b");
      s.box([k * (w / 2 - 0.1), top + 0.13, 0.03], [0.32, 0.1, 0.26], TRIM, "");
    }
    s.box([0, WALL + 0.02, 0.03], [w, 0.08, 0.12], TRIM, "b");
    s.box([0, top, 0.03], [w + 0.06, 0.08, 0.16], TRIM, "");
    // the pediment and its coping
    const h = 0.34;
    const e = w / 2 - 0.2;
    brick.poly([[-e, top, 0.05], [e, top, 0.05], [0, top + h, 0.05]], BRICK);
    brick.poly([[e, top, -0.12], [-e, top, -0.12], [0, top + h, -0.12]], BRICK);
    const run = Math.hypot(e, h);
    for (const k of [-1, 1]) {
      s.at([(k * e) / 2, top + h / 2 + 0.03, -0.035], () => s.box([0, 0, 0], [run + 0.05, 0.07, 0.24], TRIM, ""), 0, -k * Math.atan2(h, e));
    }
    if (main) {
      atParts([s, p.glass], [0, 0.04, 0], () => {
        archSlab(s, 1.24, 1.42, 0.05, STONE, 10);
        p.glass.poly(doorway(1.0, 1.28, 0.056), "#ffffff");
        for (const px of [-0.5, -0.17, 0.17, 0.5]) s.box([px, 0.42, 0.065], [0.035, 0.84, 0.03], "#3a2f2a", "bd");
        s.box([0, 0.84, 0.065], [1.0, 0.05, 0.03], "#3a2f2a", "bd");
      });
      // the works' name in glazed tile
      s.box([0, 1.66, 0.03], [1.36, 0.2, 0.04], "#eef1ee", "b");
      for (let i = 0; i < 12; i++) if (i !== 4 && i !== 8) s.box([-0.55 + i * 0.1, 1.66, 0.053], [0.055, 0.1, 0.008], "#2f5f9e", "b");
      for (const px of [-0.42, 0.42]) atParts([s, p.glass], [px, 1.92, 0], () => archWindow(p, 0.42, 0.62, { frame: TRIM, rim: 0.05 }));
      s.box([0, 0.03, 0.22], [1.5, 0.08, 0.44], STONE);
    }
  });
  if (!main) atParts([p.solid, p.glass, brick], [0, 0, out], () => bay(p, brick, x, 0.72, mulberry32(Math.round(x * 10) + 90)));
}

const doorway = (w: number, h: number, z: number): V3[] => {
  const pts: V3[] = [[-w / 2, 0, z], [w / 2, 0, z]];
  for (let i = 0; i <= 10; i++) pts.push([Math.cos((i / 10) * Math.PI) * (w / 2), h - w / 2 + Math.sin((i / 10) * Math.PI) * (w / 2), z]);
  return pts;
};

function works(p: Parts, brick: MeshBuilder) {
  const s = p.solid;
  const rnd = mulberry32(1896);
  brick.box([0, WALL / 2, -D / 2], [W, WALL, D], BRICK);
  s.box([0, 0.08, -D / 2], [W + 0.08, 0.16, D + 0.1], "#a9583a");
  for (const y of [1.28, WALL - 0.12]) s.box([0, y, 0.02], [W, 0.06, 0.07], TRIM, "b");
  s.box([0, WALL + 0.02, -D / 2], [W + 0.08, 0.08, D + 0.12], TRIM);
  // battlemented parapet
  const teeth = 38;
  for (let i = 0; i < teeth; i++) {
    const x = -W / 2 + (W * (i + 0.5)) / teeth;
    if (Math.abs(x) < 0.95) continue;
    brick.box([x, WALL + 0.15, -0.05], [(W / teeth) * 0.55, 0.18, 0.12], BRICK_DARK);
  }
  pavilion(p, brick, 0, 1.9, true);
  for (const k of [-1, 1]) pavilion(p, brick, k * (W / 2 - 0.62), 1.24, false);
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) bay(p, brick, k * (1.42 + i * 0.86), 0.52, rnd);
  // flanks and back
  for (const k of [-1, 1]) {
    atParts([s, p.glass, brick], [(k * W) / 2, 0, -D / 2], () => {
      for (const z of [-0.72, 0.12]) bay(p, brick, z * k, 0.5, rnd);
    }, (k * Math.PI) / 2);
  }
  atParts([s, p.glass, brick], [0, 0, -D], () => {
    for (let i = -3; i <= 3; i++) bay(p, brick, i * 1.22, 0.56, rnd);
  }, Math.PI);
  // two long tiled roofs behind the parapet, with a glazed ridge light
  const uv = (u: number, v: number): [number, number] => [u * 0.42, v * 0.42];
  const [y0, y1] = [WALL + 0.05, WALL + 0.72];
  const x = W / 2 - 0.1;
  const [zF, zM, zB] = [-0.12, -D / 2, -D + 0.02];
  const run = Math.hypot(D / 2, y1 - y0);
  p.roof.poly([[-x, y0, zF], [x, y0, zF], [x, y1, zM], [-x, y1, zM]], "#ffffff", [uv(0, 0), uv(W, 0), uv(W, run), uv(0, run)]);
  p.roof.poly([[x, y0, zB], [-x, y0, zB], [-x, y1, zM], [x, y1, zM]], "#ffffff", [uv(0, 0), uv(W, 0), uv(W, run), uv(0, run)]);
  brick.poly([[x, y0, zF], [x, y0, zB], [x, y1, zM]], BRICK);
  brick.poly([[-x, y0, zB], [-x, y0, zF], [-x, y1, zM]], BRICK);
  for (const cx of [-2.6, 2.6]) {
    s.box([cx, y1 + 0.1, zM], [2.4, 0.34, 0.6], "#e6dfd0");
    s.box([cx, y1 + 0.3, zM], [2.56, 0.06, 0.76], "#7d6a5c", "");
    for (const k of [-1, 1]) atParts([s, p.glass], [cx, y1 + 0.12, zM + k * 0.302], () => {
      p.glass.poly([[-1.1, -0.1, 0.004], [1.1, -0.1, 0.004], [1.1, 0.11, 0.004], [-1.1, 0.11, 0.004]], "#ffffff");
      for (let i = 0; i <= 8; i++) s.box([-1.1 + i * 0.275, 0, 0.01], [0.03, 0.22, 0.02], WHITE, "bd");
    }, k < 0 ? Math.PI : 0);
  }
}

/** Round brick stack with corbelled crown.*/
function chimney(brick: MeshBuilder, solid: MeshBuilder, [x, y, z]: V3, h: number, r: number, crown = true) {
  brick.at([x, y, z], () => {
    brick.add(new THREE.CylinderGeometry(r * 0.56, r, h, 16, 1, true).translate(0, h / 2, 0), BRICK, [Math.round(r * 9), h * BRICK_TILE]);
    if (crown) {
      brick.add(new THREE.CylinderGeometry(r * 0.8, r * 0.58, 0.22, 16, 1, true).translate(0, h - 0.05, 0), BRICK_DARK, [4, 0.3]);
      brick.add(new THREE.CylinderGeometry(r * 0.72, r * 0.8, 0.12, 16, 1).translate(0, h + 0.12, 0), BRICK_DARK, [4, 0.15]);
    }
  });
  solid.at([x, y, z], () => {
    if (crown) for (const k of [0.86, 0.93]) solid.add(new THREE.TorusGeometry(r * (1 - 0.44 * k) + 0.012, 0.025, 4, 16).rotateX(Math.PI / 2).translate(0, h * k, 0), "#3a3330");
    solid.add(new THREE.CircleGeometry(r * (crown ? 0.55 : 0.5), 14).rotateX(-Math.PI / 2).translate(0, h + (crown ? 0.183 : 0.004), 0), "#1f1a18");
  });
}

// ── the yard ────────────────────────────────────────────────────────────────

const BASIN: V3 = [3.55, 0, 2.05];

/** The old chimney in its sheet of water, on a boarded raft. */
function basin(p: Parts, brick: MeshBuilder, water: MeshBuilder) {
  const s = p.solid;
  const ring = (r: number, y: number, n = 24): V3[] => Array.from({ length: n }, (_, i) => [Math.cos((-i / n) * Math.PI * 2) * r * 1.25, y, Math.sin((-i / n) * Math.PI * 2) * r]);
  atParts([s, brick, water], BASIN, () => {
    const [outer, inner] = [ring(1.45, 0.14), ring(1.28, 0.14)];
    const foot = ring(1.45, 0);
    const sunk = ring(1.28, 0.02);
    outer.forEach((_, i) => {
      const j = (i + 1) % outer.length;
      s.poly([outer[i], outer[j], inner[j], inner[i]], STONE);
      s.poly([foot[j], foot[i], outer[i], outer[j]].reverse() as V3[], STONE);
      s.poly([sunk[i], sunk[j], inner[j], inner[i]].reverse() as V3[], "#9a917f");
    });
    water.poly(ring(1.3, 0.07), "#5f8f98");
    for (let i = 0; i < 9; i++) {
      const z = -0.62 + i * 0.145;
      s.box([-0.1 - i * 0.02, 0.13, z], [1.3 - Math.abs(i - 3) * 0.09, 0.05, 0.12], ["#6d6259", "#7a6e63", "#645a52"][i % 3], "");
    }
    chimney(brick, s, [-0.05, 0.14, -0.1], 3.3, 0.26, false);
    s.add(new THREE.CylinderGeometry(0.196, 0.226, 0.9, 16, 1, true).translate(-0.05, 1.6, -0.1), "#ece7da");
  });
}

/** Bricks stacked crosswise on a pallet. */
function brickStack(b: MeshBuilder, x: number, z: number, rot: number, layers: number) {
  const tones = ["#b5563a", "#c4653f", "#a84d36", "#cf7449"];
  b.at([x, 0, z], () => {
    for (const k of [-0.24, 0, 0.24]) b.box([k, 0.04, 0], [0.08, 0.08, 0.56], PLANKS[0]);
    for (let l = 0; l < layers; l++) {
      for (let i = 0; i < 4; i++) {
        const o = -0.225 + i * 0.15;
        const size: V3 = l % 2 ? [0.13, 0.1, 0.56] : [0.56, 0.1, 0.13];
        b.box(l % 2 ? [o, 0.135 + l * 0.108, 0] : [0, 0.135 + l * 0.108, o], size, tones[(i * 3 + l) % 4]);
      }
    }
  }, rot);
}

/** Roof tiles leaning in a row, ready to ship. */
function tileRow(b: MeshBuilder, x: number, z: number, rot: number) {
  b.at([x, 0, z], () => {
    for (let i = 0; i < 11; i++) {
      b.add(new THREE.CylinderGeometry(0.1, 0.12, 0.36, 7, 1, true, -Math.PI / 2, Math.PI).rotateX(-0.22).translate(0, 0.18, i * 0.085), i % 3 ? "#c4653f" : "#b0523a");
    }
  }, rot);
}

/** Glazed pots drying outside the works. */
function pots(b: MeshBuilder, x: number, z: number) {
  const shape = [[0.05, 0], [0.12, 0.08], [0.14, 0.2], [0.08, 0.31], [0.09, 0.36]].map(([r, y]) => new THREE.Vector2(r, y));
  const glaze = ["#2f5f9e", "#eef0ea", "#c4653f", "#4a7ab8", "#e0b04a"];
  for (let i = 0; i < 7; i++) {
    const s = 0.75 + (i % 3) * 0.2;
    b.add(new THREE.LatheGeometry(shape, 9).scale(s, s, s).translate(x + (i % 4) * 0.3, 0, z + Math.floor(i / 4) * 0.32), glaze[i % glaze.length]);
  }
}

function handcart(b: MeshBuilder, x: number, z: number, rot: number) {
  b.at([x, 0, z], () => {
    b.box([0, 0.36, 0], [0.9, 0.05, 0.5], PLANKS[1], "");
    for (const k of [-1, 1]) {
      b.box([0, 0.45, k * 0.24], [0.9, 0.14, 0.03], PLANKS[0], "");
      b.add(new THREE.TorusGeometry(0.22, 0.025, 5, 14).translate(0.05, 0.24, k * 0.3), "#4a3a2a");
      for (let i = 0; i < 3; i++) b.at([0.05, 0.24, k * 0.3], () => b.box([0, 0, 0], [0.42, 0.025, 0.02], "#5f4b36", ""), 0, (i * Math.PI) / 3);
      strut(b, [-0.45, 0.38, k * 0.18], [-1.0, 0.44, k * 0.18], 0.02, 0.016, PLANKS[2], 5);
    }
    for (let i = 0; i < 9; i++) b.box([-0.26 + (i % 3) * 0.26, 0.44 + Math.floor(i / 6) * 0.1, -0.12 + (Math.floor(i / 3) % 2) * 0.22], [0.22, 0.1, 0.18], i % 2 ? "#b5563a" : "#c4653f");
  }, rot);
}

/** The bottle kiln, door aglow. */
function kiln(p: Parts, brick: MeshBuilder) {
  atParts([p.solid, p.glass, brick], [-4.15, 0, 1.35], () => {
    const pts = [[0.92, 0], [0.95, 0.5], [0.88, 0.95], [0.62, 1.45], [0.38, 1.9], [0.3, 2.35], [0.35, 2.45]].map(([r, y]) => new THREE.Vector2(r, y));
    brick.add(new THREE.LatheGeometry(pts, 18), BRICK, [6, 3]);
    for (const [y, r] of [[0.42, 0.965], [0.98, 0.885]]) p.solid.add(new THREE.TorusGeometry(r, 0.022, 4, 20).rotateX(Math.PI / 2).translate(0, y, 0), "#3a3330");
    p.solid.add(new THREE.CircleGeometry(0.33, 14).rotateX(-Math.PI / 2).translate(0, 2.4, 0), "#1f1a18");
    atParts([p.solid, p.glass], [0, 0, 0.86], () => {
      archSlab(p.solid, 0.62, 0.8, 0.14, TRIM, 8);
      p.solid.poly(doorway(0.44, 0.68, 0.146), "#2a1c16");
      p.glass.poly(doorway(0.3, 0.4, 0.15), "#ff9a4a");
    });
  }, 0.75);
}

function build() {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  const brick = new MeshBuilder(BRICK_TILE);
  const water = new MeshBuilder();
  const s = p.solid;
  const ground = quay(s, quayCorners(7));
  atParts([s, p.glass, p.roof, brick], [0, 0, FRONT], () => works(p, brick));
  chimney(brick, s, [-2.7, 0, -4.75], 7.4, 0.46);
  basin(p, brick, water);
  kiln(p, brick);
  brickStack(s, -2.35, 1.1, 0.1, 6);
  brickStack(s, -2.3, 1.85, -0.15, 4);
  brickStack(s, -3.05, 2.75, 0.5, 3);
  tileRow(s, -1.55, 0.55, 0);
  tileRow(s, -1.2, 0.6, 0);
  pots(s, -4.75, 3.05);
  handcart(s, -1.75, 3.35, 0.5);
  person(s, [-1.15, 0, 2.6], 0.9, { top: "#e8e3d5", legs: "#4b5560" });
  person(s, [-3.15, 0, 1.75], -2.2, { top: "#6f8a9c", legs: "#5a4a3a", hair: "#7a5a3a" });
  person(s, [1.2, 0, 1.4], 1.9, { top: "#c65a4a", legs: "#33404f", hair: "#c49a5a" });
  leafTree(s, [5.75, 0, -0.55], 1.9, 4);
  leafTree(s, [-5.9, 0, 0.1], 1.8, 7);
  for (const x of [-2.6, -1.05, 1.05, 2.6]) bollard(s, x, 6.4 - 0.05 * x * x);
  return { ...ground, solid: s.build(), glass: p.glass.build(), roof: p.roof.build(), brick: brick.build(), water: water.build() };
}

let island: ReturnType<typeof build> | null = null;

/** The ceramics works, quay included. */
export default function Fabrica() {
  const g = (island ??= build());
  const m = islandMaterials();
  return (
    <>
      <mesh geometry={g.top} material={m.paving} receiveShadow />
      <mesh geometry={g.wall} material={m.quay} receiveShadow />
      <mesh geometry={g.solid} material={m.solid} castShadow receiveShadow />
      <mesh geometry={g.brick} material={m.brick} castShadow receiveShadow />
      <mesh geometry={g.roof} material={m.roof} castShadow receiveShadow />
      <mesh geometry={g.water} material={m.water} />
      <mesh geometry={g.glass} material={getWindowGlassMaterial()} />
      <Lamppost position={[1.15, 0, 4.3]} s={0.9} power={1.6} />
    </>
  );
}
