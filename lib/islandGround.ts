import * as THREE from "three";

const SEGS = 72;
const RINGS = 15;
/** Below the deepest trough of the swell (local: 0 is the quay level). */
export const SEABED = -1.4;

/**
 * An island's ground as a polar height field: `outline` is its shore by angle,
 * `height` the relief and `tint` the soil colour at each point.
 */
export function islandGround(
  outline: (a: number) => number,
  groundY: (x: number, z: number) => number,
  tint: (c: THREE.Color, x: number, y: number, z: number) => void
) {
  const pos: number[] = [0, groundY(0, 0), 0];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let r = 1; r <= RINGS; r++) {
    // rings bunch up toward the shore, where the relief is
    const f = Math.pow(r / RINGS, 0.72);
    for (let s = 0; s < SEGS; s++) {
      const a = (s / SEGS) * Math.PI * 2;
      const d = outline(a) * f;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      pos.push(x, groundY(x, z), z);
      const i = 1 + (r - 1) * SEGS + s;
      const j = 1 + (r - 1) * SEGS + ((s + 1) % SEGS);
      if (r === 1) idx.push(0, j, i);
      else idx.push(i - SEGS, j - SEGS, j, i - SEGS, j, i);
    }
  }
  const c = new THREE.Color();
  for (let i = 0; i < pos.length; i += 3) {
    tint(c, pos[i], pos[i + 1], pos[i + 2]);
    col.push(c.r, c.g, c.b);
    uv.push(pos[i] * 0.4, pos[i + 2] * 0.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
