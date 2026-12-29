"use client";

import * as THREE from "three";
import { archBand, archSlab, archWindow, atParts, door, IRON, ironBalcony, type Parts, profileWall, railing, type RowHouse, rowHouse, sash, STONE, WHITE } from "@/lib/houseParts";
import { SEABED } from "@/lib/islandGround";
import { islandMaterials } from "@/lib/islandMaterials";
import { MeshBuilder } from "@/lib/meshBuilder";
import { Foliage, foliageMaterial } from "@/lib/foliage";
import { MODELS } from "@/lib/models";
import { getWindowGlassMaterial } from "@/lib/nightMaterials";
import { mulberry32 } from "@/lib/ports";
import { NO_MIRROR_LAYER } from "@/lib/reflection";
import { ball, bollard, facet, leafTree, palmCrown, palmTrunk, person, quay, strut } from "@/lib/scenery";
import { ModelPlacement } from "@/components/three/PlacedModel";
import { Lamppost } from "@/components/three/props";

/**
 * The town in the middle of the ria: the Igreja das Barrocas on its terrace,
 * and round it the old railway station with its azulejo panels, the harbour
 * office standing on arches over the water, a garden with its bandstand, and
 * terraces of Beira-Mar houses. Two obelisks mark the water stairs, as the
 * Pirâmides do at the mouth of the canal. Everything faces the water.
 */

type V3 = [number, number, number];

/** Quay level over the water. */
export const TOWN_Y = 0.74;
export const TOWN_AT: V3 = [-1, 0, 1];

/** Corners of the town quay. */
export const TOWN_QUAY: Array<[number, number]> = Array.from({ length: 28 }, (_, i) => {
  const a = ((i + 0.5) / 28) * Math.PI * 2;
  const r = 14.45 + 0.22 * Math.sin(i * 2.3 + 1);
  return [Math.cos(a) * r, Math.sin(a) * r];
});

/** Set something down facing outward: `deg` clockwise from the front, `r` from the centre. */
function facing(builders: MeshBuilder[], deg: number, r: number, draw: () => void) {
  const a = (deg * Math.PI) / 180;
  atParts(builders, [Math.sin(a) * r, 0, Math.cos(a) * r], draw, a);
}

// ── the station ─────────────────────────────────────────────────────────────

const TILE = "#2c5fae";
const TILE_PALE = "#c7dcf0";
const TILE_MID = "#6f9bd1";
const TILE_GOLD = "#d5a63e";

/** A tile panel in its scrolled frame: hills, the ria and a sail, all in blue. */
function tilePanel(b: MeshBuilder, x: number, y: number, w: number, h: number, seed: number, crest = false) {
  b.at([x, y, 0], () => {
    const [hw, z] = [w / 2, 0.02];
    b.box([0, h / 2, z / 2], [w, h, z], TILE, "b");
    const flat = (pts: Array<[number, number]>, color: string, dz: number) => b.poly(pts.map(([px, py]): V3 => [px, py, z + dz]), color);
    const [iw, y0, y1] = [hw - 0.035, 0.035, h - 0.035];
    flat([[-iw, y0], [iw, y0], [iw, y1], [-iw, y1]], TILE_PALE, 0.004);
    const m = y0 + (y1 - y0) * 0.45;
    const peak = iw * (0.5 * Math.sin(seed * 2.1));
    flat([[-iw, m], [iw, m], [iw, m + 0.06], [peak + iw * 0.3, m + 0.09], [peak, m + (y1 - m) * 0.7], [-iw, m + 0.1]], TILE_MID, 0.007);
    flat([[-iw, y0], [iw, y0], [iw, m], [-iw, m]], "#8fb4de", 0.01);
    flat([[-iw, y0], [iw * 0.5, y0], [-iw, y0 + (m - y0) * 0.8]], TILE, 0.013);
    const sx = iw * 0.35 * Math.cos(seed);
    flat([[sx - 0.05, m - 0.05], [sx + 0.05, m - 0.05], [sx + 0.03, m + 0.1], [sx - 0.04, m + 0.12]], "#f4f8fc", 0.016);
    if (crest) {
      profileWall(b, -hw * 0.8, hw * 0.8, 8, h, (px) => h + 0.03 + 0.13 * Math.pow(Math.cos((px / hw) * 1.75), 2), 0, z, TILE_MID);
      flat([[-0.05, h + 0.02], [0.05, h + 0.02], [0.03, h + 0.1], [-0.03, h + 0.1]], TILE_GOLD, 0.004);
    }
  });
}

/** Hipped roof over a block, eaves at y. */
function hipRoof(p: Parts, w: number, d: number, y: number, rise: number, over = 0.16) {
  const [x, z] = [w / 2 + over, d / 2 + over];
  const ridge = Math.max(0.01, x - z);
  const k = 0.42;
  const run = Math.hypot(z, rise);
  p.solid.box([0, y - 0.03, 0], [w + over * 2, 0.07, d + over * 2], WHITE, "");
  for (const s of [1, -1]) {
    p.roof.poly([[-x * s, y, z * s], [x * s, y, z * s], [ridge * s, y + rise, 0], [-ridge * s, y + rise, 0]], "#ffffff", [[-x * k, 0], [x * k, 0], [ridge * k, run * k], [-ridge * k, run * k]]);
    p.roof.poly([[x * s, y, z * s], [x * s, y, -z * s], [ridge * s, y + rise, 0]], "#ffffff", [[-z * k, 0], [z * k, 0], [0, run * k]]);
  }
}

