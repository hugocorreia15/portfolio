import type { MeshBuilder } from "@/lib/meshBuilder";

/** Joinery and shells shared by the hand-modelled landmarks. */

type V3 = [number, number, number];
export const WHITE = "#f7f4ec";
export const STONE = "#ddd6c6";
export const PLANKS = ["#a98a62", "#9c7d56", "#b3946c"];

/** The three meshes a building is made of. */
export interface Parts {
  solid: MeshBuilder;
  glass: MeshBuilder;
  roof: MeshBuilder;
}

/** Footprint, eaves, ridge and barge-board colour of a pitched roof. */
export interface RoofSpec {
  w: number;
  d: number;
  /** wall height to the eaves */
  eave: number;
  /** eaves to ridge */
  rise: number;
  color: string;
}

/** One striped wall in the xy plane at z = 0; `rise` > 0 makes it a gable. */
export function stripedWall(b: MeshBuilder, w: number, eave: number, rise: number, color: string, dir: "v" | "h", alt = WHITE) {
  const half = w / 2;
  if (dir === "v") {
    const n = Math.round(w / 0.115) | 1; // odd, so both corners get the colour
    const edges = Array.from({ length: n + 1 }, (_, i) => -half + (w * i) / n);
    const top = (x: number) => eave + rise * (1 - Math.abs(x) / half);
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [edges[i], edges[i + 1]];
      const corners: V3[] = [[x0, 0, 0], [x1, 0, 0], [x1, top(x1), 0]];
      if (x0 < -1e-6 && x1 > 1e-6) corners.push([0, eave + rise, 0]); // the ridge
      corners.push([x0, top(x0), 0]);
      b.poly(corners, i % 2 ? alt : color);
    }
    return;
  }
  const rowH = 0.125;
  const total = eave + rise;
  const at = (y: number) => (y <= eave || rise === 0 ? half : half * Math.max(0, 1 - (y - eave) / rise));
  for (let i = 0, y = 0; y < total - 1e-6; i++) {
    const end = Math.min((i + 1) * rowH, total);
    // split the row that crosses the eaves, where the wall starts to narrow
    const cuts = y < eave - 1e-6 && end > eave + 1e-6 ? [eave, end] : [end];
    for (const y1 of cuts) {
      const [a, c] = [at(y), at(y1)];
      const corners: V3[] = [[-a, y, 0], [a, y, 0], [c, y1, 0]];
      if (c > 1e-6) corners.push([-c, y1, 0]);
      b.poly(corners, i % 2 ? alt : color);
      y = y1;
    }
  }
}

/** A sash window standing proud of the wall; some rooms stay dark at night. */
export function sash(p: Parts, x: number, y: number, w: number, h: number, lit: boolean, shutters?: string) {
  p.solid.box([x, y, 0.02], [w + 0.11, h + 0.11, 0.05], WHITE, "b");
  if (lit) p.glass.poly([[x - w / 2, y - h / 2, 0.048], [x + w / 2, y - h / 2, 0.048], [x + w / 2, y + h / 2, 0.048], [x - w / 2, y + h / 2, 0.048]], "#ffffff");
  else p.solid.poly([[x - w / 2, y - h / 2, 0.048], [x + w / 2, y - h / 2, 0.048], [x + w / 2, y + h / 2, 0.048], [x - w / 2, y + h / 2, 0.048]], "#2c3f4b");
  p.solid.box([x, y, 0.055], [0.025, h, 0.02], WHITE, "bd");
  for (const k of [-1, 1]) p.solid.box([x, y + (k * h) / 6, 0.055], [w, 0.02, 0.02], WHITE, "bd");
  p.solid.box([x, y - h / 2 - 0.07, 0.05], [w + 0.2, 0.035, 0.12], WHITE, "b");
  if (shutters) {
    for (const k of [-1, 1]) {
      const sx = x + k * (w * 0.75 + 0.075);
      p.solid.box([sx, y, 0.025], [w / 2, h + 0.08, 0.04], shutters, "b");
      p.solid.box([sx, y, 0.05], [w / 2 - 0.08, 0.03, 0.02], STONE, "bd");
    }
  }
}

