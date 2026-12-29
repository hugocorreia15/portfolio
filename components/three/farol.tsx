"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BEACON, DAY } from "@/lib/daynight";
import { Foliage, foliageMaterial, grassTuft } from "@/lib/foliage";
import { atParts, door, type Parts, PLANKS, sash, STONE } from "@/lib/houseParts";
import { islandGround, SEABED } from "@/lib/islandGround";
import { islandMaterials } from "@/lib/islandMaterials";
import { registerLamps } from "@/lib/lampLights";
import { MeshBuilder } from "@/lib/meshBuilder";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { NO_MIRROR_LAYER } from "@/lib/reflection";
import { ball, GREYS, palmCrown, palmTrunk, person, rock, strut } from "@/lib/scenery";
import { getTexture } from "@/lib/textures";
import { Lamppost } from "@/components/three/props";

/**
 * Cais do Farol: the Barra lighthouse, Portugal's tallest, rising from the
 * keepers' long low house between palms, with the striped beach tents of the
 * Barra and the breakwater. +z faces the canal, y = 0 is the quay level.
 */

type V3 = [number, number, number];
const { smoothstep, lerp } = THREE.MathUtils;

const _bd = new THREE.Vector3();
const _bq = new THREE.Quaternion();
const BEAM_LEN = 17;


// ── the ground ──────────────────────────────────────────────────────────────

export const outline = (a: number) => 7.3 + 0.5 * Math.max(0, Math.sin(a)) + 0.18 * Math.sin(a * 3 + 0.5) + 0.12 * Math.sin(a * 5 + 1.4);

export function groundY(x: number, z: number) {
  const a = Math.atan2(z, x);
  const shelf = lerp(1.4, 3.1, smoothstep(Math.sin(a), 0.3, 0.85));
  const k = smoothstep(outline(a) - Math.hypot(x, z), 0, shelf);
  const dune = 0.45 * Math.exp(-(((x + 5.0) / 1.0) ** 2) - ((z + 2.6) / 1.5) ** 2);
  return SEABED * (1 - k) + dune * k;
}

const DRY = new THREE.Color("#f1dfb6");
const WET = new THREE.Color("#a98f66");
const sandGeometry = () => islandGround(outline, groundY, (c, _x, y) => c.lerpColors(WET, DRY, smoothstep(y, -0.62, -0.2)));

// ── the tower ───────────────────────────────────────────────────────────────

const CREAM = "#efe8d6";
const TRIM = "#d8ccb0";
const RED = "#c4473a";
const TOWER_Z = -1.9;
const BASE = 1.2;
const BANDS = 9;
const BAND_H = 0.68;
const SHAFT_TOP = BASE + BANDS * BAND_H;
const LANTERN_Y = SHAFT_TOP + 0.98;
const radius = (y: number) => lerp(0.8, 0.54, (y - BASE) / (SHAFT_TOP - BASE));

function tower(p: Parts) {
  const s = p.solid;
  const drum = (r0: number, r1: number, y0: number, y1: number, color: string, n = 28, open = true) =>
    s.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, open).translate(0, (y0 + y1) / 2, 0), color);
  drum(0.98, 0.94, 0, BASE + 0.14, CREAM);
  drum(1.0, 0.82, BASE + 0.14, BASE + 0.26, TRIM);
  for (let i = 0; i < BANDS; i++) {
    const [y0, y1] = [BASE + i * BAND_H, BASE + (i + 1) * BAND_H];
    drum(radius(y0), radius(y1), y0, y1 + 0.002, i % 2 ? RED : "#f6f1e6");
  }
  // stair windows climbing the front
  for (const i of [1, 3, 5, 7]) {
    const y = BASE + (i + 0.5) * BAND_H;
    atParts([s, p.glass], [0, y, radius(y) - 0.02], () => {
      s.box([0, 0, 0.02], [0.2, 0.32, 0.06], TRIM, "b");
      p.glass.poly([[-0.06, -0.11, 0.052], [0.06, -0.11, 0.052], [0.06, 0.11, 0.052], [-0.06, 0.11, 0.052]], "#ffffff");
    });
  }
  // the stone gallery on its ring of corbels
  drum(0.56, 0.56, SHAFT_TOP, SHAFT_TOP + 0.3, TRIM);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    s.at([0, SHAFT_TOP, 0], () => {
      s.box([0, 0.2, 0.62], [0.085, 0.2, 0.16], CREAM, "");
      s.box([0, 0.1, 0.585], [0.085, 0.14, 0.08], CREAM, "");
    }, a);
  }
  drum(0.76, 0.78, SHAFT_TOP + 0.28, SHAFT_TOP + 0.4, CREAM, 28, false);
  drum(0.76, 0.76, SHAFT_TOP + 0.4, SHAFT_TOP + 0.62, CREAM);
  s.add(new THREE.CylinderGeometry(0.7, 0.7, 0.22, 28, 1, true).scale(-1, 1, 1).translate(0, SHAFT_TOP + 0.51, 0), TRIM);
  s.add(new THREE.RingGeometry(0.7, 0.78, 28).rotateX(-Math.PI / 2).translate(0, SHAFT_TOP + 0.62, 0), TRIM);
  // lantern: red base, mullions, dome, vane
  drum(0.46, 0.46, SHAFT_TOP + 0.4, SHAFT_TOP + 0.64, RED, 20);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    s.at([0, LANTERN_Y, 0], () => s.box([0, 0, 0.41], [0.03, 0.72, 0.03], RED, "d"), a);
  }
  drum(0.5, 0.5, LANTERN_Y + 0.34, LANTERN_Y + 0.42, RED, 20, false);
  s.add(new THREE.SphereGeometry(0.46, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1).translate(0, LANTERN_Y + 0.4, 0), RED);
  ball(s, [0, LANTERN_Y + 0.84, 0], 0.09, RED, 1);
  strut(s, [0, LANTERN_Y + 0.88, 0], [0, LANTERN_Y + 1.35, 0], 0.016, 0.006, "#2b2925", 5);
}

