"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { DAY } from "@/lib/daynight";
import { registerLamps } from "@/lib/lampLights";
import { MeshBuilder } from "@/lib/meshBuilder";
import { beamAt, bulkhead, deck, hullAt, hullGeometry, hullTimber, lidGeometry, skinAt } from "@/lib/moliceiroHull";
import { type BoatPalette, hullPaint, PALETTES } from "@/lib/moliceiroPaint";
import { driveMaterial, getLampHaloMaterial, getLanternGlassMaterial } from "@/lib/nightMaterials";
import { ball, person, strut } from "@/lib/scenery";

/**
 * A moliceiro: the painted hull with its hooked prow, decks, ribs and rigging,
 * a hold full of moliço with the rakes that gathered it, the lug sail, the
 * great rudder with its painted roundel, and the boatman with his pole.
 * All that is fixed to the hull is one mesh besides the paintwork and the sail.
 *
 * Built along +x (bow) — wrapped in rotation-y = -π/2 for the +z-forward boats.
 */

type V3 = [number, number, number];

const WOOD = "#8a6440";
const PALE = "#b08a5c";
const ROPE = "#cdb88c";
const IRON = "#23272b";

/** Lanterns: one hung from the beak, one on a post at the stern. */
const BOW_LANTERN: V3 = [2.52, 2.24, 0];
const STERN_LANTERN: V3 = [-3.3, 1.72, 0];
const MAST_TOP: V3 = [0.58, 4.5, 0];

/** A sagging rope. */
function rope(b: MeshBuilder, from: V3, to: V3, sag: number, r = 0.012) {
  const n = 5;
  const at = (i: number): V3 => {
    const t = i / n;
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), from[2] + (to[2] - from[2]) * t];
  };
  for (let i = 0; i < n; i++) strut(b, at(i), at(i + 1), r, r, ROPE, 4);
}

function lantern(b: MeshBuilder, glass: MeshBuilder, [x, y, z]: V3) {
  b.box([x, y - 0.1, z], [0.17, 0.025, 0.17], IRON, "");
  b.add(new THREE.ConeGeometry(0.12, 0.09, 4).rotateY(Math.PI / 4).translate(x, y + 0.135, z), IRON);
  b.add(new THREE.TorusGeometry(0.035, 0.009, 4, 8).translate(x, y + 0.2, z), IRON);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([x + sx * 0.068, y, z + sz * 0.068], [0.014, 0.18, 0.014], IRON);
  glass.add(new THREE.BoxGeometry(0.12, 0.17, 0.12).translate(x, y, z), "#ffffff");
}

/** The moliço rake: a long pole with a toothed head. */
function rake(b: MeshBuilder, from: V3, to: V3) {
  strut(b, from, to, 0.018, 0.016, PALE, 5);
  b.at(to, () => {
    b.box([0, 0, 0], [0.05, 0.05, 0.6], PALE, "");
    for (let i = 0; i < 9; i++) b.box([0.02, -0.06, -0.26 + i * 0.065], [0.016, 0.1, 0.016], "#8d6b45", "");
  });
}

