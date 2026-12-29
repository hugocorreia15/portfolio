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

/** Move all of a building's meshes together. */
export function atParts(builders: MeshBuilder[], pos: V3, draw: () => void, rotY = 0) {
  builders.reduceRight<() => void>((inner, b) => () => b.at(pos, inner, rotY), draw)();
}

// ── arches and curved walls ─────────────────────────────────────────────────

/** Round-headed outline standing on y = 0, counter-clockwise from the front. */
export function archOutline(w: number, h: number, z: number, n = 8): V3[] {
  const r = w / 2;
  const pts: V3[] = [[-r, 0, z], [r, 0, z]];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    pts.push([Math.cos(a) * r, h - r + Math.sin(a) * r, z]);
  }
  return pts;
}

/** A round-headed slab from the wall out to `z`. */
export function archSlab(b: MeshBuilder, w: number, h: number, z: number, color: string, n = 8) {
  const face = archOutline(w, h, z, n);
  b.poly(face, color);
  for (let i = 1; i < face.length; i++) {
    const [p, q] = [face[i], face[(i + 1) % face.length]];
    b.poly([p, [p[0], p[1], 0], [q[0], q[1], 0], q], color);
  }
}

/** A round-headed window with a fan of glazing bars, its sill at y = 0. */
export function archWindow(p: Parts, w: number, h: number, o: { frame?: string; bars?: string; lit?: boolean; rim?: number; z?: number } = {}) {
  const { frame = WHITE, bars = WHITE, lit = true, rim = 0.06, z = 0.05 } = o;
  p.solid.at([0, -rim, 0], () => archSlab(p.solid, w + rim * 2, h + rim * 2, z, frame));
  const pane = archOutline(w, h, z + 0.006);
  if (lit) p.glass.poly(pane, "#ffffff");
  else p.solid.poly(pane, "#2c3f4b");
  const spring = h - w / 2;
  const t = 0.022;
  p.solid.box([0, h / 2, z + 0.012], [t, h, 0.016], bars, "bd");
  p.solid.box([0, spring, z + 0.012], [w, t, 0.016], bars, "bd");
  if (spring > w * 0.5) p.solid.box([0, spring / 2, z + 0.012], [w, t, 0.016], bars, "bd");
  for (const k of [-1, 1]) {
    p.solid.at([0, spring, z + 0.012], () => p.solid.box([0, w / 4, 0], [t, w / 2, 0.016], bars, "bd"), 0, k * 0.8);
  }
}

/** A raised semicircular band, as over the factory's windows. */
export function archBand(b: MeshBuilder, y: number, rIn: number, rOut: number, z: number, color: string, n = 8) {
  const at = (r: number, i: number, zz: number): V3 => {
    const a = (i / n) * Math.PI;
    return [Math.cos(a) * r, y + Math.sin(a) * r, zz];
  };
  for (let i = 0; i < n; i++) {
    b.poly([at(rOut, i, z), at(rOut, i + 1, z), at(rIn, i + 1, z), at(rIn, i, z)], color);
    b.poly([at(rOut, i, 0), at(rOut, i + 1, 0), at(rOut, i + 1, z), at(rOut, i, z)], color);
  }
}

/** A wall whose top follows a curve: scrolled gables, scalloped parapets. */
export function profileWall(b: MeshBuilder, x0: number, x1: number, n: number, y0: number, top: (x: number) => number, zBack: number, zFront: number, color: string) {
  for (let i = 0; i < n; i++) {
    const [a, c] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
    const [ta, tc] = [top(a), top(c)];
    b.poly([[a, y0, zFront], [c, y0, zFront], [c, tc, zFront], [a, ta, zFront]], color);
    b.poly([[c, y0, zBack], [a, y0, zBack], [a, ta, zBack], [c, tc, zBack]], color);
    b.poly([[a, ta, zFront], [c, tc, zFront], [c, tc, zBack], [a, ta, zBack]], color);
  }
  b.poly([[x0, y0, zBack], [x0, y0, zFront], [x0, top(x0), zFront], [x0, top(x0), zBack]], color);
  b.poly([[x1, y0, zFront], [x1, y0, zBack], [x1, top(x1), zBack], [x1, top(x1), zFront]], color);
}

// ── town houses ─────────────────────────────────────────────────────────────

export const IRON = "#26302f";

/** A shallow balcony with a wrought-iron rail, its floor at y = 0. */
export function ironBalcony(b: MeshBuilder, w: number, depth: number, h = 0.3) {
  b.box([0, -0.03, depth / 2], [w, 0.06, depth], STONE, "b");
  railing(b, -w / 2 + 0.03, w / 2 - 0.03, 0, depth - 0.03, h, IRON, 0.085);
  for (const k of [-1, 1]) b.box([k * (w / 2 - 0.03), h, depth / 2], [0.03, 0.04, depth], IRON, "");
}

/** Glazed tiles: a diamond in every square of a grid, on the wall at z = 0. */
export function azulejo(b: MeshBuilder, w: number, y0: number, y1: number, diamond: string, cell = 0.2) {
  const nx = Math.round(w / cell);
  const ny = Math.round((y1 - y0) / cell);
  const [cw, ch] = [w / nx, (y1 - y0) / ny];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const [x, y] = [-w / 2 + (i + 0.5) * cw, y0 + (j + 0.5) * ch];
      const [a, c] = [cw * 0.38, ch * 0.38];
      b.poly([[x - a, y, 0.008], [x, y - c, 0.008], [x + a, y, 0.008], [x, y + c, 0.008]], diamond);
    }
  }
}