/** The keepers' house: a long parapeted range between two forward wings. */
function house(p: Parts) {
  const s = p.solid;
  const all = [s, p.glass];
  const block = (x: number, z: number, w: number, d: number, h: number) => {
    s.box([x, h / 2, z], [w, h, d], CREAM);
    s.box([x, 0.09, z], [w + 0.06, 0.18, d + 0.06], TRIM);
    s.box([x, h - 0.16, z], [w + 0.1, 0.07, d + 0.1], TRIM, "");
    s.box([x, h + 0.02, z], [w + 0.05, 0.06, d + 0.05], TRIM);
  };
  block(0, TOWER_Z + 0.35, 5.0, 2.3, 1.34);
  for (const k of [-1, 1]) {
    block(k * 3.05, TOWER_Z + 0.55, 1.5, 2.7, 1.46);
    // finials at the corners of the wings, and a chimney
    for (const e of [-1, 1]) {
      s.box([k * 3.05 + e * 0.66, 1.58, TOWER_Z + 1.8], [0.16, 0.2, 0.16], CREAM);
      ball(s, [k * 3.05 + e * 0.66, 1.75, TOWER_Z + 1.8], 0.08, TRIM, 1);
    }
    s.box([k * 3.0, 1.75, TOWER_Z - 0.3], [0.3, 0.6, 0.3], CREAM);
    s.box([k * 3.0, 2.06, TOWER_Z - 0.3], [0.38, 0.06, 0.38], TRIM, "");
    atParts(all, [k * 3.05, 0.08, TOWER_Z + 1.9], () => {
      for (const e of [-1, 1]) sash(p, e * 0.36, 0.72, 0.32, 0.56, e === k);
    });
    atParts(all, [k * 3.8, 0.08, TOWER_Z + 0.55], () => {
      for (const e of [-0.7, 0.5]) sash(p, e, 0.72, 0.32, 0.56, e > 0);
    }, (k * Math.PI) / 2);
  }
  // raised centre with the arms over the door
  atParts(all, [0, 0.08, TOWER_Z + 1.5], () => {
    s.box([0, 0.72, 0.03], [1.0, 1.44, 0.1], CREAM, "b");
    s.box([0, 1.45, 0.05], [1.12, 0.08, 0.18], TRIM, "");
    s.box([0, 1.56, 0.03], [0.62, 0.18, 0.1], CREAM, "");
    s.box([0, 1.28, 0.09], [0.2, 0.2, 0.03], "#b9a56e", "b");
    atParts(all, [0, 0, 0.08], () => door(p, 0, 0.46, 1.0, "#4a5f3f", true));
    for (const x of [-1.95, -1.2, 1.2, 1.95]) sash(p, x, 0.72, 0.32, 0.56, x !== -1.2);
    s.box([0, -0.03, 0.3], [1.0, 0.1, 0.44], STONE);
  });
  atParts(all, [0, 0.08, TOWER_Z - 0.8], () => {
    for (let i = -3; i <= 3; i++) sash(p, i * 0.68, 0.72, 0.3, 0.52, i % 2 === 0);
  }, Math.PI);
}

