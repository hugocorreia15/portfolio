import * as THREE from "three";
import { ATLAS, hullAt, type Patch, patchRange, stripRect, toCanvas } from "@/lib/moliceiroHull";
import { driveMaterial } from "@/lib/nightMaterials";

/**
 * The paintwork of a moliceiro, after the boats of Aveiro: a border of red
 * flowers and green leaves between blue lines, a scene drawn in black outline,
 * and its saying on a pink ribbon that follows the curve of the prow.
 */

type V2 = [number, number];
type Ctx = CanvasRenderingContext2D;

export interface BoatPalette {
  /** gunwale stripe, and the colour of rail and decks */
  stripe: string;
  rail: string;
  deck: string;
  /** topsides */
  side: string;
  scene: "salt" | "fish" | "love";
  caption: string;
  sternCaption: string;
}

export const PALETTES: BoatPalette[] = [
  { stripe: "#f2b705", rail: "#c4281c", deck: "#2f7d4f", side: "#16191c", scene: "salt", caption: "BONS VENTOS TE TRAGAM", sternCaption: "ATÉ À VOLTA!" },
  { stripe: "#d6452e", rail: "#1f5fa8", deck: "#c4281c", side: "#123a63", scene: "fish", caption: "ISTO É QUE É PEIXE!", sternCaption: "MAR E SAL" },
  { stripe: "#2f6fae", rail: "#2f7d4f", deck: "#e0a11b", side: "#17191b", scene: "love", caption: "AMOR DA RIA NÃO ENJOA", sternCaption: "SÓ TU E EU" },
];

const BLUE = "#1c4fa0";
const RED = "#cf2a1e";
const GREEN = "#2c7a3d";
const YELLOW = "#f0b51f";
const CREAM = "#fbf6e9";
const PINK = "#f0a9ae";
const INK = "#1b1a1d";

/** Outline of the area s0..s1, v0..v1 of the hull. */
function region(ctx: Ctx, patch: Patch, side: number, s0: number, s1: number, v0: number, v1: number) {
  const n = 40;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) ctx.lineTo(...toCanvas(patch, side, hullAt(s0 + ((s1 - s0) * i) / n, v0)));
  for (let i = n; i >= 0; i--) ctx.lineTo(...toCanvas(patch, side, hullAt(s0 + ((s1 - s0) * i) / n, v1)));
  ctx.closePath();
}

function fillRegion(ctx: Ctx, color: string, ...args: [Patch, number, number, number, number, number]) {
  region(ctx, ...args);
  ctx.fillStyle = color;
  ctx.fill();
}

const bandsOf = (pal: BoatPalette): Array<[number, number, string]> => [
  [0, 0.2, "#9c2219"],
  [0.2, 0.7, pal.side],
  [0.7, 0.74, CREAM],
  [0.74, 0.85, pal.stripe],
  [0.85, 0.89, CREAM],
  [0.89, 1, RED],
];

function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, turn: number, fill: string, line = 1.2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.stroke();
  }
}

/** One repeat of the border: a red flower, or a spray of leaves. */
function motif(ctx: Ctx, i: number, r: number) {
  if (i % 2 === 0) {
    for (const k of [-1, 1]) blob(ctx, k * r * 1.15, 0, r * 0.62, r * 0.27, k * 0.35, GREEN, 0.8);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      blob(ctx, Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.4, r * 0.32, a, RED, 0.8);
    }
    blob(ctx, 0, 0, r * 0.28, r * 0.28, 0, YELLOW, 0.8);
  } else {
    for (let p = -1; p <= 1; p++) {
      for (const k of [-1, 1]) blob(ctx, p * r * 0.62 + r * 0.1, k * r * 0.36, r * 0.52, r * 0.2, k * 0.75, p === 0 ? YELLOW : GREEN, 0.8);
    }
  }
}

function border(ctx: Ctx, patch: Patch, side: number, s0: number, s1: number, v: number, r: number, gap: number) {
  let last: V2 | null = null;
  let i = 0;
  for (let k = 0; k <= 400; k++) {
    const s = s0 + ((s1 - s0) * k) / 400;
    const p = toCanvas(patch, side, hullAt(s, v));
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < gap) continue;
    const q = toCanvas(patch, side, hullAt(s + 0.02, v));
    ctx.save();
    ctx.translate(...p);
    ctx.rotate(Math.atan2(q[1] - p[1], q[0] - p[0]));
    motif(ctx, i++, r);
    ctx.restore();
    last = p;
  }
}

