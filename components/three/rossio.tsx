"use client";

import * as THREE from "three";
import { archBand, archSlab, archWindow, atParts, door, IRON, ironBalcony, type Parts, profileWall, railing, type RowHouse, rowHouse } from "@/lib/houseParts";
import { islandMaterials } from "@/lib/islandMaterials";
import { MeshBuilder } from "@/lib/meshBuilder";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { ball, bollard, facet, leafTree, person, quay, quayCorners, strut } from "@/lib/scenery";
import { Lamppost } from "@/components/three/props";

/**
 * Cais do Rossio: the Casa do Major Pessoa, Aveiro's Art Nouveau showpiece,
 * between its neighbours, with the square's fountain and a café terrace.
 * +z faces the canal, y = 0 is the quay.
 */

type V3 = [number, number, number];

const CARVED = "#ece5d4";
const SHADE = "#d8cfba";
const SKY = "#3fb2d2";
const GOLD = "#d9a441";

// ── Casa do Major Pessoa ────────────────────────────────────────────────────

const W = 3.5;
const D = 2.5;
const F1 = 1.38;
const F2 = 2.72;
const TOP = 3.72;

function rosette(b: MeshBuilder, x: number, y: number, z: number, r: number, petals = CARVED, heart = SHADE) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    b.add(new THREE.OctahedronGeometry(r * 0.55).scale(1, 1, 0.5).translate(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, z), petals);
  }
  b.add(new THREE.OctahedronGeometry(r * 0.4).translate(x, y, z + r * 0.2), heart);
}

/** Iron gate of an arcade bay: bars, a scroll and gilded flowers. */
function gate(b: MeshBuilder, w: number, h: number) {
  const n = Math.round(w / 0.1);
  for (let i = 1; i < n; i++) {
    const x = -w / 2 + (w * i) / n;
    const top = h - w / 2 + Math.sqrt(Math.max(0, (w / 2) ** 2 - x * x));
    b.box([x, top / 2, 0.075], [0.018, top, 0.018], IRON, "bd");
  }
  for (const y of [0.12, h - w / 2]) b.box([0, y, 0.078], [w, 0.03, 0.02], IRON, "bd");
  b.add(new THREE.TorusGeometry(w * 0.2, 0.014, 4, 14).translate(0, (h - w / 2) * 0.55, 0.085), IRON);
  rosette(b, 0, (h - w / 2) * 0.55, 0.09, 0.06, GOLD, "#a8742a");
}

/** The eagle on its globe. */
function eagle(b: MeshBuilder, y: number) {
  b.at([0, y, 0], () => {
    b.add(new THREE.CylinderGeometry(0.1, 0.2, 0.14, 8).translate(0, 0.07, 0), CARVED);
    ball(b, [0, 0.23, 0], 0.1, CARVED, 1);
    b.add(new THREE.IcosahedronGeometry(0.1, 1).scale(0.85, 1.7, 0.8).translate(0, 0.45, 0), CARVED);
    ball(b, [0, 0.66, 0.03], 0.06, CARVED, 1);
    b.add(new THREE.ConeGeometry(0.025, 0.08, 5).rotateX(1.7).translate(0, 0.65, 0.11), SHADE);
    for (const k of [-1, 1]) {
      const wing: V3[] = [[k * 0.06, 0.34, -0.02], [k * 0.27, 0.27, -0.08], [k * 0.33, 0.62, -0.08], [k * 0.2, 0.78, -0.05], [k * 0.07, 0.6, 0]];
      if (k < 0) wing.reverse();
      b.poly(wing, CARVED);
      b.poly([...wing].reverse(), SHADE);
    }
  });
}

/** Stone balustrade of turned balusters. */
function balustrade(b: MeshBuilder, x0: number, x1: number, y: number, z: number, h: number) {
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  b.box([cx, y + 0.025, z], [len, 0.05, 0.12], CARVED, "");
  b.box([cx, y + h, z], [len, 0.05, 0.13], CARVED, "");
  const n = Math.round(len / 0.11);
  for (let i = 0; i < n; i++) {
    b.add(new THREE.CylinderGeometry(0.018, 0.034, h - 0.06, 5).translate(x0 + (len * (i + 0.5)) / n, y + h / 2, z), CARVED);
  }
}