function station(p: Parts, rnd: () => number) {
  const s = p.solid;
  const both = [s, p.glass];
  const lime = "#f8f5ec";
  const lit = () => rnd() > 0.35;
  // tall centre, two gabled wings and low ends
  const [cw, cd, ch] = [2.2, 2.3, 3.75];
  s.box([0, ch / 2, 0], [cw, ch, cd], lime);
  hipRoof(p, cw, cd, ch, 0.55, 0.2);
  for (const k of [-1, 1]) {
    s.box([k * 1.85, 1.3, -0.05], [1.5, 2.6, 2.0], lime);
    s.box([k * 3.05, 0.95, -0.1], [0.95, 1.9, 1.75], lime);
    atParts([s, p.roof], [k * 1.85, 0, -0.05], () => hipRoof(p, 1.5, 2.0, 2.6, 0.42, 0.13));
    atParts([s, p.roof], [k * 3.05, 0, -0.1], () => hipRoof(p, 0.95, 1.75, 1.9, 0.34, 0.12));
    // little domed chimneys
    s.box([k * 2.4, 3.0, -0.3], [0.2, 0.7, 0.2], WHITE);
    ball(s, [k * 2.4, 3.42, -0.3], 0.13, WHITE, 1);
  }
  s.box([0, 0.07, 0], [cw + 0.08, 0.14, cd + 0.08], STONE);
  atParts(both, [0, 0, cd / 2], () => {
    for (const k of [-1, 1]) s.box([k * (cw / 2 - 0.05), ch / 2, 0.012], [0.12, ch, 0.04], WHITE, "b");
    for (const x of [-0.66, 0, 0.66]) {
      atParts(both, [x, 0.1, 0], () => archWindow(p, 0.4, 1.02, { frame: STONE, lit: true, rim: 0.05 }));
      if (x !== 0) sash(p, x, 1.85, 0.3, 0.52, lit());
      sash(p, x, 3.12, 0.28, 0.44, lit());
    }
    for (const x of [-0.98, -0.33, 0.33, 0.98]) tilePanel(s, x, 0.22, x * x > 0.5 ? 0.15 : 0.2, 0.72, x * 9);
    // the great tile canopy over the balcony door
    s.box([0, 1.32, 0.03], [cw, 0.06, 0.08], STONE, "b");
    atParts(both, [0, 1.45, 0], () => {
      archSlab(s, 1.02, 1.05, 0.016, TILE, 10);
      archSlab(s, 0.82, 0.96, 0.024, TILE_PALE, 10);
      archBand(s, 0.55, 0.33, 0.38, 0.034, TILE_GOLD, 10);
      door(p, 0, 0.32, 0.74, WHITE, true);
      s.at([0, 0.02, 0], () => ironBalcony(s, 0.72, 0.26, 0.28));
    });
    // wavy drip-mould above it
    profileWall(s, -0.95, 0.95, 16, 2.5, (x) => 2.6 + 0.13 * Math.pow(Math.cos((x / 0.95) * 1.57), 2), 0, 0.13, STONE);
    tilePanel(s, 0, 2.76, 0.46, 0.1, 3);

  });
  for (const k of [-1, 1]) {
    atParts(both, [k * 1.85, 0, 0.95], () => {
      door(p, 0, 0.38, 0.92, WHITE, true);
      for (const x of [-0.47, 0.47]) tilePanel(s, x, 0.16, 0.46, 0.62, k * 3 + x * 5, true);
      s.box([0, 1.24, 0.03], [1.5, 0.05, 0.07], STONE, "b");
      atParts(both, [0, 1.36, 0], () => {
        archSlab(s, 0.86, 1.02, 0.016, TILE, 10);
        archSlab(s, 0.68, 0.93, 0.024, TILE_PALE, 10);
        door(p, 0, 0.3, 0.7, "#b3352b", true);
        s.at([0, 0.02, 0], () => ironBalcony(s, 0.62, 0.24, 0.27));
      });
      for (const x of [-0.56, 0.56]) sash(p, x, 1.86, 0.2, 0.42, lit());
      // the scrolled gable, with its tiled tympanum
      const gable = (x: number) => 2.62 + 0.5 * Math.pow(Math.cos(Math.min(1, Math.abs(x) / 0.62) * 1.57), 0.8);
      profileWall(s, -0.62, 0.62, 14, 2.55, (x) => gable(x) + 0.06, -0.12, 0.1, WHITE);
      profileWall(s, -0.46, 0.46, 10, 2.62, (x) => gable(x * 1.28) - 0.06, 0.09, 0.115, TILE);
    });
    atParts(both, [k * 3.05, 0, 0.775], () => {
      sash(p, 0, 1.1, 0.3, 0.3, lit());
      tilePanel(s, 0, 0.14, 0.78, 0.6, k * 7, true);
    });
  }
  // the platform side: clock, doors and the iron awning
  atParts(both, [0, 0, -cd / 2], () => {
    for (const x of [-0.62, 0.62]) sash(p, x, 3.0, 0.3, 0.44, false);
    s.add(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 16).rotateX(Math.PI / 2).translate(0, 2.55, 0.03), IRON);
    s.add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16).rotateX(Math.PI / 2).translate(0, 2.55, 0.032), "#fbf8ee");
    s.box([0, 2.61, 0.07], [0.02, 0.13, 0.01], IRON, "b");
    s.box([0.05, 2.55, 0.07], [0.1, 0.02, 0.01], IRON, "b");
    for (const x of [-2.6, -1.6, -0.5, 0.5, 1.6, 2.6]) atParts(both, [x, 0, Math.abs(x) > 1 ? -0.1 : 0], () => door(p, 0, 0.4, 1.0, "#2d5b46", true));
    s.at([0, 1.42, 0.5], () => {
      s.box([0, 0, 0], [6.4, 0.05, 1.2], "#5d6b68", "");
      for (let i = 0; i < 32; i++) s.box([-3.1 + i * 0.2, -0.08, 0.6], [0.09, 0.14, 0.02], WHITE, "");
      for (const x of [-3, -1.8, -0.6, 0.6, 1.8, 3]) strut(s, [x, -1.42, 0.45], [x, 0, 0.45], 0.035, 0.03, "#2d5b46", 6);
    });
  }, Math.PI);
}