// ── the beach ───────────────────────────────────────────────────────────────

/** A striped canvas beach tent, its flap tied open. */
function tent(b: MeshBuilder, x: number, z: number, rot: number, color: string) {
  const [w, h, d] = [0.82, 0.92, 0.7];
  b.at([x, groundY(x, z), z], () => {
    const n = 6;
    const X = (i: number) => -w / 2 + (w * i) / n;
    const Z = (i: number) => -d / 2 + (d * i) / n;
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? "#f6f2e7" : color;
      const [a, e] = [X(i), X(i + 1)];
      b.poly([[e, 0, -d / 2], [a, 0, -d / 2], [a, h, -d / 2], [e, h, -d / 2]], c);
      b.poly([[a, 0, -d / 2 + 0.01], [e, 0, -d / 2 + 0.01], [e, h, -d / 2 + 0.01], [a, h, -d / 2 + 0.01]], c);
      // pyramid roof with a scalloped hem
      for (const k of [-1, 1]) {
        const eave: V3[] = k > 0 ? [[a, h, d / 2], [e, h, d / 2], [0, h + 0.34, 0]] : [[e, h, -d / 2], [a, h, -d / 2], [0, h + 0.34, 0]];
        b.poly(eave, c);
      }
      b.poly([[(a + e) / 2, h - 0.1, d / 2], [e, h, d / 2], [a, h, d / 2]], c);
      const [f, g] = [Z(i), Z(i + 1)];
      for (const k of [-1, 1]) {
        const side = (o: number, flip: boolean): V3[] => {
          const q: V3[] = [[k * (w / 2 - o), 0, g], [k * (w / 2 - o), 0, f], [k * (w / 2 - o), h, f], [k * (w / 2 - o), h, g]];
          return flip ? q.reverse() : q;
        };
        b.poly(side(0, k < 0), c);
        b.poly(side(0.01, k > 0), c);
        const top: V3[] = [[(k * w) / 2, h, g], [(k * w) / 2, h, f], [0, h + 0.34, 0]];
        b.poly(k < 0 ? top.reverse() : top, c);
      }
    }
    for (const kx of [-1, 1]) strut(b, [(kx * w) / 2, 0, d / 2], [(kx * w) / 2, h, d / 2], 0.018, 0.018, "#a78955", 5);
    ball(b, [0, h + 0.36, 0], 0.04, color);
  }, rot);
}

function towel(b: MeshBuilder, x: number, z: number, rot: number, color: string) {
  b.at([x, groundY(x, z) + 0.09, z], () => {
    for (let i = 0; i < 5; i++) b.box([0, 0, -0.36 + i * 0.18], [0.44, 0.02, 0.18], i % 2 ? "#f6f2e7" : color);
  }, rot);
}

/** Planks from the forecourt to the pier. */
function boardwalk(b: MeshBuilder) {
  const [z0, z1] = [1.75, 7.05];
  const n = 27;
  const step = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const z = z0 + step * (i + 0.5);
    // clear of the sand, then down to the pier's deck
    b.box([0, lerp(0.05, -0.04, smoothstep(z, 5.2, 6.9)), z], [1.45, 0.07, step * 0.86], PLANKS[(i * 7) % 3], "");
  }
  for (const x of [-0.6, 0.6]) {
    b.box([x, -0.11, (z0 + z1) / 2], [0.1, 0.12, z1 - z0], "#6d5233", "");
    for (const z of [5.0, 6.0, 6.9]) strut(b, [x * 1.1, SEABED, z], [x * 1.1, -0.05, z], 0.07, 0.06, "#5c4226", 7);
  }
}

/** Forecourt of pale slabs with a low sea wall. */
function forecourt(b: MeshBuilder) {
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 3; j++) {
      const x = -4.0 + i;
      b.box([x, -0.03, 0.42 + j * 0.62], [0.97, 0.1, 0.59], (i + j) % 3 ? "#ded5c1" : "#d3c9b3");
    }
  }
  for (const k of [-1, 1]) {
    b.box([k * 2.72, 0.12, 2.12], [3.6, 0.3, 0.18], CREAM);
    b.box([k * 2.72, 0.29, 2.12], [3.66, 0.05, 0.24], TRIM, "");
    b.box([k * 4.52, 0.12, 1.1], [0.18, 0.3, 2.2], CREAM);
    b.box([k * 4.52, 0.29, 1.1], [0.24, 0.05, 2.26], TRIM, "");
  }
}

