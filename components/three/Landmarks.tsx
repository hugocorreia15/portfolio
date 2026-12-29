"use client";

import type { ReactNode } from "react";
import type { PortDef } from "@/lib/ports";
import CostaNova from "@/components/three/costaNova";
import Fabrica from "@/components/three/fabrica";
import Farol from "@/components/three/farol";
import Ria from "@/components/three/ria";
import Rossio from "@/components/three/rossio";
import Salinas from "@/components/three/salinas";
import Universidade from "@/components/three/universidade";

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