// ── the harbour office ──────────────────────────────────────────────────────

/** Antiga Capitania: cream walls on stone arches, half over the water. */
function harbourOffice(p: Parts, rnd: () => number) {
  const s = p.solid;
  const both = [s, p.glass];
  const [w, d, h] = [6.6, 2.3, 2.35];
  const front = d / 2;
  const cream = "#eed9a6";
  s.box([0, h / 2, 0], [w, h, d], cream);
  s.box([0, 0.02, 0.06], [w + 0.2, 0.12, d + 0.2], WHITE, "");
  // the arches it stands on
  const n = 9;
  const step = w / n;
  s.at([0, 0, front + 0.02], () => {
    s.poly([[-w / 2, SEABED, -0.32], [w / 2, SEABED, -0.32], [w / 2, -0.03, -0.32], [-w / 2, -0.03, -0.32]], "#1c2322");
    for (let i = 0; i <= n; i++) s.box([-w / 2 + i * step, SEABED / 2 - 0.02, -0.16], [0.15, -SEABED, 0.36], "#a89f8c", "b");
    for (let i = 0; i < n; i++) s.at([-w / 2 + (i + 0.5) * step, 0, 0], () => archBand(s, -0.36, step / 2 - 0.08, step / 2 + 0.06, 0.03, "#b9b09c", 8));
    s.box([0, -0.07, -0.13], [w + 0.1, 0.12, 0.36], STONE, "");
  });
  for (const k of [-1, 1]) s.poly(k > 0 ? [[w / 2, SEABED, front], [w / 2, SEABED, -front], [w / 2, 0, -front], [w / 2, 0, front]] : [[-w / 2, SEABED, -front], [-w / 2, SEABED, front], [-w / 2, 0, front], [-w / 2, 0, -front]], "#a89f8c");
  atParts(both, [0, 0, front], () => {
    for (const x of [-w / 2 + 0.07, -0.72, 0.72, w / 2 - 0.07]) s.box([x, h / 2, 0.015], [0.13, h, 0.05], WHITE, "b");
    s.box([0, 1.26, 0.03], [w, 0.08, 0.08], WHITE, "b");
    s.box([0, h, 0.05], [w + 0.1, 0.12, 0.2], WHITE, "");
    // wide three-light windows below, small ones above
    for (const x of [-2.7, -1.45, 0, 1.45, 2.7]) {
      atParts(both, [x, 0.26, 0], () => {
        const ww = x === 0 ? 1.0 : 0.86;
        const arc = (r: number, z: number): V3[] => [[-ww / 2 - r, -r, z], [ww / 2 + r, -r, z], ...Array.from({ length: 9 }, (_, i): V3 => [Math.cos((i / 8) * Math.PI) * (ww / 2 + r), 0.46 + Math.sin((i / 8) * Math.PI) * (0.26 + r), z])];
        s.poly(arc(0.07, 0.03), WHITE);
        p.glass.poly(arc(0, 0.036), "#ffffff");
        for (const bx of [-ww / 6, ww / 6]) s.box([bx, 0.34, 0.042], [0.035, 0.7, 0.02], WHITE, "bd");
        s.box([0, 0.46, 0.042], [ww, 0.03, 0.02], WHITE, "bd");
      });
    }
    for (const x of [-2.95, -2.35, -1.75, -1.12, 1.12, 1.75, 2.35, 2.95]) sash(p, x, 1.8, 0.24, 0.48, rnd() > 0.35);

    // balcony under the scrolled pediment and its flag
    atParts(both, [0, 1.32, 0], () => {
      for (const x of [-0.36, 0, 0.36]) atParts(both, [x, 0.02, 0], () => door(p, 0, 0.27, 0.78, WHITE, true));
      s.box([0, -0.02, 0.17], [1.5, 0.07, 0.36], WHITE, "b");
      railing(s, -0.72, 0.72, 0.01, 0.32, 0.26, WHITE, 0.09);
    });
    const crown = (x: number) => {
      const k = Math.abs(x) / 0.95;
      return h + 0.12 + (k < 0.5 ? 0.62 + 0.14 * Math.cos((k / 0.5) * 1.57) : 0.12 + 0.42 * Math.pow(1 - (k - 0.5) / 0.5, 1.7));
    };
    profileWall(s, -0.95, 0.95, 20, h, crown, -0.2, 0.09, WHITE);
    s.add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 14).rotateX(Math.PI / 2).translate(0, h + 0.46, 0.1), cream);
    for (const k of [-1, 1]) ball(s, [k * 0.88, h + 0.36, -0.05], 0.08, WHITE, 1);
    strut(s, [0, h + 0.8, -0.05], [0, h + 1.85, -0.05], 0.022, 0.014, IRON, 5);
    for (const face of [1, -1]) {
      const cloth = (x0: number, x1: number, c: string) => {
        const at = (x: number, y: number): V3 => [x, h + y - x * 0.12, -0.05 + 0.06 * Math.sin(x * 9)];
        const pts = [at(x0, 1.4), at(x1, 1.4), at(x1, 1.82), at(x0, 1.82)];
        s.poly(face > 0 ? pts : pts.reverse(), c);
      };
      cloth(0.02, 0.26, "#2f7d3f");
      cloth(0.26, 0.44, "#c9281f");
      cloth(0.44, 0.64, "#c9281f");
    }
  });
  // the long roof of dark slate, and a lantern at one end
  const [x, z, top] = [w / 2 + 0.06, d / 2 + 0.06, h + 0.95];
  for (const k of [1, -1]) {
    s.poly([[-x * k, h + 0.05, z * k], [x * k, h + 0.05, z * k], [(x - 0.35) * k, top, 0.18 * k], [(0.35 - x) * k, top, 0.18 * k]], "#4a5150");
    s.poly([[x * k, h + 0.05, z * k], [x * k, h + 0.05, -z * k], [(x - 0.35) * k, top, -0.18 * k], [(x - 0.35) * k, top, 0.18 * k]], "#3f4645");
  }
  s.box([0, top + 0.01, 0], [w - 0.6, 0.06, 0.4], "#6a7370", "");
  s.at([-w / 2 + 0.6, top - 0.1, 0], () => {
    s.box([0, 0.25, 0], [0.5, 0.5, 0.5], WHITE);
    s.add(new THREE.SphereGeometry(0.27, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.5, 0), WHITE);
    ball(s, [0, 0.82, 0], 0.05, IRON);
  });
  for (const k of [-1, 1]) {
    atParts(both, [(k * w) / 2, 0, 0], () => {
      s.box([0, 1.26, 0.02], [d, 0.08, 0.05], WHITE, "b");
      for (const x of [-0.55, 0.55]) for (const y of [0.68, 1.8]) sash(p, x, y, 0.3, 0.5, x * k > 0);
    }, (k * Math.PI) / 2);
  }
  atParts(both, [0, 0, -front], () => {
    door(p, 0, 0.5, 1.05, "#2d5b46", true);
    for (const wx of [-2.6, -1.4, 1.4, 2.6]) for (const y of [0.75, 1.8]) sash(p, wx, y, 0.34, 0.5, wx > 0);
  }, Math.PI);
}