export interface RowHouse {
  w: number;
  d: number;
  floors: number;
  color: string;
  /** painted joinery */
  door: string;
  /** diamond colour of a tiled façade */
  tiles?: string;
  /** scrolled gable over the cornice instead of plain eaves */
  gable?: boolean;
  balconies?: boolean;
  bays?: number;
}

const FLOOR = 1.14;
const PLINTH_H = 0.14;

/** A narrow town house, front at z = d/2, ridge running along the street. */
export function rowHouse(p: Parts, hs: RowHouse, rnd: () => number) {
  const { w, d, floors, color } = hs;
  const s = p.solid;
  const eave = PLINTH_H + floors * FLOOR + 0.06;
  const rise = d * 0.27;
  const [x, z] = [w / 2, d / 2];
  s.poly([[-x, 0, z], [x, 0, z], [x, eave, z], [-x, eave, z]], color);
  s.poly([[x, 0, -z], [-x, 0, -z], [-x, eave, -z], [x, eave, -z]], color);
  s.poly([[x, 0, z], [x, 0, -z], [x, eave, -z], [x, eave + rise, 0], [x, eave, z]], color);
  s.poly([[-x, 0, -z], [-x, 0, z], [-x, eave, z], [-x, eave + rise, 0], [-x, eave, -z]], color);
  // stone trim: plinth, quoins, string courses, cornice
  s.box([0, PLINTH_H / 2, 0], [w + 0.05, PLINTH_H, d + 0.06], STONE);
  for (const k of [-1, 1]) s.box([k * (x - 0.05), eave / 2, z + 0.012], [0.1, eave, 0.03], STONE, "b");
  for (let f = 1; f < floors; f++) s.box([0, PLINTH_H + f * FLOOR - 0.03, z + 0.015], [w, 0.05, 0.05], STONE, "b");
  s.box([0, eave, z + 0.05], [w + 0.04, 0.1, 0.16], STONE, "");
  s.box([0, eave, -z - 0.03], [w + 0.04, 0.1, 0.1], STONE, "");
  // the tiled roof
  const run = Math.hypot(z + 0.14, rise);
  const uv = (u: number, v: number): [number, number] => [u * 0.42, v * 0.42];
  const [yE, yR, zE] = [eave + 0.05, eave + 0.05 + rise, z + 0.14];
  p.roof.poly([[-x, yE, zE], [x, yE, zE], [x, yR, 0], [-x, yR, 0]], "#ffffff", [uv(0, 0), uv(w, 0), uv(w, run), uv(0, run)]);
  p.roof.poly([[x, yE, -zE], [-x, yE, -zE], [-x, yR, 0], [x, yR, 0]], "#ffffff", [uv(0, 0), uv(w, 0), uv(w, run), uv(0, run)]);
  s.box([0, yR, 0], [w, 0.07, 0.13], "#b9603f", "");
  if (hs.gable) {
    const half = w * 0.36;
    const curve = (gx: number) => {
      const k = Math.min(1, Math.abs(gx) / half);
      return eave + 0.12 + 0.72 * (0.5 + 0.5 * Math.cos(Math.PI * Math.pow(k, 1.25)));
    };
    profileWall(s, -half, half, 12, eave, (gx) => curve(gx) + 0.05, z - 0.06, z - 0.02, STONE);
    profileWall(s, -half * 0.9, half * 0.9, 10, eave, (gx) => curve(gx / 0.9) - 0.02, z - 0.02, z + 0.03, color);
    atParts([s, p.glass], [0, eave + 0.16, z + 0.03], () => archWindow(p, 0.26, 0.42, { frame: STONE, lit: rnd() > 0.4, rim: 0.045, z: 0.03 }));
  }
  const bays = hs.bays ?? 2;
  const bayX = (i: number) => -w / 2 + (w * (i + 0.5)) / bays;
  atParts([s, p.glass], [0, PLINTH_H, z], () => {
    if (hs.tiles) azulejo(s, w - 0.2, FLOOR * 0.1, floors * FLOOR - 0.05, hs.tiles);
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < bays; i++) {
        atParts([s, p.glass], [bayX(i), f * FLOOR, 0], () => {
          if (f === 0 && i === 0) door(p, 0, 0.36, 0.9, hs.door, true);
          else if (f > 0 && hs.balconies) {
            door(p, 0, 0.36, 0.86, hs.door, true);
            atParts([s], [0, 0.02, 0], () => ironBalcony(s, 0.58, 0.24));
          } else sash(p, 0, 0.6, 0.34, 0.54, rnd() > 0.35);
        });
      }
    }
  });
  if (rnd() > 0.4) {
    s.box([w * 0.28, yR + 0.1, -d * 0.2], [0.24, 0.55, 0.24], WHITE);
    s.box([w * 0.28, yR + 0.4, -d * 0.2], [0.31, 0.06, 0.31], "#b9603f", "");
  }
}