function fittings(pal: BoatPalette, glass: MeshBuilder) {
  const b = new MeshBuilder();
  hullTimber(b, pal.rail, "#80603f");
  // ribs, and boards over the bilge
  for (let i = 0; i < 9; i++) {
    const s = 3.0 + i * 0.36;
    for (const k of [-1, 1]) {
      strut(b, skinAt(s, 0.1, k, 0.06), skinAt(s, 0.5, k, 0.05), 0.03, 0.028, WOOD, 4);
      strut(b, skinAt(s, 0.5, k, 0.05), skinAt(s, 0.96, k, 0.05), 0.028, 0.024, WOOD, 4);
    }
  }
  for (let i = -2; i <= 2; i++) b.box([-0.2, -0.13, i * 0.17], [3.7, 0.03, 0.155], i % 2 ? "#96724a" : "#a17c52");
  // decks fore and aft, painted, with their bulkheads
  deck(b, 6.0, 7.9, 0.9, [pal.deck], 9);
  bulkhead(b, 6.0, 0.9, -1, pal.stripe);
  deck(b, 0.3, 2.75, 0.8, [pal.deck], 9);
  bulkhead(b, 2.75, 0.8, 1, pal.stripe);
  for (const s of [3.7, 5.25]) {
    const [x, y] = hullAt(s, 0.78);
    b.box([x, y, 0], [0.24, 0.05, beamAt(s) * 1.9], pal.stripe, "");
  }
  // the hold, heaped with moliço
  const weed = ["#4b5a2a", "#5d6b2f", "#3f4d27", "#6f7634"];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = 0.09 * Math.sqrt(i);
    ball(b, [-0.75 + Math.cos(a) * r * 1.9, 0.02 + 0.13 * (1 - i / 11), Math.sin(a) * r], 0.2, weed[i % 4], 0, 0.62);
  }
  rake(b, [-2.0, 0.62, 0.42], [1.05, 0.55, 0.36]);
  rake(b, [-1.9, 0.66, 0.34], [0.7, 0.6, 0.28]);
  // a reed basket and a coil of rope on the foredeck
  const [fx, fy] = hullAt(6.35, 0.9);
  for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.12 - i * 0.025, 0.02, 5, 12).rotateX(Math.PI / 2).translate(fx, fy + 0.03 + i * 0.03, 0.1), ROPE);
  b.add(new THREE.CylinderGeometry(0.15, 0.11, 0.2, 9, 1, true).translate(1.05, 0.06, -0.28), "#c49a5a");
  b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 9).translate(1.05, 0.1, -0.28), "#8f6f3f");
  // mooring post on the foredeck, and the thole the photos show behind the prow
  strut(b, [fx + 0.42, fy, 0], [fx + 0.42, fy + 0.3, 0], 0.045, 0.05, pal.rail, 7);
  // mast, yard and standing rigging
  strut(b, [0.74, -0.12, 0], MAST_TOP, 0.07, 0.036, WOOD, 8);
  strut(b, [0.95, 4.42, 0.03], [-1.9, 3.86, 0.03], 0.034, 0.024, WOOD, 6);
  ball(b, [MAST_TOP[0], MAST_TOP[1] + 0.03, 0], 0.05, pal.rail, 1);
  const stay = hullAt(9.6, 1);
  rope(b, [MAST_TOP[0], 4.42, 0], [stay[0], stay[1], 0], 0.05);
  for (const k of [-1, 1]) {
    const foot = skinAt(5.35, 1, k);
    rope(b, [MAST_TOP[0] + 0.03, 4.4, k * 0.03], foot, 0);
  }
  rope(b, [-2.16, 0.68, 0], [-3.0, 0.88, 0.16], 0.03);
  // a pennant at the masthead
  b.poly([[0.56, 4.5, 0], [0.56, 4.3, 0], [-0.05, 4.44, 0.1]], pal.rail);
  b.poly([[0.56, 4.3, 0], [0.56, 4.5, 0], [-0.05, 4.44, 0.1]], pal.rail);
  // lanterns
  lantern(b, glass, BOW_LANTERN);
  strut(b, [BOW_LANTERN[0], BOW_LANTERN[1] + 0.2, 0], [BOW_LANTERN[0], 2.62, 0], 0.007, 0.007, IRON, 4);
  lantern(b, glass, STERN_LANTERN);
  strut(b, [-3.36, 1.15, 0], [-3.3, 1.62, 0], 0.03, 0.022, WOOD, 6);
  return b.build();
}

/** The rudder, hinged at the origin: taller than the stern, with a roundel on each cheek. */
function rudderGeometry(pal: BoatPalette) {
  const b = new MeshBuilder();
  const t = 0.035;
  const outline: Array<[number, number]> = [[0.02, -0.28], [0.03, 0.55], [0.17, 1.12], [0.12, 1.42], [-0.12, 1.5], [-0.42, 1.36], [-0.56, 0.95], [-0.6, 0.45], [-0.84, 0.12], [-0.86, -0.28]];
  const face = (pts: Array<[number, number]>, z: number, color: string) => {
    const p = pts.map(([x, y]): V3 => [x, y, z]);
    b.poly(z > 0 ? p : p.reverse(), color);
  };
  // two convex halves
  for (const z of [t, -t]) {
    face([outline[1], outline[2], outline[3], outline[4], outline[5], outline[6], outline[7]], z, "#1b1e21");
    face([outline[0], outline[1], outline[7], outline[8], outline[9]], z, "#1b1e21");
    const e = z * 1.12;
    const [cx, cy] = [-0.19, 1.08];
    const sector = (r: number, a0: number, sweep: number, n: number, zz: number, color: string) => {
      const arc = Array.from({ length: n }, (_, i): [number, number] => {
        const a = a0 + (sweep * i) / (sweep > 6 ? n : n - 1);
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      });
      face(sweep > 6 ? arc : [[cx, cy], ...arc], zz, color);
    };
    sector(0.255, 0, Math.PI * 2, 20, e, "#8cc6e6");
    ["#cf2a1e", "#f0b51f", "#2c7a3d", "#fbf6e9"].forEach((c, i) => sector(0.215, (i * Math.PI) / 2, Math.PI / 2, 6, e * 1.08, c));
    face([[-0.6, 0.42], [0.02, 0.42], [0.03, 0.52], [-0.595, 0.52]], e, pal.stripe);
  }
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    b.poly([[ax, ay, t], [ax, ay, -t], [bx, by, -t], [bx, by, t]], pal.rail);
  });
  strut(b, [-0.1, 1.44, 0], [0.98, 1.18, 0], 0.032, 0.022, WOOD, 6);
  return b.build();
}