// ── the garden ──────────────────────────────────────────────────────────────

/** The bandstand: eight iron columns under a scalloped zinc roof. */
function bandstand(b: MeshBuilder) {
  const at = (i: number, r: number): [number, number] => [Math.cos(((i + 0.5) / 8) * Math.PI * 2) * r, Math.sin(((i + 0.5) / 8) * Math.PI * 2) * r];
  b.add(facet(new THREE.CylinderGeometry(1.5, 1.6, 0.42, 8).rotateY(Math.PI / 8).translate(0, 0.21, 0)), "#e8e0cd");
  b.add(facet(new THREE.CylinderGeometry(1.56, 1.56, 0.06, 8).rotateY(Math.PI / 8).translate(0, 0.45, 0)), STONE);
  const green = "#2f6b57";
  for (let i = 0; i < 8; i++) {
    const [x, z] = at(i, 1.32);
    const [x2, z2] = at(i + 1, 1.32);
    strut(b, [x, 0.46, z], [x, 1.95, z], 0.045, 0.032, green, 6);
    ball(b, [x, 0.52, z], 0.07, green);
    const mid = Math.atan2(-(z2 - z), x2 - x);
    b.at([(x + x2) / 2, 0.48, (z + z2) / 2], () => {
      const half = Math.hypot(x2 - x, z2 - z) / 2;
      if (i !== 1) railing(b, -half, half, 0, 0, 0.4, green, 0.11);
      // lace under the eaves
      for (let k = 0; k < 5; k++) b.add(new THREE.TorusGeometry(0.085, 0.012, 3, 7, Math.PI).translate(-half + 0.1 + k * 0.2, 1.34, 0), "#f4efe2");
      b.box([0, 1.45, 0], [half * 2, 0.05, 0.05], "#f4efe2", "");
    }, mid);
  }
  const roof = (r0: number, r1: number, y0: number, y1: number, c: string) => b.add(facet(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8, 1, true).rotateY(Math.PI / 8).translate(0, (y0 + y1) / 2, 0)), c);
  roof(1.68, 1.0, 1.95, 2.3, "#6f9488");
  roof(1.0, 0.3, 2.3, 2.85, "#7da295");
  roof(0.3, 0.02, 2.85, 3.15, "#6f9488");
  b.add(new THREE.CylinderGeometry(1.66, 1.66, 0.03, 8).rotateY(Math.PI / 8).translate(0, 1.95, 0), "#e8e0cd");
  ball(b, [0, 3.22, 0], 0.07, "#d5a63e", 1);
}