function majorPessoa(p: Parts) {
  const s = p.solid;
  const both = [s, p.glass];
  const front = D / 2;
  // body in the sky blue of its flanks, behind the carved stone front
  s.box([0, TOP / 2, -0.05], [W - 0.1, TOP, D - 0.1], "#8fc3e2");
  s.box([0, TOP / 2, front - 0.06], [W, TOP, 0.12], CARVED);
  for (const x of [-1, 1]) s.box([x * (W / 2 - 0.09), TOP / 2, front + 0.02], [0.18, TOP, 0.08], SHADE, "b");

  atParts(both, [0, 0, front], () => {
    // ground floor: three arches on paired columns, closed by iron gates
    for (const [x, w, h] of [[0, 0.92, 1.12], [-1.15, 0.6, 1.02], [1.15, 0.6, 1.02]]) {
      atParts(both, [x, 0.04, 0], () => {
        archSlab(s, w + 0.18, h + 0.1, 0.05, SHADE, 10);
        s.poly(archFace(w, h, 0.054), "#22302f");
        // the fanlight glows behind the ironwork
        const r = w / 2 - 0.05;
        p.glass.poly(Array.from({ length: 9 }, (_, i): V3 => [Math.cos((i / 8) * Math.PI) * r, h - w / 2 + 0.03 + Math.sin((i / 8) * Math.PI) * r, 0.058]), "#ffffff");
        gate(s, w, h);
        archBand(s, h - w / 2, w / 2, w / 2 + 0.09, 0.1, CARVED, 10);
      });
      rosette(s, x, h + 0.12, 0.12, 0.075);
    }
    for (const k of [-1, 1]) {
      for (const x of [0.56, 0.74]) {
        strut(s, [k * x, 0.1, 0.13], [k * x, 0.74, 0.13], 0.055, 0.045, CARVED, 8);
        s.box([k * x, 0.05, 0.13], [0.15, 0.12, 0.15], SHADE);
        s.box([k * x, 0.77, 0.13], [0.16, 0.08, 0.15], CARVED, "b");
      }
    }
    // first floor: tall windows on bowed balconies, sky-blue tiles between
    s.box([0, F1 - 0.05, 0.07], [W + 0.08, 0.1, 0.2], CARVED, "b");
    for (const [x, w] of [[0, 1.12], [-1.17, 0.78], [1.17, 0.78]]) {
      const bow = x === 0 ? 0.42 : 0.3;
      atParts(both, [x, F1, 0], () => {
        s.box([0, -0.03, bow / 2], [w, 0.09, bow], CARVED, "b");
        s.box([0, -0.13, bow * 0.32], [w * 0.7, 0.12, bow * 0.64], SHADE, "b");
        s.at([0, 0.02, 0], () => ironBalcony(s, w - 0.06, bow - 0.02, 0.32));
        rosette(s, 0, 0.17, bow, 0.055, GOLD, "#a8742a");
        const tall = x === 0 ? 1.08 : 1.02;
        s.at([0, 0.02, 0], () => p.glass.at([0, 0.02, 0], () => archWindow(p, x === 0 ? 0.52 : 0.4, tall, { frame: CARVED, bars: "#3d5a5c", rim: 0.075, z: 0.06 })));
      });
      rosette(s, x, F1 + 1.2, 0.09, 0.07);
    }
    for (const k of [-1, 1]) {
      s.box([k * 0.63, F1 + 0.58, 0.012], [0.24, 0.98, 0.03], SKY, "b");
      s.box([k * 0.63, F1 + 0.58, 0.028], [0.12, 0.84, 0.012], "#6cc9e0", "b");
    }
    // second floor: a loggia of five round-headed lights
    s.box([0, F2 - 0.03, 0.08], [W + 0.1, 0.08, 0.24], CARVED, "b");
    balustrade(s, -W / 2 + 0.04, W / 2 - 0.04, F2 + 0.01, 0.13, 0.24);
    for (const [x, w, h] of [[0, 0.62, 0.8], [-0.56, 0.22, 0.6], [0.56, 0.22, 0.6], [-1.15, 0.5, 0.72], [1.15, 0.5, 0.72]]) {
      atParts(both, [x, F2 + 0.04, 0], () => archWindow(p, w, h, { frame: SHADE, bars: "#3d5a5c", rim: 0.05 }));
      if (w > 0.3) atParts([s], [x, F2 + 0.04, 0], () => archBand(s, h - w / 2, w / 2 + 0.05, w / 2 + 0.11, 0.09, CARVED, 9));
    }
    // cornice, scalloped parapet and the crowning dormer
    s.box([0, TOP - 0.03, 0.05], [W + 0.14, 0.08, 0.24], CARVED, "");
    profileWall(s, -W / 2, W / 2, 28, TOP, (x) => TOP + 0.14 + 0.13 * Math.abs(Math.sin((x / W) * Math.PI * 4)), -0.08, 0.05, CARVED);
    for (const k of [-1, 1]) {
      s.box([k * (W / 2 - 0.08), TOP + 0.2, 0], [0.2, 0.42, 0.2], SHADE);
      ball(s, [k * (W / 2 - 0.08), TOP + 0.5, 0], 0.11, CARVED, 1);
      rosette(s, k * 0.95, TOP + 0.13, 0.07, 0.07);
    }
    const crown = (x: number) => {
      const k = Math.abs(x) / 0.78;
      return TOP + (k < 0.62 ? 1.02 + 0.13 * Math.cos((k / 0.62) * 1.57) : 0.24 + 0.72 * Math.pow(1 - (k - 0.62) / 0.38, 1.6));
    };
    profileWall(s, -0.78, 0.78, 22, TOP, crown, -0.5, 0.1, CARVED);
    atParts(both, [0, TOP + 0.24, 0.1], () => archWindow(p, 0.5, 0.62, { frame: SHADE, bars: "#3d5a5c", rim: 0.06, z: 0.03 }));
    for (const k of [-1, 1]) rosette(s, k * 0.6, TOP + 0.32, 0.12, 0.09);
    s.at([0, 0, -0.1], () => eagle(s, TOP + 1.13));
  });
  // tiled roof behind the parapet
  const uv = (u: number, v: number): [number, number] => [u * 0.42, v * 0.42];
  const [x, z0, z1] = [W / 2, front - 0.16, -front - 0.08];
  const yR = TOP + 0.62;
  p.roof.poly([[-x, TOP, z0], [x, TOP, z0], [x, yR, 0], [-x, yR, 0]], "#ffffff", [uv(0, 0), uv(W, 0), uv(W, 1.4), uv(0, 1.4)]);
  p.roof.poly([[x, TOP, z1], [-x, TOP, z1], [-x, yR, 0], [x, yR, 0]], "#ffffff", [uv(0, 0), uv(W, 0), uv(W, 1.4), uv(0, 1.4)]);
  for (const k of [-1, 1]) {
    const side: V3[] = [[k * (x - 0.03), TOP, z0], [k * (x - 0.03), TOP, z1], [k * (x - 0.03), yR, 0]];
    if (k < 0) side.reverse();
    s.poly(side, "#8fc3e2");
  }
  // the little turret at the back, green-domed
  s.at([1.25, 0, -0.75], () => {
    s.box([0, TOP + 0.55, 0], [0.62, 1.1, 0.62], "#8fc3e2");
    s.box([0, TOP + 1.12, 0], [0.76, 0.08, 0.76], CARVED, "");
    s.add(new THREE.SphereGeometry(0.29, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1).translate(0, TOP + 1.15, 0), "#3f6f66");
    strut(s, [0, TOP + 1.45, 0], [0, TOP + 1.72, 0], 0.025, 0.008, IRON, 5);
    for (let k = 0; k < 4; k++) s.at([0, TOP + 0.75, 0], () => s.box([0, 0, 0.315], [0.26, 0.34, 0.02], "#2c3f4b", "b"), (k * Math.PI) / 2);
  });
  // two doors at the back, so it is a house from every side
  atParts(both, [0, 0, -D / 2], () => {
    door(p, 0, 0.42, 0.95, "#3d5a5c", true);
    for (const y of [F1 + 0.1, F2 + 0.02]) for (const x2 of [-0.9, 0, 0.9]) atParts(both, [x2, y, 0], () => archWindow(p, 0.36, 0.72, { frame: CARVED, bars: "#3d5a5c", lit: x2 !== 0 }));
  }, Math.PI);
}