/** Letters set one by one along the hull, reading left to right on both sides. */
function curvedText(ctx: Ctx, patch: Patch, side: number, s0: number, s1: number, v: number, text: string, size: number) {
  const [from, to] = side > 0 ? [s0, s1] : [s1, s0];
  const pts = Array.from({ length: 161 }, (_, i) => toCanvas(patch, side, hullAt(from + ((to - from) * i) / 160, v)));
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[160];
  const font = (px: number) => `bold ${px}px "Trebuchet MS", "DejaVu Sans", sans-serif`;
  ctx.font = font(size);
  const wide = ctx.measureText(text).width;
  if (wide > total * 0.94) ctx.font = font((size * total * 0.94) / wide);
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let d = (total - ctx.measureText(text).width) / 2;
  let i = 1;
  for (const ch of text) {
    const w = ctx.measureText(ch).width;
    while (i < 160 && len[i] < d + w / 2) i++;
    const [a, b] = [pts[i - 1], pts[i]];
    const t = (d + w / 2 - len[i - 1]) / (len[i] - len[i - 1] || 1);
    ctx.save();
    ctx.translate(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    ctx.fillText(ch, 0, 1);
    ctx.restore();
    d += w;
  }
}

// ── the scenes ──────────────────────────────────────────────────────────────

/** Filled shape with the sign-painter's black outline; points in scene units. */
function shape(ctx: Ctx, fill: string, pts: V2[], line = 2) {
  ctx.beginPath();
  pts.forEach((p) => ctx.lineTo(...p));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

/** Someone 100 units tall, feet at the origin. */
function figure(ctx: Ctx, x: number, y: number, o: { top: string; low: string; hair: string; skirt?: boolean; arm: V2 }) {
  ctx.save();
  ctx.translate(x, y);
  const skin = "#e9b48c";
  for (const k of [-1, 1]) shape(ctx, o.skirt ? skin : o.low, [[k * 3, -40], [k * 13, -40], [k * 11, 0], [k * 4, 0]]);
  if (o.skirt) shape(ctx, o.low, [[-11, -52], [11, -52], [19, -18], [-19, -18]]);
  shape(ctx, o.top, [[-13, -80], [13, -80], [12, -46], [-12, -46]]);
  for (const [sx, [hx, hy]] of [[-12, [-o.arm[0] * 0.5, -48]], [12, o.arm]] as Array<[number, V2]>) {
    ctx.lineCap = "round";
    for (const [w, c] of [[9, INK], [6, o.top]] as Array<[number, string]>) {
      ctx.beginPath();
      ctx.moveTo(sx, -76);
      ctx.lineTo(hx, hy);
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
    blob(ctx, hx, hy, 4, 4, 0, skin, 1.5);
  }
  blob(ctx, 0, -92, 10, 11, 0, skin, 2);
  ctx.beginPath();
  ctx.arc(0, -94, 11, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fillStyle = o.hair;
  ctx.fill();
  ctx.restore();
}

function scene(ctx: Ctx, kind: BoatPalette["scene"], small: boolean) {
  // sky, ria and near bank fill the whole clip
  ctx.fillStyle = kind === "love" ? "#f6b26b" : "#7cc7e6";
  ctx.fillRect(-300, -300, 600, 300);
  ctx.fillStyle = kind === "love" ? "#fbd9a0" : "#d4eef5";
  ctx.fillRect(-300, -34, 600, 36);
  ctx.fillStyle = "#2f86b5";
  ctx.fillRect(-300, 0, 600, 40);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2;
  for (let k = 0; k < 9; k++) {
    ctx.beginPath();
    ctx.moveTo(-160 + k * 38, 9 + (k % 3) * 10);
    ctx.quadraticCurveTo(-150 + k * 38, 4 + (k % 3) * 10, -140 + k * 38, 9 + (k % 3) * 10);
    ctx.stroke();
  }
  ctx.fillStyle = kind === "salt" ? "#e6cf98" : "#6fa04a";
  ctx.fillRect(-300, 38, 600, 300);
  blob(ctx, kind === "love" ? 0 : 62, kind === "love" ? -26 : -74, 19, 19, 0, YELLOW, 2);
  // a sail on the horizon
  shape(ctx, INK, [[-96, -4], [-60, -4], [-52, -14], [-58, 4], [-94, 4]], 0);
  shape(ctx, CREAM, [[-90, -8], [-68, -8], [-72, -44], [-88, -48]], 1.5);
  if (kind === "salt") {
    for (const [x, r] of [[34, 30], [70, 22]]) shape(ctx, "#ffffff", [[x - r, 48], [x + r, 48], [x, 48 - r * 1.25]]);
    if (!small) {
      figure(ctx, -22, 88, { top: "#f7f3e6", low: BLUE, hair: "#3a2415", skirt: true, arm: [16, -118] });
      shape(ctx, "#c98f3c", [[-46, -36], [4, -36], [-2, -20], [-40, -20]]);
      shape(ctx, "#ffffff", [[-42, -36], [0, -36], [-21, -54]]);
    }
  } else if (kind === "fish") {
    if (!small) figure(ctx, -30, 88, { top: RED, low: "#2a3d63", hair: "#20242a", arm: [30, -92] });
    const [x, y, k] = small ? [0, 14, 0.8] : [24, 12, 0.72];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    shape(ctx, "#9fb4bf", [[-46, -14], [-30, 0], [-46, 16]]);
    blob(ctx, 6, 0, 40, 17, 0, "#b9cbd3", 2.5);
    shape(ctx, "#7f98a5", [[-6, -16], [14, -28], [22, -14]]);
    blob(ctx, 30, -4, 4, 4, 0, "#ffffff", 2);
    ctx.restore();
  } else {
    if (!small) {
      figure(ctx, -20, 90, { top: "#3a73b8", low: "#2b2b35", hair: "#2a1c14", arm: [20, -62] });
      figure(ctx, 20, 90, { top: CREAM, low: RED, hair: "#7a3d18", skirt: true, arm: [-16, -60] });
    }
    const [y, k] = small ? [18, 1.5] : [-52, 0.9];
    ctx.save();
    ctx.translate(0, y);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.bezierCurveTo(-34, -6, -14, -28, 0, -9);
    ctx.bezierCurveTo(14, -28, 34, -6, 0, 18);
    ctx.fillStyle = RED;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

/** A framed painting: s and v are the outer edge of its blue line. */
function panel(ctx: Ctx, patch: Patch, side: number, pal: BoatPalette) {
  const bow = patch === "bow";
  const [s0, s1] = bow ? [7.05, 12.7] : [0.35, 2.85];
  fillRegion(ctx, BLUE, patch, side, s0, s1, 0.07, 0.99);
  fillRegion(ctx, CREAM, patch, side, s0 + 0.06, s1 - 0.08, 0.1, 0.965);
  // flowers follow the stem, smaller ones the inner edge
  border(ctx, patch, side, s0 + 0.22, bow ? 11.2 : s1 - 0.1, 0.19, bow ? 13.5 : 10, bow ? 33 : 25);
  border(ctx, patch, side, bow ? 11.35 : s0 + 0.2, bow ? 12.6 : s1 - 0.1, bow ? 0.52 : 0.9, bow ? 9 : 7, bow ? 22 : 18);
  if (bow) border(ctx, patch, side, 7.5, 10.8, 0.905, 9, 23);
  const [p0, p1] = bow ? [7.42, 10.95] : [0.8, 2.62];
  fillRegion(ctx, BLUE, patch, side, p0, p1, 0.275, 0.845);
  fillRegion(ctx, PINK, patch, side, p0 + 0.07, p1 - 0.07, 0.29, 0.385);
  const text = `«${bow ? pal.caption : pal.sternCaption}»`;
  curvedText(ctx, patch, side, p0 + 0.1, p1 - (bow ? 0.5 : 0.1), 0.337, text, bow ? 19 : 14);
  ctx.save();
  region(ctx, patch, side, p0 + 0.07, p1 - 0.07, 0.4, 0.83);
  ctx.clip();
  ctx.translate(...toCanvas(patch, side, hullAt(bow ? 8.45 : 1.75, bow ? 0.66 : 0.6)));
  const k = bow ? 1.1 : 0.5;
  ctx.scale(k, k);
  scene(ctx, pal.scene, !bow);
  ctx.restore();
}

function paint(pal: BoatPalette, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = ATLAS * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.fillStyle = pal.side;
  ctx.fillRect(0, 0, ATLAS, ATLAS);
  const bands = bandsOf(pal);
  const { x, y, w, h } = stripRect;
  for (const [v0, v1, c] of bands) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y + (1 - v1) * (h - 4) + 2, w, (v1 - v0) * (h - 4) + 1);
  }
  // seams between the strakes
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  for (const v of [0.33, 0.46, 0.58]) ctx.fillRect(x, y + (1 - v) * h, w, 2);
  for (const patch of ["stern", "bow"] as const) {
    const [s0, s1] = patchRange[patch];
    for (const side of [1, -1]) {
      for (const [v0, v1, c] of bands) fillRegion(ctx, c, patch, side, s0, s1, v0 - 0.004, v1);
      if (patch === "bow") {
        // the white wedge that leads the eye into the painting
        fillRegion(ctx, CREAM, patch, side, 6.55, 7.06, 0.2, 0.7);
        fillRegion(ctx, RED, patch, side, 6.68, 6.94, 0.26, 0.64);
        fillRegion(ctx, RED, patch, side, 12.6, s1, 0, 1); // the beak
      }
      fillRegion(ctx, RED, patch, side, patch === "bow" ? 7 : 0, patch === "bow" ? s1 : 1.6, 0, 0.07);
      panel(ctx, patch, side, pal);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

const cache = new Map<BoatPalette, THREE.MeshStandardMaterial>();

/** `fine`: the boat the camera stays close to. */
export function hullPaint(pal: BoatPalette, fine: boolean) {
  let mat = cache.get(pal);
  if (mat) return mat;
  const map = paint(pal, fine ? 1.5 : 1);
  // a touch of self-light keeps the paintwork vivid by day, gone at night
  mat = driveMaterial(
    new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissiveMap: map, emissive: "#ffffff" }),
    (m, night) => {
      m.emissiveIntensity = 0.16 * (1 - night);
    }
  );
  cache.set(pal, mat);
  return mat;
}