function boatmanGeometry() {
  const b = new MeshBuilder();
  person(b, [0, 0, 0], Math.PI / 2, { top: "#f1ece0", legs: "#2b2f3a", reach: true });
  strut(b, [0, 0.47, 0], [0, 0.54, 0], 0.097, 0.1, "#c4281c", 7);
  b.add(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 12).translate(0, 0.99, 0), "#1c1c22");
  b.add(new THREE.CylinderGeometry(0.08, 0.09, 0.075, 10).translate(0, 1.03, 0), "#1c1c22");
  return b.build();
}

/** The lug sail: a bellied quad between the foot, the peak and the head. */
function sailGeometry() {
  const A = new THREE.Vector3(0.98, 0.74, 0); // tack
  const B = new THREE.Vector3(-2.16, 0.66, 0); // clew
  const C = new THREE.Vector3(-1.86, 3.84, 0); // peak
  const D = new THREE.Vector3(0.92, 4.38, 0); // throat
  const n = 12;
  const g = new THREE.PlaneGeometry(1, 1, n, n);
  const { position, uv } = g.attributes;
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    // mirrored in u, so the front face looks to port like the belly
    const u = 1 - uv.getX(i);
    const v = uv.getY(i);
    p.lerpVectors(A, B, u).lerp(q.lerpVectors(D, C, u), v);
    const belly = 0.42 * Math.sin(Math.PI * Math.pow(u, 0.8)) * Math.sin(Math.PI * Math.pow(v, 0.85));
    // the foot and leech hang in shallow curves between their corners
    position.setXYZ(i, p.x + 0.1 * Math.sin(Math.PI * v) * (u - 0.5), p.y + 0.09 * Math.sin(Math.PI * u) * (1 - v), belly);
  }
  g.computeVertexNormals();
  return g;
}

function sailTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f0e6cc";
  ctx.fillRect(0, 0, size, size);
  // cloths of slightly different age, sewn side by side
  const cloths = 8;
  for (let i = 0; i < cloths; i++) {
    const x = (i * size) / cloths;
    ctx.fillStyle = `rgba(150, 118, 70, ${[0.02, 0.09, 0.04, 0.12, 0.03, 0.07, 0.1, 0.02][i]})`;
    ctx.fillRect(x, 0, size / cloths, size);
    ctx.fillStyle = "rgba(110, 84, 50, 0.35)";
    ctx.fillRect(x - 1, 0, 2, size);
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(110, 84, 50, 0.3)";
    ctx.beginPath();
    ctx.moveTo(x + 5, 0);
    ctx.lineTo(x + 5, size);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // patches, reef points and the bolt rope
  for (const [x, y, w, h] of [[150, 300, 54, 46], [330, 150, 44, 60]]) {
    ctx.fillStyle = "rgba(205, 180, 130, 0.75)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(100, 75, 45, 0.5)";
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    ctx.setLineDash([]);
  }
  for (const y of [356, 424]) {
    ctx.fillStyle = "rgba(120, 95, 60, 0.28)";
    ctx.fillRect(0, y, size, 7);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = "rgba(90, 68, 40, 0.8)";
      ctx.fillRect(20 + i * 42, y, 3, 20);
    }
  }
  ctx.strokeStyle = "rgba(120, 90, 52, 0.7)";
  ctx.lineWidth = 9;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(90, 70, 40, ${(Math.random() * 0.05).toFixed(3)})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** What every boat has in common. */
function createShared() {
  const sailMap = sailTexture();
  return {
    hull: hullGeometry(),
    lid: lidGeometry(),
    sail: sailGeometry(),
    boatman: boatmanGeometry(),
    pole: new THREE.CylinderGeometry(0.02, 0.024, 3, 6),
    lidMat: new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }),
    // the canvas glows a little by day, so its shaded side never reads as grey
    sailMat: driveMaterial(
      new THREE.MeshStandardMaterial({ map: sailMap, emissiveMap: sailMap, emissive: "#ffffff", roughness: 0.92, side: THREE.DoubleSide }),
      (m, night) => {
        m.emissiveIntensity = 0.32 * (1 - night);
      }
    ),
    timber: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
    poleMat: new THREE.MeshStandardMaterial({ color: PALE, roughness: 0.8 }),
  };
}

let shared: ReturnType<typeof createShared> | null = null;

const painted = new Map<BoatPalette, { fittings: THREE.BufferGeometry; glass: THREE.BufferGeometry; rudder: THREE.BufferGeometry }>();

function boatParts(pal: BoatPalette) {
  let parts = painted.get(pal);
  if (!parts) {
    const glass = new MeshBuilder();
    parts = { fittings: fittings(pal, glass), glass: glass.build(), rudder: rudderGeometry(pal) };
    painted.set(pal, parts);
  }
  return parts;
}