const archFace = (w: number, h: number, z: number): V3[] => {
  const pts: V3[] = [[-w / 2, 0, z], [w / 2, 0, z]];
  for (let i = 0; i <= 10; i++) pts.push([Math.cos((i / 10) * Math.PI) * (w / 2), h - w / 2 + Math.sin((i / 10) * Math.PI) * (w / 2), z]);
  return pts;
};

// ── the square ──────────────────────────────────────────────────────────────

function fountain(b: MeshBuilder, water: MeshBuilder) {
  const stone = "#a39a87";
  const lathe = (pts: Array<[number, number]>, color: string, n = 16) =>
    b.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), color);
  lathe([[1.0, 0], [1.0, 0.06], [0.93, 0.08], [0.93, 0.36], [1.0, 0.38], [1.0, 0.46], [0.84, 0.46], [0.84, 0.2]], stone, 20);
  lathe([[0.26, 0.2], [0.2, 0.42], [0.13, 0.6], [0.16, 0.86], [0.1, 1.0], [0.5, 1.14], [0.55, 1.22], [0.46, 1.2], [0.12, 1.14]], stone);
  lathe([[0.1, 1.14], [0.07, 1.5], [0.12, 1.62], [0.28, 1.74], [0.24, 1.76], [0.06, 1.72]], "#3e564f", 12);
  lathe([[0.06, 1.72], [0.05, 1.92], [0.13, 2.02], [0.13, 2.14], [0.07, 2.2], [0.1, 2.28], [0.001, 2.38]], stone, 10);
  const disc = (r: number, y: number) =>
    water.poly(Array.from({ length: 16 }, (_, i): V3 => [Math.cos((-i / 16) * Math.PI * 2) * r, y, Math.sin((-i / 16) * Math.PI * 2) * r]), "#7fb4bf");
  disc(0.85, 0.38);
  disc(0.47, 1.19);
  // threads of water from the upper bowls
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    strut(water, [c * 0.54, 1.2, s * 0.54], [c * 0.66, 0.38, s * 0.66], 0.012, 0.02, "#dcecef", 4);
  }
}

