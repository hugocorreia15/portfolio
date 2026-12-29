import * as THREE from "three";
import { addLampLighting } from "@/lib/lampLights";
import { driveMaterial } from "@/lib/nightMaterials";

type V3 = [number, number, number];

/** Two-sided blades with a `sway` weight; lit from above, whatever their angle. */
export class Foliage {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private sway: number[] = [];
  tri(points: V3[], colors: THREE.Color[], sway: [number, number, number], n: V3) {
    points.forEach((p, i) => {
      this.pos.push(...p);
      this.nor.push(...n);
      this.col.push(colors[i].r, colors[i].g, colors[i].b);
      this.sway.push(sway[i]);
    });
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aSway", new THREE.Float32BufferAttribute(this.sway, 1));
    return g;
  }
}

/** A tuft of grass: `blades` leaning out from one root. */
export function grassTuft(f: Foliage, rnd: () => number, [x, y, z]: V3, h: number, root: THREE.Color, tips: THREE.Color[], blades = 6) {
  for (let i = 0; i < blades; i++) {
    const a = rnd() * 6.283;
    const lean = 0.1 + rnd() * 0.2;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const [ox, oz] = [x + dx * 0.05, z + dz * 0.05];
    const tip = tips[Math.floor(rnd() * tips.length)];
    f.tri(
      [[ox - dz * 0.022, y, oz + dx * 0.022], [ox + dz * 0.022, y, oz - dx * 0.022], [ox + dx * lean, y + h * (0.7 + rnd() * 0.4), oz + dz * lean]],
      [root, root, tip],
      [0, 0, 1],
      [dx * 0.25, 0.94, dz * 0.25]
    );
  }
}

let foliage: THREE.MeshStandardMaterial | null = null;
/** Vertex-coloured leaves that stir in the sea breeze. */
export function foliageMaterial() {
  if (foliage) return foliage;
  const time = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    addLampLighting(shader);
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aSway;\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float gust = sin(uTime * 1.3 + position.x * 0.9 + position.z * 0.6) + 0.5 * sin(uTime * 3.1 + position.x * 2.3);
        transformed.xz += vec2(0.05, 0.03) * gust * aSway;`
      );
    // both faces of a leaf take the same light from the sky
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\nif (!gl_FrontFacing) normal = -normal;"
    );
  };
  mat.customProgramCacheKey = () => "foliage-sway";
  foliage = driveMaterial(mat, (_m, _night, t) => {
    time.value = t;
  });
  return foliage;
}