/** Concrete tetrapod of the breakwater. */
function tetrapod(b: MeshBuilder, at: V3, s: number, turn: V3, color: string) {
  const legs: V3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  const e = new THREE.Euler(...turn);
  for (const leg of legs) {
    const d = new THREE.Vector3(...leg).normalize().applyEuler(e).multiplyScalar(s);
    strut(b, at, [at[0] + d.x, at[1] + d.y, at[2] + d.z], s * 0.36, s * 0.24, color, 7);
  }
}

/** The mole: rocks and tetrapods round the right-hand shore, light at its end. */
function breakwater(b: MeshBuilder) {
  const rnd = mulberry32(62);
  for (let i = 0; i < 46; i++) {
    const a = lerp(-1.15, 0.72, rnd());
    const r = outline(a) - 0.2 - rnd() * 1.3;
    const s = 0.28 + rnd() * 0.3;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const at: V3 = [x, Math.max(groundY(x, z), -0.85) + s * 0.25, z];
    if (i % 3) rock(b, at, s, rnd() * 50, rnd() * 6.28, GREYS[i % GREYS.length]);
    else tetrapod(b, [x, at[1] + 0.12, z], 0.46, [rnd() * 6, rnd() * 6, rnd() * 6], i % 2 ? "#b9b4a8" : "#a8a398");
  }
  const [x, z] = [6.05, 2.7];
  const y = -0.55;
  b.add(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 12).translate(x, y + 0.35, z), "#bdb7a9");
  b.add(new THREE.CylinderGeometry(0.13, 0.19, 1.25, 12).translate(x, y + 1.3, z), "#2f8f5a");
  b.add(new THREE.CylinderGeometry(0.155, 0.17, 0.2, 12).translate(x, y + 1.35, z), "#f6f2e7");
  b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12).translate(x, y + 1.95, z), "#2b2925");
  ball(b, [x, y + 2.06, z], 0.1, "#58d08c", 1);
}

function grass() {
  const f = new Foliage();
  const rnd = mulberry32(17);
  const root = new THREE.Color("#8a8a4e");
  const tips = ["#b9b878", "#a3ab68", "#cfc489"].map((c) => new THREE.Color(c));
  for (let placed = 0, tries = 0; placed < 120 && tries < 6000; tries++) {
    const a = lerp(2.75, 4.9, rnd());
    const r = 3.4 + rnd() * 3.2;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (groundY(x, z) < -0.05 || (Math.abs(x) < 4.1 && z > TOWER_Z - 1.1)) continue;
    grassTuft(f, rnd, [x, groundY(x, z) - 0.03, z], 0.28 + rnd() * 0.28, root, tips);
    placed++;
  }
  return f.build();
}

const PALMS: Array<[number, number, number]> = [
  [-4.85, 0.35, 2.3],
  [-5.5, -0.75, 2.7],
  [4.95, 0.55, 2.4],
  [5.25, -0.95, 2.0],
];

function build() {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  const s = p.solid;
  atParts([s, p.glass], [0, 0, TOWER_Z], () => tower(p));
  house(p);
  forecourt(s);
  boardwalk(s);
  tent(s, -1.95, 3.55, 0.25, "#2f6fb0");
  tent(s, -3.05, 3.35, 0.35, "#d1493f");
  tent(s, -4.1, 2.95, 0.5, "#e2a93a");
  tent(s, 2.05, 3.55, -0.25, "#3b8f72");
  towel(s, -2.2, 4.55, 0.4, "#e5556b");
  towel(s, 2.75, 4.35, -0.5, "#2f8fd0");
  person(s, [-1.5, groundY(-1.5, 4.3), 4.3], 0.5, { top: "#e2b13c", legs: "#2f6fb0" });
  person(s, [3.3, groundY(3.3, 3.8), 3.8], -0.8, { top: "#f2ede0", legs: "#c65a4a", hair: "#c49a5a" });
  person(s, [0.6, 0.02, 1.2], 0.3, { top: "#33506e", legs: "#2b2b2f" });
  // the beach's rescue flag
  strut(s, [1.3, -0.1, 4.7], [1.3, 1.9, 4.7], 0.028, 0.018, "#e6e3da", 6);
  for (const back of [false, true]) {
    const q: V3[] = [[1.32, 1.5, 4.7], [1.84, 1.46, 4.74], [1.84, 1.82, 4.74], [1.32, 1.86, 4.7]];
    s.poly(back ? q.reverse() : q, "#2f9e5a");
  }
  const mole = new MeshBuilder();
  breakwater(mole);
  const crowns = new Foliage();
  const rnd = mulberry32(1893);
  PALMS.forEach(([x, z, h], i) => {
    const foot: V3 = [x, groundY(x, z), z];
    palmTrunk(s, foot, h, i % 2 ? 1 : -1);
    palmCrown(crowns, rnd, foot, h, i % 2 ? 1 : -1);
  });
  return { sand: sandGeometry(), solid: s.build(), mole: mole.build(), glass: p.glass.build(), palms: crowns.build(), grass: grass() };
}