export function door(p: Parts, x: number, w: number, h: number, color: string, glazed: boolean) {
  p.solid.box([x, h / 2, 0.02], [w + 0.13, h + 0.08, 0.05], WHITE, "b");
  const leaf = color === WHITE ? "#ebe6da" : color;
  p.solid.box([x, h / 2 - 0.02, 0.05], [w, h - 0.06, 0.03], leaf, "b");
  if (glazed) {
    const [y0, y1, hw] = [h * 0.48, h * 0.9, w * 0.34];
    p.glass.poly([[x - hw, y0, 0.07], [x + hw, y0, 0.07], [x + hw, y1, 0.07], [x - hw, y1, 0.07]], "#ffffff");
    p.solid.box([x, (y0 + y1) / 2, 0.072], [0.025, y1 - y0, 0.02], leaf, "bd");
  }
  p.solid.box([x + w * 0.36, h * 0.44, 0.075], [0.03, 0.05, 0.03], "#3a3631");
}

/** Railing along x: posts, two rails and balusters. */
export function railing(b: MeshBuilder, x0: number, x1: number, y: number, z: number, h: number, color: string, step = 0.1) {
  const len = x1 - x0;
  if (len < 0.08) return;
  const cx = (x0 + x1) / 2;
  b.box([cx, y + h, z], [len, 0.045, 0.06], color, "");
  b.box([cx, y + 0.06, z], [len, 0.035, 0.04], color, "");
  for (const x of [x0, x1]) b.box([x, y + h / 2 + 0.02, z], [0.06, h + 0.06, 0.06], color);
  const n = Math.max(1, Math.round(len / step));
  for (let i = 1; i < n; i++) b.box([x0 + (len * i) / n, y + h / 2 + 0.02, z], [0.036, h - 0.06, 0.022], color);
}

/** Tiled gable roof (ridge along z) with painted barge boards. */
export function pitchedRoof(p: Parts, hs: RoofSpec) {
  const { w, d, eave, rise, color } = hs;
  const half = w / 2;
  const slope = rise / half;
  const over = 0.08; // past the side walls
  const front = 0.26; // past the gables
  const t = 0.07;
  const zF = d / 2 + front;
  const zB = -d / 2 - 0.12;
  const xE = half + over;
  const yE = eave - over * slope;
  const yR = eave + rise;
  const run = Math.hypot(xE, yR - yE);
  const tile = 0.42;
  for (const k of [-1, 1]) {
    const E = (z: number, dy: number): V3 => [k * xE, yE + dy, z];
    const R = (z: number, dy: number): V3 => [0, yR + dy, z];
    const uvs: Array<[number, number]> = [[zF * tile, 0], [zB * tile, 0], [zB * tile, run * tile], [zF * tile, run * tile]];
    const top: V3[] = [E(zF, t), E(zB, t), R(zB, t), R(zF, t)];
    const under: V3[] = [E(zF, 0), R(zF, 0), R(zB, 0), E(zB, 0)];
    if (k < 0) {
      top.reverse();
      uvs.reverse();
      under.reverse();
    }
    p.roof.poly(top, "#ffffff", uvs);
    p.solid.poly(under, WHITE);
    // the painted barge boards that frame the gable, and the eaves board
    const ang = Math.atan2(yR - yE, xE) * -k;
    p.solid.at([(k * xE) / 2, (yE + yR) / 2 + t / 2, 0], () => {
      p.solid.box([0, -0.02, zF], [run + 0.04, 0.15, 0.05], color, "");
      p.solid.box([0, -0.02, zB], [run + 0.04, 0.13, 0.04], color, "");
    }, 0, ang);
    p.solid.box([k * xE, yE + t / 2, (zF + zB) / 2], [0.05, 0.08, zF - zB], color, "");
  }
  // ridge tiles
  p.solid.box([0, yR + t, (zF + zB) / 2], [0.13, 0.06, zF - zB], "#b9603f", "");
}