/** A flower bed in a stone kerb. */
function bed(b: MeshBuilder, x: number, z: number, r: number, rnd: () => number) {
  b.add(new THREE.CylinderGeometry(r, r + 0.03, 0.14, 14).translate(x, 0.07, z), STONE);
  b.add(new THREE.CylinderGeometry(r - 0.07, r - 0.07, 0.03, 14).translate(x, 0.145, z), "#5f7f3a");
  const blooms = ["#d8432f", "#f0b51f", "#f6efe2", "#c4587f"];
  for (let i = 0; i < 16; i++) {
    const [a, k] = [i * 2.4, (r - 0.14) * Math.sqrt((i + 0.5) / 16)];
    ball(b, [x + Math.cos(a) * k, 0.21 + rnd() * 0.05, z + Math.sin(a) * k], 0.055, blooms[i % 4]);
  }
}

// ── the square ──────────────────────────────────────────────────────────────

/** Water stairs between two obelisks. */
function waterStairs(b: MeshBuilder) {
  const edge = 14.35;
  for (let i = 0; i < 5; i++) {
    const h = -SEABED - i * 0.19;
    b.box([0, SEABED + h / 2, edge + 0.12 + i * 0.26], [3.4, h, 0.26 + (i === 0 ? 0.3 : 0)], i % 2 ? "#cfc6b2" : STONE);
  }
  for (const k of [-1, 1]) {
    b.box([k * 1.95, (SEABED + 0.3) / 2, edge + 0.35], [0.5, 0.3 - SEABED, 1.5], "#c9bfa9");
    b.at([k * 1.95, 0.3, edge + 0.3], () => {
      b.box([0, 0.12, 0], [0.62, 0.24, 0.62], STONE);
      b.box([0, 0.42, 0], [0.46, 0.38, 0.46], WHITE);
      b.box([0, 0.63, 0], [0.56, 0.07, 0.56], STONE, "");
      b.add(facet(new THREE.CylinderGeometry(0.11, 0.25, 1.75, 4).rotateY(Math.PI / 4).translate(0, 1.54, 0)), WHITE);
      b.add(facet(new THREE.ConeGeometry(0.11, 0.2, 4).rotateY(Math.PI / 4).translate(0, 2.51, 0)), STONE);
      ball(b, [0, 2.68, 0], 0.08, "#d5a63e", 1);
    });
  }
}

/** A compass rose set into the calçada. */
function mosaic(b: MeshBuilder) {
  const dark = "#4a4d50";
  const y = 0.03;
  b.at([0, y, 9.35], () => {
    const ring = (r0: number, r1: number) => {
      for (let i = 0; i < 28; i++) {
        const [a, c] = [(i / 28) * Math.PI * 2, ((i + 1) / 28) * Math.PI * 2];
        b.poly([[Math.cos(a) * r0, 0, Math.sin(a) * r0], [Math.cos(c) * r0, 0, Math.sin(c) * r0], [Math.cos(c) * r1, 0, Math.sin(c) * r1], [Math.cos(a) * r1, 0, Math.sin(a) * r1]], dark);
      }
    };
    b.poly(Array.from({ length: 28 }, (_, i): V3 => [Math.cos((-i / 28) * Math.PI * 2) * 2.12, -0.008, Math.sin((-i / 28) * Math.PI * 2) * 2.12]), "#efe9dc");
    ring(2.0, 1.86);
    ring(1.76, 1.7);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const long = i % 2 === 0 ? 1.62 : 1.05;
      const tip: V3 = [Math.cos(a) * long, 0, Math.sin(a) * long];
      for (const k of [-1, 1]) {
        const hip: V3 = [Math.cos(a + k * 0.39) * 0.36, 0, Math.sin(a + k * 0.39) * 0.36];
        b.poly(k > 0 ? [[0, 0, 0], hip, tip] : [[0, 0, 0], tip, hip], k > 0 ? dark : "#b9762f");
      }
    }
  });
}