/** A café table under a cream parasol. */
function cafe(b: MeshBuilder, x: number, z: number, turn: number, seated: string | null) {
  b.at([x, 0, z], () => {
    strut(b, [0, 0, 0], [0, 1.42, 0], 0.022, 0.018, "#6d5a41", 5);
    b.add(facet(new THREE.ConeGeometry(0.78, 0.3, 8)).translate(0, 1.42, 0), "#f0e8d4");
    b.add(new THREE.ConeGeometry(0.76, 0.24, 8).scale(-1, 1, 1).translate(0, 1.4, 0), "#cfc4a8");
    b.add(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 10).translate(0, 0.42, 0), "#e9e4d8");
    b.add(new THREE.CylinderGeometry(0.13, 0.16, 0.03, 8).translate(0, 0.02, 0), IRON);
    for (const [dx, h] of [[0.09, 0.09], [-0.08, 0.06]]) b.add(new THREE.CylinderGeometry(0.025, 0.02, h, 6).translate(dx, 0.435 + h / 2, 0.05), dx > 0 ? "#b5563f" : "#f8f5ec");
    for (const k of [-1, 1]) {
      b.at([k * 0.46, 0, 0], () => {
        b.box([0, 0.27, 0], [0.24, 0.025, 0.24], "#9aa3a0", "");
        b.box([0, 0.42, -0.12], [0.24, 0.16, 0.02], "#9aa3a0", "");
        for (const cx of [-0.1, 0.1]) for (const cz of [-0.11, 0.1]) b.box([cx, 0.13, cz], [0.018, 0.27, 0.018], "#7a8280");
        if (seated && k > 0) person(b, [0, 0.02, 0], 0, { top: seated, legs: "#39424e", sit: true });
      }, (-k * Math.PI) / 2);
    }
  }, turn);
}

