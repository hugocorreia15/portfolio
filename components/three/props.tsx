"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MODELS } from "@/lib/models";
import {
  getLampHaloMaterial,
  getLampHaloPointsMaterial,
  getLanternGlassMaterial,
  getLightPoolMaterial,
} from "@/lib/nightMaterials";
import { registerLamps } from "@/lib/lampLights";
import { hideFromMirror, NO_MIRROR_LAYER } from "@/lib/reflection";

// ── GLB props ───────────────────────────────────────────────────────────────

/** A clone of a baked, unit-height prop GLB (see scripts/bake-models.mjs). */
function useProp(url: string, shadows = true, mirrored = true) {
  const { scene } = useGLTF(url);
  return useMemo(() => {
    const obj = scene.clone(true);
    if (!mirrored) hideFromMirror(obj);
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      // the lamp's glass heads share one night-driven glowing material
      const mat = mesh.material as THREE.Material;
      if (mat.name === "Material.002") mesh.material = getLanternGlassMaterial();
    });
    return obj;
  }, [scene, shadows, mirrored]);
}

function PropModel({
  url,
  height,
  rotY = 0,
  shadows = true,
  mirrored = true,
}: {
  url: string;
  height: number;
  rotY?: number;
  shadows?: boolean;
  mirrored?: boolean;
}) {
  const obj = useProp(url, shadows, mirrored);
  return <primitive object={obj} scale={height} rotation-y={rotY} />;
}

export interface PropPlacement {
  x: number;
  y: number;
  z: number;
  rotY?: number;
  /** final height in world units */
  h: number;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Group placements into square cells so each cell can be frustum-culled. */
export function chunkItems<T extends { x: number; z: number }>(items: T[], cell: number) {
  const chunks = new Map<string, T[]>();
  for (const it of items) {
    const key = `${Math.floor(it.x / cell)}:${Math.floor(it.z / cell)}`;
    const list = chunks.get(key);
    if (list) list.push(it);
    else chunks.set(key, [it]);
  }
  return [...chunks.entries()];
}

/**
 * Many copies of one prop GLB as InstancedMeshes — one draw call per part and
 * per 64-unit cell, so whatever is off screen (or outside the shadow camera)
 * is culled instead of drawn.
 */
export function GlbInstances({
  url,
  items,
  shadows = true,
  cell = 64,
}: {
  url: string;
  items: PropPlacement[];
  shadows?: boolean;
  cell?: number;
}) {
  const chunks = useMemo(() => chunkItems(items, cell), [items, cell]);
  return (
    <>
      {chunks.map(([key, list]) => (
        <GlbInstanceChunk key={key} url={url} items={list} shadows={shadows} />
      ))}
    </>
  );
}

/** The meshes of a baked GLB as (geometry, material, matrix) for instancing. */
function useGlbParts(url: string) {
  const { scene } = useGLTF(url);
  return useMemo(() => {
    scene.updateMatrixWorld(true);
    const list: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4 }> = [];
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as THREE.Material;
      list.push({
        geometry: mesh.geometry,
        material: material.name === "Material.002" ? getLanternGlassMaterial() : material,
        matrix: mesh.matrixWorld.clone(),
      });
    });
    return list;
  }, [scene]);
}