/** The terrace the church stands on, with a stair to the square. */
function terrace(b: MeshBuilder) {
  for (const [r, y0, y1, c] of [[5.35, -0.02, 0.16, "#cfc6b2"], [5.05, 0.16, 0.32, STONE]] as Array<[number, number, number, string]>) {
    b.add(facet(new THREE.CylinderGeometry(r, r + 0.04, y1 - y0, 12).rotateY(Math.PI / 12).translate(0, (y0 + y1) / 2, 0)), c);
  }
}

/** A woman of the ria in bronze, a sheaf in her arms, as by the canal. */
function statue(b: MeshBuilder, x: number, z: number, turn: number) {
  const bronze = "#4f5f55";
  b.at([x, 0, z], () => {
    b.box([0, 0.25, 0], [0.62, 0.5, 0.62], STONE);
    b.box([0, 0.53, 0], [0.7, 0.07, 0.7], "#cfc6b2", "");
    b.at([0, 0.56, 0], () => {
      strut(b, [0, 0, 0], [0, 0.72, 0], 0.24, 0.14, bronze, 9);
      strut(b, [0, 0.7, 0], [0, 1.12, 0.02], 0.14, 0.17, bronze, 9);
      strut(b, [0, 1.05, 0], [0, 1.3, 0], 0.17, 0.08, bronze, 9);
      ball(b, [0, 1.36, 0.03], 0.11, bronze, 1);
      for (const k of [-1, 1]) {
        strut(b, [k * 0.17, 1.08, 0], [k * 0.2, 0.84, 0.14], 0.055, 0.05, bronze, 6);
        strut(b, [k * 0.2, 0.84, 0.14], [k * -0.04, 0.96, 0.24], 0.05, 0.04, bronze, 6);
      }
      for (let i = 0; i < 6; i++) ball(b, [0.09 * Math.cos(i), 0.98 + i * 0.06, 0.24], 0.075, "#5c6d5a");
    });
  }, turn);
}

/** One of the town's free bicycles, leaning in its rack. */
function bike(b: MeshBuilder, x: number, z: number, turn: number, color: string) {
  b.at([x, 0.2, z], () => {
    for (const k of [-0.27, 0.27]) b.add(new THREE.TorusGeometry(0.18, 0.014, 4, 14).translate(k, 0, 0), "#23272b");
    const [seat, crank, head] = [[-0.12, 0.3, 0], [-0.03, 0, 0], [0.2, 0.3, 0]] as V3[];
    for (const [p, q] of [[[-0.27, 0, 0], crank], [[-0.27, 0, 0], seat], [crank, seat], [crank, head], [seat, head], [head, [0.27, 0, 0]]] as Array<[V3, V3]>) strut(b, p, q, 0.014, 0.014, color, 4);
    b.box([-0.12, 0.34, 0], [0.13, 0.03, 0.07], "#23272b", "");
    strut(b, [0.2, 0.3, 0], [0.2, 0.4, 0], 0.012, 0.012, IRON, 4);
    b.box([0.2, 0.4, 0], [0.03, 0.02, 0.28], IRON, "");
  }, turn);
}

function bench(b: MeshBuilder, x: number, z: number, turn: number) {
  b.at([x, 0, z], () => {
    for (const k of [-0.42, 0.42]) b.box([k, 0.14, 0], [0.05, 0.28, 0.34], IRON);
    for (let i = 0; i < 3; i++) b.box([0, 0.29, -0.11 + i * 0.11], [1.0, 0.03, 0.09], "#a1764a", "");
    for (let i = 0; i < 2; i++) b.box([0, 0.41 + i * 0.12, -0.19], [1.0, 0.09, 0.025], "#a1764a", "");
  }, turn);
}

/** Washing strung across an alley. */
function washing(b: MeshBuilder, from: V3, to: V3, rnd: () => number) {
  const n = 7;
  const colors = ["#f4f1e8", "#c9524a", "#5b8fb5", "#f4f1e8", "#e2b13c", "#7fa58a"];
  const at = (t: number): V3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - 0.25 * 4 * t * (1 - t) * 0.5, from[2] + (to[2] - from[2]) * t];
  for (let i = 0; i < 6; i++) strut(b, at(i / 6), at((i + 1) / 6), 0.006, 0.006, "#d9d2c0", 3);
  for (let i = 1; i < n; i++) {
    const [p, q] = [at((i - 0.32) / n), at((i + 0.32) / n)];
    const drop = 0.26 + rnd() * 0.2;
    const pts: V3[] = [[p[0], p[1] - drop, p[2]], [q[0], q[1] - drop, q[2]], q, p];
    const c = colors[Math.floor(rnd() * colors.length)];
    b.poly(pts, c);
    b.poly([...pts].reverse(), c);
  }
}

// ── the terraces of houses ──────────────────────────────────────────────────