let island: ReturnType<typeof build> | null = null;

/** The lantern room and the beacon that sweeps a beam from it at night. */
function Lantern() {
  const beacon = useRef<THREE.Group>(null);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  const lantern = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useRef<THREE.SpriteMaterial>(null);

  // the lantern room also floods the keepers' house and the quay below; its
  // glow and beam show in the water. The sweep itself lights every surface it
  // crosses through lib/lampLights (BEACON), so there is no real spot light.
  const lanternRoom = useRef<THREE.Group>(null);
  useEffect(() => {
    if (!lanternRoom.current) return;
    lanternRoom.current.updateWorldMatrix(true, false);
    const unregister = registerLamps([lanternRoom.current.localToWorld(new THREE.Vector3(0, -1.2, 0))]);
    return () => {
      unregister();
      BEACON.on = 0;
    };
  }, []);

  // a slender cone whose alpha fades from the lantern (apex) to nothing at the
  // far end — a soft volumetric beam with no hard cap
  const beamGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(1.45, BEAM_LEN, 30, 1, true);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const tt = (p.getY(i) + BEAM_LEN / 2) / BEAM_LEN; // 0 far .. 1 at the lantern
      const a = Math.pow(Math.max(0, tt), 1.6);
      col[i * 4] = 1;
      col[i * 4 + 1] = 0.95;
      col[i * 4 + 2] = 0.8;
      col[i * 4 + 3] = a;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 4));
    return g;
  }, []);

  useFrame((state, dt) => {
    const n = DAY.night;
    const flick = 0.85 + 0.15 * Math.sin(state.clock.elapsedTime * 3.3);
    if (beacon.current) {
      beacon.current.rotation.y += dt * 0.7; // the sweep
      // publish the beam to the water shader (world position + heading)
      beacon.current.getWorldPosition(BEACON.pos);
      _bd.set(-1, 0, 0).applyQuaternion(beacon.current.getWorldQuaternion(_bq));
      BEACON.dir = Math.atan2(_bd.x, _bd.z);
      BEACON.on = n;
    }
    if (beam.current) beam.current.opacity = n * 0.42 * flick;
    if (lantern.current) lantern.current.emissiveIntensity = 0.9 + n * 3.2;
    if (glow.current) glow.current.opacity = 0.18 + n * 0.55;
  });

  return (
    <>
      {/* glass lantern room + the rotating beacon */}
      <group ref={lanternRoom} position-y={LANTERN_Y}>
        <mesh>
          <cylinderGeometry args={[0.4, 0.4, 0.72, 16]} />
          <meshStandardMaterial
            ref={lantern}
            color="#fff6da"
            emissive="#ffcf72"
            emissiveIntensity={0.9}
            transparent
            opacity={0.9}
            toneMapped={false}
          />
        </mesh>
        <sprite scale={[3.6, 3.6, 1]}>
          <spriteMaterial
            ref={glow}
            map={getTexture("foam")}
            color="#ffdf8a"
            transparent
            opacity={0.22}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </sprite>

        <group ref={beacon}>
          <mesh geometry={beamGeo} position={[-BEAM_LEN / 2, 0, 0]} rotation-z={-Math.PI / 2}>
            <meshBasicMaterial
              ref={beam}
              vertexColors
              transparent
              opacity={0}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
    </>
  );
}

/** The lighthouse landmark; `inland` when it stands on dry sand. */
export default function Farol({ inland = false }: { inland?: boolean }) {
  const g = (island ??= build());
  const m = islandMaterials();
  return (
    <>
      <mesh geometry={g.sand} material={m.ground} receiveShadow />
      <mesh geometry={g.solid} material={m.solid} castShadow receiveShadow />
      {!inland && <mesh geometry={g.mole} material={m.solid} castShadow receiveShadow />}
      <mesh geometry={g.glass} material={getWindowGlassMaterial()} />
      <mesh geometry={g.palms} material={foliageMaterial()} castShadow />
      <mesh geometry={g.grass} material={foliageMaterial()} receiveShadow layers={NO_MIRROR_LAYER} />
      <group position-z={TOWER_Z}>
        <Lantern />
      </group>
      <Lamppost position={[1.35, 0.02, 1.55]} s={0.9} power={1.6} />
    </>
  );
}
