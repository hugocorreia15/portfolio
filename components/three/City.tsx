"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { BRIDGE_TS, CANAL } from "@/lib/ports";
import { getSurface } from "@/lib/textures";
import { MODELS } from "@/lib/models";
import BeiraMar from "@/components/three/beiraMar";
import Islets from "@/components/three/islets";
import { ModelPlacement } from "@/components/three/PlacedModel";
import { Gulls } from "@/components/three/wildlife";

export function ArchBridge({
  position,
  rotY,
  r = 3.6,
  span = 3.4,
}: {
  position: [number, number, number];
  rotY: number;
  r?: number;
  span?: number;
}) {
  return (
    <group position={position} rotation-y={rotY}>
      {/* arch shell — the boat sails through the opening */}
      <mesh rotation-x={Math.PI / 2} castShadow>
        <cylinderGeometry args={[r, r, span, 28, 1, true, Math.PI / 2, Math.PI]} />
        <meshStandardMaterial
          color="#e9e2d2"
          side={THREE.DoubleSide}
          {...getSurface("plaster", 4, 1)}
        />
      </mesh>
      {/* railings along both edges of the deck */}
      {[-(span / 2 - 0.1), span / 2 - 0.1].map((z) => (
        <mesh key={z} position-z={z}>
          <torusGeometry args={[r + 0.06, 0.07, 8, 28, Math.PI]} />
          <meshStandardMaterial color="#c8bfa8" roughness={0.8} />
        </mesh>
      ))}
      {/* abutments resting on the banks (drafted deep so waves never expose them) */}
      {[-(r + 0.3), r + 0.3].map((x) => (
        <mesh key={x} position={[x, 0.3, 0]} castShadow>
          <boxGeometry args={[1.7, 2.2, span + 0.2]} />
          <meshStandardMaterial color="#ddd5c2" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

/** Real Ponte de Carcavelos spanning the canal; procedural arch is the fallback. */
export function BridgeModel({
  position,
  rotY,
  r = 3.6,
  span = 3.4,
}: {
  position: [number, number, number];
  rotY: number;
  r?: number;
  span?: number;
}) {
  const size = THREE.MathUtils.clamp(r * 2.9, 10, 16);
  return (
    <ModelPlacement
      url={MODELS.bridge}
      position={position}
      rotY={rotY}
      size={size}
      yOffset={-0.5}
    >
      <ArchBridge position={[0, 0, 0]} rotY={0} r={r} span={span} />
    </ModelPlacement>
  );
}

function Bridge({ t }: { t: number }) {
  const { pos, rotY } = useMemo(() => {
    const p = CANAL.getPointAt(t);
    const tan = CANAL.getTangentAt(t);
    return { pos: [p.x, 0, p.z] as [number, number, number], rotY: Math.atan2(tan.x, tan.z) };
  }, [t]);
  return <BridgeModel position={pos} rotY={rotY} />;
}

export default function City() {
  return (
    <>
      <BeiraMar />
      <Islets />
      {BRIDGE_TS.map((t) => (
        <Bridge key={t} t={t} />
      ))}
      <Gulls center={[0, 0]} radius={70} />
    </>
  );
}