const ROWS: Array<{ deg: number; houses: Array<Omit<RowHouse, "d">> }> = [
  {
    deg: 92,
    houses: [
      { w: 1.9, floors: 2, color: "#f3d27a", door: "#2d5b46", balconies: true },
      { w: 2.2, floors: 3, color: "#e9f0f5", door: "#24507f", tiles: "#3f78b8", balconies: true },
      { w: 1.8, floors: 2, color: "#e39a7e", door: "#f0e6d0", gable: true },
    ],
  },
  {
    deg: 134,
    houses: [
      { w: 1.7, floors: 2, color: "#a9cdd6", door: "#8a5a34" },
      { w: 2.0, floors: 2, color: "#f4efe0", door: "#7d2f2a", tiles: "#c98f3c", gable: true, balconies: true },
      { w: 2.2, floors: 3, color: "#f0b7ab", door: "#33506e" },
    ],
  },
  {
    deg: 226,
    houses: [
      { w: 2.1, floors: 3, color: "#eef2e6", door: "#2d5b46", tiles: "#4f9270", balconies: true },
      { w: 1.8, floors: 2, color: "#f6dfa0", door: "#6d3a30" },
      { w: 1.9, floors: 2, color: "#c9524a", door: "#f0e6d0", gable: true, balconies: true },
    ],
  },
  {
    deg: 268,
    houses: [
      { w: 1.8, floors: 2, color: "#f1ece0", door: "#24507f", gable: true, tiles: "#8a4f86" },
      { w: 2.2, floors: 3, color: "#8fb7c9", door: "#f0e6d0", balconies: true },
      { w: 1.9, floors: 2, color: "#f0c9a0", door: "#2d5b46", balconies: true },
    ],
  },
];
const DEPTH = 2.1;

/** Yard side of a house: a door, and a few unlit windows. */
function backs(p: Parts, hs: Omit<RowHouse, "d">) {
  atParts([p.solid, p.glass], [0, 0.14, -DEPTH / 2], () => {
    door(p, -hs.w * 0.2, 0.36, 0.88, hs.door === "#f0e6d0" ? "#6d3a30" : hs.door, false);
    for (let f = 0; f < hs.floors; f++) sash(p, hs.w * 0.22, 0.6 + f * 1.14, 0.3, 0.44, f === 1);
  }, Math.PI);
}

