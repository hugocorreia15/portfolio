"use client";

import { type ReactNode, useMemo } from "react";
import * as THREE from "three";
import type { PortDef } from "@/lib/ports";
import { getSurface, getTexture } from "@/lib/textures";
import CostaNova from "@/components/three/costaNova";
import Fabrica from "@/components/three/fabrica";
import Farol from "@/components/three/farol";
import Ria from "@/components/three/ria";
import Rossio from "@/components/three/rossio";
import Salinas from "@/components/three/salinas";
import Universidade from "@/components/three/universidade";

/** Landmark island: dressed-stone quay wall, calçada on top. */
export function Platform({ r }: { r: number }) {
  const materials = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({
      color: "#d6cdbb",
      map: getTexture("ashlar", Math.round((2 * Math.PI * r) / 1.4), 2),
      roughness: 0.95,
    });
    // the top is flush with Aveiro's quays (LAND_Y): a depth offset keeps the
    // plaza on top instead of flickering against the city ground
    const flush = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
    const top = new THREE.MeshStandardMaterial({ color: "#f2ede2", ...getSurface("calcada", r * 0.36, r * 0.36), ...flush });
    return [side, top, side];
  }, [r]);
  return (
    // the wall runs well below the waterline: the swell dips to about -0.33,
    // and a wall ending at 0 opened a flickering gap under every island
    <mesh receiveShadow material={materials}>
      <cylinderGeometry args={[r, r + 0.6, 1.28, 48]} />
    </mesh>
  );
}

function island(id: PortDef["id"], inland: boolean): ReactNode {
  switch (id) {
    case "about":
      return <Ria />;
    case "experience":
      return <Rossio />;
    case "publications":
      return <Fabrica />;
    case "projects":
      return <CostaNova inland={inland} />;
    case "skills":
      return <Salinas />;
    case "education":
      return <Universidade />;
    case "contact":
      return <Farol inland={inland} />;
  }
}

/**
 * The island behind a pier, each modelled in its own file with its own ground,
 * planting and people. They are built at radius 7; where Aveiro's quays leave
 * less room the port's `platformR` shrinks them. `inland`: on dry ground.
 */
export default function Landmark({ port, inland = false }: { port: PortDef; inland?: boolean }) {
  return (
    <group
      position={[port.landmarkPos.x, 0.64, port.landmarkPos.z]}
      rotation-y={port.faceIn}
      scale={(port.platformR ?? 7) / 7}
    >
      {island(port.id, inland)}
    </group>
  );
}
