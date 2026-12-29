import * as THREE from "three";

type V3 = [number, number, number];
type V2 = [number, number];

const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * Collects hand-modelled parts (coloured quads, boxes, any geometry) into one
 * indexed, vertex-coloured mesh: a whole building is a single draw call.
 * Parts are placed through a matrix stack, so a house can be modelled around
 * its own origin and then set down anywhere.
 */
export class MeshBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];
  private m = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];

  /** `tile`: texture repeats per unit, laid flat on every face that brings no uvs. */
  constructor(private tile = 0) {}

  /** Run `draw` with everything moved (and turned about y, then z). */
  at([x, y, z]: V3, draw: () => void, rotY = 0, rotZ = 0) {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().makeTranslation(x, y, z));
    if (rotY) this.m.multiply(new THREE.Matrix4().makeRotationY(rotY));
    if (rotZ) this.m.multiply(new THREE.Matrix4().makeRotationZ(rotZ));
    draw();
    this.m = this.stack.pop()!;
  }

  /** A flat convex polygon, corners counter-clockwise seen from outside. */
  poly(corners: V3[], color: THREE.ColorRepresentation, uvs?: V2[]) {
    const base = this.pos.length / 3;
    _a.set(...corners[1]).sub(_v.set(...corners[0]));
    _b.set(...corners[corners.length - 1]).sub(_v);
    _n.crossVectors(_a, _b).transformDirection(this.m);
    _c.set(color);
    const flat = Math.abs(_n.y) > 0.7;
    corners.forEach((p, i) => {
      _v.set(...p).applyMatrix4(this.m);
      this.pos.push(_v.x, _v.y, _v.z);
      this.nor.push(_n.x, _n.y, _n.z);
      this.col.push(_c.r, _c.g, _c.b);
      if (uvs) this.uv.push(...uvs[i]);
      else if (flat) this.uv.push(_v.x * this.tile, _v.z * this.tile);
      else this.uv.push((_v.x * _n.z - _v.z * _n.x) * this.tile, _v.y * this.tile);
      if (i > 1) this.idx.push(base, base + i - 1, base + i);
    });
  }

  /** An axis-aligned box by its centre. `skip` drops hidden faces ("b" back, "d" bottom). */
  box([x, y, z]: V3, [w, h, d]: V3, color: THREE.ColorRepresentation, skip = "d") {
    const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2];
    this.poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], color);
    this.poly([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], color);
    this.poly([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], color);
    this.poly([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], color);
    if (!skip.includes("b")) this.poly([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], color);
    if (!skip.includes("d")) this.poly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], color);
  }

  /** Any three.js geometry, in one colour; `repeat` scales its own uvs. */
  add(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, repeat?: V2) {
    const base = this.pos.length / 3;
    const { position, normal, uv } = geometry.attributes;
    _c.set(color);
    for (let i = 0; i < position.count; i++) {
      _v.fromBufferAttribute(position, i).applyMatrix4(this.m);
      _n.fromBufferAttribute(normal, i).transformDirection(this.m);
      this.pos.push(_v.x, _v.y, _v.z);
      this.nor.push(_n.x, _n.y, _n.z);
      this.col.push(_c.r, _c.g, _c.b);
      if (repeat) this.uv.push(uv.getX(i) * repeat[0], uv.getY(i) * repeat[1]);
      else this.uv.push(0, 0);
    }
    const index = geometry.index;
    const n = index ? index.count : position.count;
    for (let i = 0; i < n; i++) this.idx.push(base + (index ? index.getX(i) : i));
    geometry.dispose();
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}