function build() {
  const p: Parts = { solid: new MeshBuilder(), glass: new MeshBuilder(), roof: new MeshBuilder() };
  const all = [p.solid, p.glass, p.roof];
  // what is too small to be missed in the water or to throw a shadow worth drawing
  const small = new MeshBuilder();
  const leaves = new Foliage();
  const rnd = mulberry32(1759);
  const ground = quay(p.solid, TOWN_QUAY);
  terrace(p.solid);
  waterStairs(p.solid);
  mosaic(small);

  facing(all, -46, 11.4, () => station(p, rnd));
  facing(all, 46, 14.2, () => harbourOffice(p, rnd));
  for (const row of ROWS) {
    facing(all, row.deg, 11.75, () => {
      let x = -row.houses.reduce((t, h) => t + h.w, 0) / 2;
      for (const hs of row.houses) {
        atParts(all, [x + hs.w / 2, 0, 0], () => {
          rowHouse(p, { ...hs, d: DEPTH }, rnd);
          backs(p, hs);
        });
        x += hs.w;
      }
      // the end walls look down the lanes
      for (const [k, hs] of [[-1, row.houses[0]], [1, row.houses[2]]] as Array<[number, (typeof row.houses)[0]]>) {
        atParts(all, [k * Math.abs(x), 0, 0], () => {
          sash(p, 0.45, 0.8, 0.32, 0.5, k > 0);
          sash(p, -0.45, 0.8 + (hs.floors - 1) * 1.14, 0.32, 0.5, k < 0);
          sash(p, 0.45, 0.8 + (hs.floors - 1) * 1.14, 0.32, 0.5, true);
        }, (k * Math.PI) / 2);
      }
    });
  }

  // the garden at the back
  facing([p.solid, small], 180, 10.6, () => {
    bandstand(p.solid);
    for (const [x, z, r] of [[-2.6, 1.3, 0.7], [2.6, 1.3, 0.7], [-2.5, -1.7, 0.55], [2.5, -1.7, 0.55]]) bed(small, x, z, r, rnd);
    bench(small, -1.5, 2.5, Math.PI);
    bench(small, 1.5, 2.5, Math.PI);
    person(small, [0.15, 0.48, 0.2], 0.3, { top: "#22262c", legs: "#22262c", reach: true });
    person(small, [-0.5, 0.48, -0.3], 0.1, { top: "#7d2f2a", legs: "#2b2f3a", hair: "#b98a4e" });
  });
  for (const [deg, r, h, side] of [[166, 12.6, 3.3, 1], [194, 12.6, 3.0, -1]]) {
    const a = (deg * Math.PI) / 180;
    const at: V3 = [Math.sin(a) * r, 0, Math.cos(a) * r];
    palmTrunk(p.solid, at, h, side);
    palmCrown(leaves, rnd, at, h, side);
  }

  // trees fill the lanes between the blocks and shade the square
  const trees: Array<[number, number, number]> = [[-23, 12.6, 2.4], [22, 12.0, 2.2], [69, 12.2, 2.5], [113, 12.6, 2.3], [156, 11.2, 2.6], [204, 11.2, 2.5], [247, 12.6, 2.4], [290, 12.6, 2.6], [70, 7.2, 2.7], [150, 7.4, 2.4], [215, 7.3, 2.6], [292, 7.2, 2.5]];
  trees.forEach(([deg, r, h], i) => {
    const a = (deg * Math.PI) / 180;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    leafTree(p.solid, [x, 0, z], h, i * 1.7);
    small.add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 10).translate(x, 0.02, z), "#7a6a4c");
  });
  for (const deg of [113, 247]) {
    facing([small], deg, 11.6, () => washing(small, [-1.35, 2.15, 0], [1.35, 2.2, 0.1], rnd));
  }

  // life in the square
  statue(small, 3.15, 11.3, 0.25);
  for (let i = 0; i < 4; i++) bike(small, -3.3 + i * 0.32, 11.5 + i * 0.05, 1.25, ["#e0a11b", "#2f6fae", "#c9281f", "#2f7d4f"][i]);
  bench(small, -2.75, 8.6, 1.2);
  bench(small, 2.75, 8.6, -1.2);
  person(small, [-2.6, 0.03, 8.65], 1.2, { top: "#c65a4a", legs: "#39424e", sit: true });
  person(small, [0.7, 0, 10.6], 2.7, { top: "#e2b13c", legs: "#33404f" });
  person(small, [1.05, 0, 10.2], -2.2, { top: "#5b8fb5", legs: "#5a4a3a", hair: "#b98a4e" });
  person(small, [-1.1, 0, 13.3], 0.2, { top: "#f0ece0", legs: "#2b2b2f" });
  person(small, [0.4, 0.32, 5.0], 0.1, { top: "#7fa58a", legs: "#4b5560", hair: "#7a5a3a" });
  facing([small], 90, 13.6, () => person(small, [0.4, 0, 0], 0.4, { top: "#c4587f", legs: "#33404f", hair: "#c49a5a" }));
  facing([small], 136, 13.6, () => {
    person(small, [-1.2, 0, 0], 1.4, { top: "#33506e", legs: "#2b2b2f" });
    person(small, [-0.75, 0, 0.05], -1.6, { top: "#e8e3d5", legs: "#7a5a3a" });
  });
  facing([small], 228, 13.6, () => person(small, [0.9, 0, 0], -0.3, { top: "#e2b13c", legs: "#2f3a4a" }));
  facing([small], -46, 14.0, () => {
    person(small, [0.9, 0, 0], 2.8, { top: "#8d5f8a", legs: "#33404f", hair: "#c49a5a" });
    small.box([1.15, 0.13, 0.05], [0.16, 0.26, 0.3], "#7a4a2c");
  });
  // rails, bollards and mooring rings along the quay
  for (const [deg, w] of [[90, 4.6], [136, 4.6], [180, 4.4], [226, 4.6], [270, 4.6], [-46, 4.6]]) facing([small], deg, 14.0, () => railing(small, -w / 2, w / 2, 0.05, -0.02, 0.36, "#cfc7b4", 0.2));
  for (const deg of [15, -15, 22, 71, 113, 158, 202, 248, 292, -23]) {
    const a = (deg * Math.PI) / 180;
    bollard(small, Math.sin(a) * 13.85, Math.cos(a) * 13.85);
  }
  return { ...ground, solid: p.solid.build(), glass: p.glass.build(), roof: p.roof.build(), small: small.build(), leaves: leaves.build() };
}

let town: ReturnType<typeof build> | null = null;
let paving: THREE.Material | null = null;
/** The shared calçada without its depth offset, which would swallow the compass rose. */
function townPaving() {
  if (!paving) {
    paving = islandMaterials().paving.clone();
    paving.polygonOffset = false;
  }
  return paving;
}

const LAMPS: Array<[number, number]> = [[-13, 7.4], [13, 7.4], [-15, 12.9], [62, 8.6], [114, 13.4], [180, 7.6], [246, 13.4], [295, 13.3]];

export default function BeiraMar() {
  const g = (town ??= build());
  const m = islandMaterials();
  return (
    <group position={[TOWN_AT[0], TOWN_Y, TOWN_AT[2]]}>
      <mesh geometry={g.top} material={townPaving()} receiveShadow />
      <mesh geometry={g.wall} material={m.quay} receiveShadow />
      <mesh geometry={g.solid} material={m.solid} castShadow receiveShadow />
      <mesh geometry={g.roof} material={m.roof} castShadow receiveShadow />
      <mesh geometry={g.glass} material={getWindowGlassMaterial()} />
      <mesh geometry={g.small} material={m.solid} receiveShadow layers={NO_MIRROR_LAYER} />
      <mesh geometry={g.leaves} material={foliageMaterial()} castShadow layers={NO_MIRROR_LAYER} />
      <ModelPlacement url={MODELS.church} position={[0, 0.32, 0]} rotY={0.3} size={7} />
      {LAMPS.map(([deg, r]) => {
        const a = (deg * Math.PI) / 180;
        return <Lamppost key={deg} position={[Math.sin(a) * r, 0, Math.cos(a) * r]} power={1.7} />;
      })}
    </group>
  );
}
