"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { tinted } from "@/lib/geometry";
import { DAY } from "@/lib/daynight";
import { driveMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { NO_MIRROR_LAYER } from "@/lib/reflection";

// ── flamingos ───────────────────────────────────────────────────────────────

const PINK = "#f19bb0";

const LEG = "#e48ea2";
const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) =>
  new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz).translate(x, y, z);

/** Legs, body and folded wing, merged and vertex-coloured. */
const FLAMINGO_BODY = mergeGeometries([
  tinted(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 4).translate(0.04, 0.31, 0), LEG),
  tinted(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 4).rotateX(0.12).translate(-0.04, 0.31, 0.03), LEG),
  tinted(ball(1, 0, 0.62, 0, 0.13, 0.11, 0.24), PINK),
  tinted(ball(1, 0, 0.64, -0.17, 0.1, 0.05, 0.1), "#2a2326"),
]);

/** S-curved neck, head and bent beak, about the shoulder. */
const FLAMINGO_NECK = mergeGeometries([
  tinted(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.22, 0.06),
        new THREE.Vector3(0, 0.4, -0.04),
        new THREE.Vector3(0, 0.55, 0.06),
      ]),
      12,
      0.035,
      6
    ),
    PINK
  ),
  tinted(ball(0.055, 0, 0.57, 0.08), PINK),
  tinted(new THREE.ConeGeometry(0.025, 0.11, 6).rotateX(2).translate(0, 0.54, 0.15), "#f3e6e0"),
  tinted(new THREE.ConeGeometry(0.016, 0.05, 6).rotateX(2.4).translate(0, 0.495, 0.18), "#1d1b1c"),
]);

const _root = new THREE.Matrix4();
const _neck = new THREE.Matrix4();
const _euler = new THREE.Euler();
const FLAMINGO_SCALE = 0.78;

/** Greater flamingos wading in the salt pans — the Ria is full of them.
 *  The whole flock is two draw calls: bodies, and necks that move. */
export function Flamingos({
  spots,
}: {
  spots: Array<{ position: [number, number, number]; rotY: number }>;
}) {
  const bodies = useRef<THREE.InstancedMesh>(null);
  const necks = useRef<THREE.InstancedMesh>(null);
  const birds = useMemo(
    () =>
      spots.map((s, i) => {
        const r = mulberry32(i * 31 + 7);
        return {
          matrix: new THREE.Matrix4()
            .makeRotationY(s.rotY)
            .scale(new THREE.Vector3().setScalar(FLAMINGO_SCALE))
            .setPosition(...s.position),
          phase: r() * Math.PI * 2,
          feeding: r() > 0.5,
        };
      }),
    [spots]
  );

  useLayoutEffect(() => {
    birds.forEach((b, i) => {
      bodies.current?.setMatrixAt(i, b.matrix);
      necks.current?.setMatrixAt(i, b.matrix);
    });
    for (const inst of [bodies.current, necks.current]) {
      if (!inst) continue;
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      // room for the necks to swing
      if (inst.boundingSphere) inst.boundingSphere.radius += 1;
    }
  }, [birds]);

  useFrame((state) => {
    const inst = necks.current;
    if (!inst) return;
    birds.forEach((b, i) => {
      const t = state.clock.elapsedTime + b.phase;
      // feeders dip their heads into the brine; the others look about
      if (b.feeding) _euler.set(2.15 + Math.sin(t * 0.7) * 0.3, 0, 0);
      else _euler.set(Math.sin(t * 0.4) * 0.15, Math.sin(t * 0.3) * 0.5, 0);
      _neck.makeRotationFromEuler(_euler).setPosition(0, 0.68, 0.18);
      inst.setMatrixAt(i, _root.multiplyMatrices(b.matrix, _neck));
    });
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={bodies} args={[FLAMINGO_BODY, undefined, spots.length]} castShadow>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={necks} args={[FLAMINGO_NECK, undefined, spots.length]}>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </instancedMesh>
    </>
  );
}

// ── gulls ───────────────────────────────────────────────────────────────────

/** Two triangles hinged at the body; the flap is done in the vertex shader. */
function gullGeometry() {
  const g = new THREE.BufferGeometry();
  // x = span (wing tips at ±1), z = chord; y bent by the shader
  const p = [
    // left wing
    0, 0, 0.18, -1, 0, -0.05, 0, 0, -0.22,
    // right wing
    0, 0, 0.18, 0, 0, -0.22, 1, 0, -0.05,
    // body
    0, -0.04, 0.32, -0.06, 0, -0.3, 0.06, 0, -0.3,
  ];
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

const GULL_GEO = gullGeometry();

let gullMat: THREE.MeshLambertMaterial | null = null;

/** Shared gull material; the wing beat runs off the clock uniform. */
function getGullMaterial() {
  if (gullMat) return gullMat;
  const mat = new THREE.MeshLambertMaterial({ color: "#f4f2ec", side: THREE.DoubleSide });
  const uniforms = { uTime: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = vec3(position);
        float id = float(gl_InstanceID);
        float flap = sin(uTime * (5.0 + mod(id, 3.0)) + id * 1.7);
        transformed.y += abs(position.x) * flap * 0.55;`
      );
  };
  gullMat = driveMaterial(mat, (_m, _night, time) => {
    uniforms.uTime.value = time;
  });
  return gullMat;
}

/** A few gulls wheeling over the water, each on its own lazy circle. */
export function Gulls({ center, count = 9, radius = 40 }: { center: [number, number]; count?: number; radius?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const birds = useMemo(() => {
    const r = mulberry32(4411);
    return Array.from({ length: count }, () => ({
      cx: center[0] + (r() - 0.5) * radius,
      cz: center[1] + (r() - 0.5) * radius,
      orbit: 6 + r() * 14,
      h: 9 + r() * 9,
      speed: (0.12 + r() * 0.1) * (r() > 0.5 ? 1 : -1),
      phase: r() * Math.PI * 2,
    }));
  }, [center, count, radius]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const s = useMemo(() => new THREE.Vector3(0.55, 0.55, 0.55), []);

  useLayoutEffect(() => {
    ref.current?.computeBoundingSphere();
  }, []);

  useFrame((state) => {
    const inst = ref.current;
    if (!inst) return;
    const t = state.clock.elapsedTime;
    // gulls go roost at night
    inst.visible = DAY.night < 0.6;
    birds.forEach((b, i) => {
      const a = b.phase + t * b.speed;
      p.set(b.cx + Math.cos(a) * b.orbit, b.h + Math.sin(t * 0.3 + i) * 1.2, b.cz + Math.sin(a) * b.orbit);
      // heading along the circle, banking into the turn
      const heading = Math.atan2(-Math.sin(a) * Math.sign(b.speed), Math.cos(a) * Math.sign(b.speed));
      e.set(0, heading, -0.35 * Math.sign(b.speed), "YXZ");
      q.setFromEuler(e);
      m.compose(p, q, s);
      inst.setMatrixAt(i, m);
    });
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[GULL_GEO, getGullMaterial(), birds.length]}
      frustumCulled={false}
      layers={NO_MIRROR_LAYER}
    />
  );
}