const BOATMAN_AT: V3 = [-2.62, 0.5, 0];
const POLE_LEAN = 0.26;

export function MoliceiroModel({
  palette = 0,
  lampPriority = false,
}: {
  palette?: number;
  /** the player's boat: its lanterns stay among the lit lamps, its paint is finer */
  lampPriority?: boolean;
}) {
  const pal = PALETTES[palette % PALETTES.length];
  const common = useMemo(() => (shared ??= createShared()), []);
  const own = useMemo(() => boatParts(pal), [pal]);
  const paint = useMemo(() => hullPaint(pal, lampPriority), [pal, lampPriority]);

  // the two lanterns are moving lamps: they light the hull and the water
  const lamps = useRef([new THREE.Vector3(), new THREE.Vector3()]);
  useEffect(
    () => registerLamps(lamps.current, { priority: lampPriority, power: 0.85 }),
    [lampPriority]
  );
  // the rudder follows the turn, the boatman turns and leans into it and works
  // his pole while the boat moves — all read from how the boat group (the
  // parent) moves, so every boat gets it
  const root = useRef<THREE.Group>(null);
  const rudder = useRef<THREE.Mesh>(null);
  const boatman = useRef<THREE.Group>(null);
  const pole = useRef<THREE.Mesh>(null);
  const motion = useRef({ yaw: 0, x: 0, z: 0, steer: 0, speed: 0, phase: 0, seeded: false });

  useFrame((_, dt) => {
    if (DAY.night >= 0.02 && root.current) {
      root.current.localToWorld(lamps.current[0].set(...BOW_LANTERN));
      root.current.localToWorld(lamps.current[1].set(...STERN_LANTERN));
    }
    const boat = root.current?.parent;
    if (!boat || dt <= 0) return;
    const m = motion.current;
    const step = Math.min(dt, 0.1);
    const { x, z } = boat.position;
    if (!m.seeded) {
      Object.assign(m, { yaw: boat.rotation.y, x, z, seeded: true });
    }
    const dYaw = Math.atan2(Math.sin(boat.rotation.y - m.yaw), Math.cos(boat.rotation.y - m.yaw));
    const v = Math.hypot(x - m.x, z - m.z) / step / Math.max(boat.scale.x, 0.1);
    Object.assign(m, { yaw: boat.rotation.y, x, z });
    // turning to starboard lowers the heading; the blade then swings to starboard
    const steer = THREE.MathUtils.clamp((-dYaw / step) * 0.9, -0.55, 0.55);
    m.steer = THREE.MathUtils.damp(m.steer, steer, 5, step);
    if (v < 40) m.speed = THREE.MathUtils.damp(m.speed, v, 3, step); // ignore teleports
    const pull = THREE.MathUtils.clamp(m.speed / 4, 0, 1);
    m.phase += step * (1.1 + pull * 1.5);
    if (rudder.current) rudder.current.rotation.y = m.steer;
    if (boatman.current) {
      boatman.current.rotation.y = m.steer * 0.7;
      boatman.current.rotation.x = -m.steer * 0.12;
      boatman.current.rotation.z = Math.sin(m.phase) * 0.06 * pull; // leaning into each stroke
    }
    if (pole.current) {
      pole.current.rotation.z = -0.42 + Math.sin(m.phase) * 0.26 * pull;
      pole.current.rotation.x = POLE_LEAN - m.steer * 0.4;
    }
  });

  return (
    <group ref={root} rotation-y={-Math.PI / 2}>
      <mesh geometry={common.hull} material={paint} castShadow receiveShadow />
      <mesh geometry={own.fittings} material={common.timber} castShadow receiveShadow />
      <mesh geometry={common.lid} material={common.lidMat} renderOrder={1} />
      <mesh geometry={common.sail} material={common.sailMat} castShadow />
      <mesh geometry={own.glass} material={getLanternGlassMaterial()} />
      <sprite position={BOW_LANTERN} scale={[1.2, 1.2, 1]} material={getLampHaloMaterial()} />
      <sprite position={STERN_LANTERN} scale={[1.2, 1.2, 1]} material={getLampHaloMaterial()} />
      {/* turning about the sternpost */}
      <mesh ref={rudder} position={[-3.67, 0, 0]} geometry={own.rudder} material={common.timber} />
      <group ref={boatman} position={BOATMAN_AT}>
        <mesh geometry={common.boatman} material={common.timber} castShadow />
        {/* the vara he punts with */}
        <mesh ref={pole} position={[0.14, 0.86, -0.3]} rotation={[POLE_LEAN, 0, -0.42]} geometry={common.pole} material={common.poleMat} />
      </group>
    </group>
  );
}