const NEIGHBOURS: Array<RowHouse & { x: number }> = [
  { x: -4.55, w: 1.5, d: 1.8, floors: 2, color: "#e8b9a6", door: "#6d3a30" },
  { x: -2.8, w: 1.95, d: 2.2, floors: 2, color: "#e8efe4", door: "#2d5b46", tiles: "#5a9a78", gable: true, balconies: true },
  { x: 2.8, w: 1.95, d: 2.2, floors: 3, color: "#f2ead8", door: "#8a5a34", balconies: true, tiles: "#d3a04c" },
  { x: 4.55, w: 1.5, d: 1.8, floors: 2, color: "#a9bfd9", door: "#f0e6d0", gable: true },
];

function build() {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  const water = new MeshBuilder();
  const all = [p.solid, p.glass, p.roof];
  const ground = quay(p.solid, quayCorners(4));
  const rnd = mulberry32(1909);
  atParts(all, [0, 0, -3.1], () => majorPessoa(p));
  for (const hs of NEIGHBOURS) atParts(all, [hs.x, 0, -3.25 + 0.03 * hs.x * hs.x], () => rowHouse(p, hs, rnd), -0.055 * hs.x);
  atParts([p.solid, water], [-2.9, 0, 1.75], () => fountain(p.solid, water));
  cafe(p.solid, 2.5, 0.55, 0.3, "#c65a4a");
  cafe(p.solid, 4.15, 0.95, -0.5, null);
  cafe(p.solid, 3.3, 2.45, 1.0, "#4f7f9a");
  person(p.solid, [-1.35, 0, 1.0], 2.4, { top: "#e2b13c", legs: "#33404f" });
  person(p.solid, [-1.05, 0, 1.45], -2.6, { top: "#6a8f5a", legs: "#5a4a3a", hair: "#b98a4e" });
  person(p.solid, [0.75, 0, 3.4], 0.3, { top: "#f0ece0", legs: "#2b2b2f" });
  // balustraded edge of the Rossio, as along the central canal
  for (const [x0, x1] of [[-3.3, -1.2], [1.2, 3.3]]) railing(p.solid, x0, x1, 0.05, 6.25, 0.36, "#cfc7b4", 0.16);
  leafTree(p.solid, [-5.6, 0, 0.2], 2.3, 3);
  leafTree(p.solid, [-4.6, 0, 3.6], 1.9, 6);
  leafTree(p.solid, [5.75, 0, -0.3], 2.2, 1);
  for (const x of [-0.95, 0.95]) bollard(p.solid, x, 6.45);
  return { ...ground, solid: p.solid.build(), glass: p.glass.build(), roof: p.roof.build(), water: water.build() };
}

let island: ReturnType<typeof build> | null = null;

/** The Rossio landmark, quay included. */
export default function Rossio() {
  const g = (island ??= build());
  const m = islandMaterials();
  return (
    <>
      <mesh geometry={g.top} material={m.paving} receiveShadow />
      <mesh geometry={g.wall} material={m.quay} receiveShadow />
      <mesh geometry={g.solid} material={m.solid} castShadow receiveShadow />
      <mesh geometry={g.roof} material={m.roof} castShadow receiveShadow />
      <mesh geometry={g.water} material={m.water} />
      <mesh geometry={g.glass} material={getWindowGlassMaterial()} />
      <Lamppost position={[1.25, 0, 4.4]} s={0.9} power={1.6} />
    </>
  );
}