function GlbInstanceChunk({
  url,
  items,
  shadows = true,
}: {
  url: string;
  items: PropPlacement[];
  shadows?: boolean;
}) {
  const parts = useGlbParts(url);
  const refs = useRef<Array<THREE.InstancedMesh | null>>([]);
  useLayoutEffect(() => {
    parts.forEach((part, k) => {
      const inst = refs.current[k];
      if (!inst) return;
      items.forEach((it, i) => {
        _q.setFromAxisAngle(_up, it.rotY ?? 0);
        _m.compose(_p.set(it.x, it.y, it.z), _q, _s.setScalar(it.h)).multiply(part.matrix);
        inst.setMatrixAt(i, _m);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
    });
  }, [parts, items]);
  return (
    <>
      {parts.map((part, k) => (
        <instancedMesh
          key={`${k}-${items.length}`}
          ref={(el) => {
            refs.current[k] = el;
          }}
          args={[part.geometry, part.material, items.length]}
          castShadow={shadows}
          receiveShadow
        />
      ))}
    </>
  );
}

// ── street lamps ────────────────────────────────────────────────────────────

/** Warm disc of lamplight on the ground (fake light: no shader recompiles). */
export function LightPool({ radius = 3.2, y = 0.03 }: { radius?: number; y?: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={y} material={getLightPoolMaterial()} layers={NO_MIRROR_LAYER}>
      <circleGeometry args={[radius, 28]} />
    </mesh>
  );
}

/** Ornate iron lamppost; its lantern, halo and light pool glow at night. */
export function Lamppost({
  position,
  s = 1,
  light = true,
  power = 1,
}: {
  position: [number, number, number];
  s?: number;
  light?: boolean;
  power?: number;
}) {
  const glowScale = 3 * Math.sqrt(power);
  // the lantern lights its surroundings at night (see lib/lampLights)
  const root = useRef<THREE.Group>(null);
  useEffect(() => {
    if (!light || !root.current) return;
    root.current.updateWorldMatrix(true, false);
    return registerLamps([root.current.localToWorld(new THREE.Vector3(0, 2.7, 0))]);
  }, [light]);
  return (
    <group ref={root} position={position} scale={s}>
      <Suspense fallback={<ProceduralLampBody />}>
        <PropModel url={MODELS.lamp} height={3.1} shadows={false} mirrored={false} />
      </Suspense>
      <sprite position-y={2.75} scale={[glowScale, glowScale, 1]} material={getLampHaloMaterial()} />
      {light && <LightPool radius={3.4 * Math.sqrt(power)} />}
    </group>
  );
}

/** A light procedural street lamp (unit height, ~100 triangles) for long quays,
 *  where the detailed GLB would cost 2k triangles a lamp. */
const QUAY_LAMP = (() => {
  const iron = mergeGeometries([
    new THREE.CylinderGeometry(0.06, 0.08, 0.06, 8).translate(0, 0.03, 0),
    new THREE.CylinderGeometry(0.018, 0.028, 0.84, 6).translate(0, 0.48, 0),
    new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8).translate(0, 0.86, 0),
    new THREE.ConeGeometry(0.075, 0.07, 4).rotateY(Math.PI / 4).translate(0, 0.995, 0),
  ]);
  const glass = new THREE.BoxGeometry(0.09, 0.11, 0.09).translate(0, 0.92, 0);
  return { iron, glass };
})();
const QUAY_IRON = new THREE.MeshStandardMaterial({ color: "#23262b", roughness: 0.55, metalness: 0.4 });

function InstancedPart({
  geometry,
  material,
  items,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: PropPlacement[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const inst = ref.current;
    if (!inst) return;
    items.forEach((it, i) => {
      _q.setFromAxisAngle(_up, it.rotY ?? 0);
      _m.compose(_p.set(it.x, it.y, it.z), _q, _s.setScalar(it.h));
      inst.setMatrixAt(i, _m);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }, [items]);
  return <instancedMesh key={items.length} ref={ref} args={[geometry, material, items.length]} />;
}

/** A row of street lamps along a quay: instanced bodies, halos and light pools. */
export function LampInstances({ items }: { items: PropPlacement[] }) {
  useEffect(
    () => registerLamps(items.map((it) => new THREE.Vector3(it.x, it.y + it.h * 0.92, it.z))),
    [items]
  );
  const halos = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(items.flatMap((it) => [it.x, it.y + it.h * 0.92, it.z]), 3)
    );
    return g;
  }, [items]);
  const pools = useMemo(
    () => items.map((it) => ({ x: it.x, y: it.y + 0.03, z: it.z, h: 1 })),
    [items]
  );
  const chunks = useMemo(() => chunkItems(items, 96), [items]);
  return (
    <>
      {chunks.map(([key, list]) => (
        <group key={key}>
          <InstancedPart geometry={QUAY_LAMP.iron} material={QUAY_IRON} items={list} />
          <InstancedPart geometry={QUAY_LAMP.glass} material={getLanternGlassMaterial()} items={list} />
        </group>
      ))}
      <points geometry={halos} material={getLampHaloPointsMaterial()} frustumCulled={false} />
      <PoolInstances items={pools} />
    </>
  );
}

const POOL_GEO = new THREE.CircleGeometry(3.2, 24).rotateX(-Math.PI / 2);

function PoolInstances({ items }: { items: PropPlacement[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const inst = ref.current;
    if (!inst) return;
    items.forEach((it, i) => {
      _m.makeTranslation(it.x, it.y, it.z);
      inst.setMatrixAt(i, _m);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      key={items.length}
      ref={ref}
      layers={NO_MIRROR_LAYER}
      args={[POOL_GEO, getLightPoolMaterial(), items.length]}
    />
  );
}

/** Procedural iron lamppost body — the fallback while the lamp GLB streams in. */
function ProceduralLampBody() {
  return (
    <>
      <mesh position-y={0.1} castShadow>
        <cylinderGeometry args={[0.18, 0.24, 0.2, 8]} />
        <meshStandardMaterial color="#21242b" roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position-y={1.2} castShadow>
        <cylinderGeometry args={[0.055, 0.09, 2.2, 8]} />
        <meshStandardMaterial color="#26303a" roughness={0.5} metalness={0.4} />
      </mesh>
      {/* glowing yellow lantern — the glass itself reads as light, not a black box */}
      <mesh position-y={2.4}>
        <boxGeometry args={[0.3, 0.44, 0.3]} />
        <primitive object={getLanternGlassMaterial()} attach="material" />
      </mesh>
      {/* slim dark frame at the corners so it still reads as a lantern */}
      {[
        [-0.14, -0.14],
        [0.14, -0.14],
        [-0.14, 0.14],
        [0.14, 0.14],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 2.4, z]}>
          <boxGeometry args={[0.035, 0.47, 0.035]} />
          <meshStandardMaterial color="#23262e" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      <mesh position-y={2.72} castShadow>
        <coneGeometry args={[0.26, 0.22, 4]} />
        <meshStandardMaterial color="#23262e" roughness={0.5} />
      </mesh>
    </>
  );
}

