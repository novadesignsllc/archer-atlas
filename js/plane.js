// Procedural PA-28-181 Archer. Units are feet. +x is forward (nose), +y is up, +z is the right wing.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { PARTS } from './data.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), BACK = V(-1, 0, 0);
export const GROUND = -3.65;

// ─────────────────────────────────────────── parts

class Part {
  constructor(id, mats, opts = {}) {
    this.id = id;
    this.info = PARTS[id] || null;
    this.sys = this.info?.sys || opts.sys || null;
    this.group = new THREE.Group();
    this.group.name = id;
    this.lineMat = mats.line();
    this.fillMat = mats.fill();
    this.hullMat = mats.hull();
    this.fills = [];
    this.hulls = [];
    this.lineObjs = [];
    this.explode = V();
    this.skin = false;
    this.companions = [];
    Object.assign(this, opts);
  }
  mesh(geo, { parent = this.group, hull = true, edges = 0, pos, rot, scale } = {}) {
    const m = new THREE.Mesh(geo, this.fillMat);
    if (pos) m.position.copy(pos);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    m.userData.part = this.id;
    parent.add(m);
    this.fills.push(m);
    if (hull) {
      const h = new THREE.Mesh(geo, this.hullMat);
      h.raycast = () => {};
      h.renderOrder = 2;
      m.add(h);
      this.hulls.push(h);
    }
    if (edges) this.lines(new THREE.EdgesGeometry(geo, edges).attributes.position.array, m);
    return m;
  }
  lines(arr, parent = this.group) {
    if (!arr.length) return null;
    const l = new LineSegments2(new LineSegmentsGeometry().setPositions(arr), this.lineMat);
    l.raycast = () => {};
    parent.add(l);
    this.lineObjs.push(l);
    return l;
  }
  ink(parent = this.group) { return new Ink(this, parent); }
}

class Ink {
  constructor(part, parent) { this.part = part; this.parent = parent; this.a = []; }
  seg(p, q) { this.a.push(p.x, p.y, p.z, q.x, q.y, q.z); return this; }
  poly(pts, closed = false) {
    for (let i = 0; i < pts.length - 1; i++) this.seg(pts[i], pts[i + 1]);
    if (closed && pts.length > 2) this.seg(pts[pts.length - 1], pts[0]);
    return this;
  }
  circle(c, r, axis = 'x', n = 40) { return this.poly(circlePts(c, r, axis, n), true); }
  done() { this.part.lines(this.a, this.parent); this.a = []; }
}

function circlePts(c, r, axis = 'x', n = 40) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r;
    if (axis === 'x') pts.push(V(c.x, c.y + u, c.z + v));
    else if (axis === 'y') pts.push(V(c.x + u, c.y, c.z + v));
    else pts.push(V(c.x + u, c.y + v, c.z));
  }
  return pts;
}

// ─────────────────────────────────────────── geometry helpers

function loft(rings, { capStart = true, capEnd = true } = {}) {
  const n = rings[0].length, m = rings.length;
  const pos = [], idx = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let j = 0; j < m - 1; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i, b = j * n + ((i + 1) % n), c = (j + 1) * n + i, d = (j + 1) * n + ((i + 1) % n);
      idx.push(a, c, b, b, c, d);
    }
  }
  const cap = (j, flip) => {
    const ctr = V();
    rings[j].forEach((p) => ctr.add(p));
    ctr.divideScalar(n);
    const ci = pos.length / 3;
    pos.push(ctr.x, ctr.y, ctr.z);
    for (let i = 0; i < n; i++) {
      const a = j * n + i, b = j * n + ((i + 1) % n);
      flip ? idx.push(ci, b, a) : idx.push(ci, a, b);
    }
  };
  if (capStart) cap(0, false);
  if (capEnd) cap(m - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return fixWinding(g);
}

// Make closed shapes face outward so the back-face outline hull works.
function fixWinding(g) {
  g.computeVertexNormals();
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(V());
  const p = g.attributes.position, n = g.attributes.normal;
  let s = 0;
  for (let i = 0; i < p.count; i++) s += (p.getX(i) - c.x) * n.getX(i) + (p.getY(i) - c.y) * n.getY(i) + (p.getZ(i) - c.z) * n.getZ(i);
  if (s < 0) {
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    g.index.needsUpdate = true;
    g.computeVertexNormals();
  }
  return g;
}

function tube(pts, r, seg = 48, radial = 10) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), seg, r, radial, false);
}

function cyl(r, len, axis = 'x', seg = 24) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}

const rbox = (x, y, z, r = 0.06) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2.1, y / 2.1, z / 2.1));

function smoothPts(curvePts, n = 120, closed = false) {
  return new THREE.CatmullRomCurve3(curvePts, closed, 'centripetal').getPoints(n);
}

// ─────────────────────────────────────────── airfoils

function naca(s, m, p, t) {
  const yt = 5 * t * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4);
  const yc = m === 0 ? 0 : s < p ? (m / (p * p)) * (2 * p * s - s * s) : (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * s - s * s);
  return [yc, yt];
}

// A frame is { o: leading edge point, ch: chord, back: chord direction, up: thickness direction, m, p, t }.
function foilPoint(f, s, side, k = 1) {
  const [yc, yt] = naca(s, f.m, f.p, f.t);
  const h = (yc + side * yt * k) * f.ch;
  return f.o.clone().addScaledVector(f.back, s * f.ch).addScaledVector(f.up, h);
}

function foilRing(f, c0, c1, n, k = 1) {
  const S = (u) => c0 + (c1 - c0) * (1 - Math.cos(Math.PI * u)) / 2;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(foilPoint(f, S(1 - i / n), +1, k)); // upper, trailing → leading
  for (let i = 0; i <= n; i++) {
    if (i === 0 && c0 === 0) continue;
    if (i === n && c1 === 1) continue;
    pts.push(foilPoint(f, S(i / n), -1, k)); // lower, leading → trailing
  }
  return pts;
}

// Lofts an airfoil between frames over the chord range [c0, c1] and draws its panel lines.
function foilPanel(part, frames, c0, c1, { parent = part.group, n = 22, k = 1, lines = true } = {}) {
  const rings = frames.map((f) => foilRing(f, c0, c1, n, k));
  const geo = loft(rings);
  const mesh = part.mesh(geo, { parent });
  if (lines) {
    const ink = part.ink(parent);
    ink.poly(rings[0], true).poly(rings[rings.length - 1], true);
    const L = rings[0].length;
    const idx = new Set([0, n, L - 1]);
    if (c0 > 0) idx.add(n + 1);
    for (const i of idx) ink.poly(rings.map((r) => r[i]));
    ink.done();
  }
  return { mesh, rings };
}

function hinge(parent, a, b) {
  const outer = new THREE.Group();
  outer.position.copy(a);
  parent.add(outer);
  const inner = new THREE.Group();
  inner.position.copy(a).negate();
  outer.add(inner);
  const axis = b.clone().sub(a).normalize();
  return { outer, inner, axis, set(angle) { outer.quaternion.setFromAxisAngle(axis, angle); } };
}

// ─────────────────────────────────────────── fuselage shape

// x, half width, top, bottom, height of max width
const STATIONS = [
  [10.95, 0.8, 0.5, -0.7, -0.1],
  [10.2, 1.25, 0.85, -0.98, -0.05],
  [8.6, 1.7, 1.1, -1.12, 0],
  [6.4, 1.95, 1.25, -1.18, 0.05],
  [4.3, 2.0, 2.55, -1.2, 0.3],
  [1.5, 2.0, 2.62, -1.2, 0.35],
  [-1.4, 1.92, 2.48, -1.1, 0.35],
  [-4.0, 1.55, 2.0, -0.85, 0.35],
  [-7.2, 1.0, 1.45, -0.4, 0.4],
  [-10.0, 0.55, 1.1, 0.05, 0.55],
  [-11.6, 0.28, 0.95, 0.32, 0.62],
];

const fuseLUT = (() => {
  const mk = (a, b) => new THREE.CatmullRomCurve3(STATIONS.map((s) => V(s[0], s[a], s[b])), false, 'centripetal').getPoints(900);
  const A = mk(1, 2), B = mk(3, 4);
  const look = (pts, x) => {
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pts[mid].x >= x) lo = mid; else hi = mid; }
    const p = pts[lo], q = pts[hi], t = p.x === q.x ? 0 : (x - p.x) / (q.x - p.x);
    return [lerp(p.y, q.y, t), lerp(p.z, q.z, t)];
  };
  return (x) => {
    const [hw, top] = look(A, x), [bot, ym] = look(B, x);
    return { hw, top, bot, ym };
  };
})();

function fusePoint(x, th, k = 1) {
  const s = fuseLUT(x), c = Math.cos(th), sn = Math.sin(th);
  const nt = 2.4, nb = 3.4, ns = sn >= 0 ? nt : nb;
  const z = k * s.hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / ns);
  const y = sn >= 0 ? s.ym + k * (s.top - s.ym) * Math.pow(sn, 2 / nt) : s.ym - k * (s.ym - s.bot) * Math.pow(-sn, 2 / nb);
  return V(x, y, z);
}
const fuseRing = (x, k = 1, n = 64) => Array.from({ length: n }, (_, i) => fusePoint(x, (i / n) * Math.PI * 2, k));
const fuseRange = (x0, x1, steps) => Array.from({ length: steps + 1 }, (_, i) => lerp(x0, x1, i / steps));

// Polygon drawn on the fuselage skin in (x, angle) space, corners rounded by Chaikin smoothing.
function skinOutline(pts, mirror = false) {
  let p = pts.map(([x, t]) => [x, mirror ? Math.PI - t * Math.PI : t * Math.PI]);
  for (let it = 0; it < 3; it++) {
    const q = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    p = q;
  }
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    for (let s = 0; s < 3; s++) out.push(fusePoint(lerp(a[0], b[0], s / 3), lerp(a[1], b[1], s / 3), 1.004));
  }
  return out;
}

// ─────────────────────────────────────────── wing shape

const W = { root: 1.4, kink: 8.4, tip: 17.75, y0: -0.95, dih: 7 * DEG, le0: 4.8, le1: 4.15, c0: 5.25, c1: 3.55 };
function wingFrame(z) {
  const az = Math.abs(z), t = az <= W.kink ? 0 : (az - W.kink) / (W.tip - W.kink);
  return { o: V(lerp(W.le0, W.le1, t), W.y0 + (az - W.root) * Math.tan(W.dih), z), ch: lerp(W.c0, W.c1, t), back: BACK, up: Y, m: 0.02, p: 0.4, t: 0.15 };
}
function wingFrames(z0, z1) {
  const a = Math.min(Math.abs(z0), Math.abs(z1)), b = Math.max(Math.abs(z0), Math.abs(z1)), sg = Math.sign(z0 || z1);
  const zs = [a];
  if (W.kink > a && W.kink < b) zs.push(W.kink);
  zs.push(b);
  return zs.map((z) => wingFrame(sg * z));
}
const wingPt = (z, s, side = 0, k = 1) => (side === 0 ? (() => { const f = wingFrame(z); const [yc] = naca(s, f.m, f.p, f.t); return f.o.clone().addScaledVector(BACK, s * f.ch).addScaledVector(Y, yc * f.ch); })() : foilPoint(wingFrame(z), s, side, k));

// ─────────────────────────────────────────── build

export function buildAircraft(mats) {
  const root = new THREE.Group();
  const parts = {};
  const flows = [];
  const rig = {};
  const P = (id, opts) => { const p = new Part(id, mats, opts); parts[id] = p; root.add(p.group); return p; };

  const flow = (sys, pts, opts = {}) => {
    const smooth = opts.sharp ? pts : smoothPts(pts, Math.max(24, pts.length * 14));
    const geo = new LineGeometry().setPositions(smooth.flatMap((p) => [p.x, p.y, p.z]));
    const mat = mats.flow(opts);
    const line = new Line2(geo, mat);
    line.computeLineDistances();
    line.raycast = () => {};
    root.add(line);
    const f = { sys, line, mat, active: () => true, speed: () => 1, offset: null, ...opts };
    flows.push(f);
    return f;
  };

  // ── Fuselage
  {
    const p = P('fuselage', { skin: true, anchor: V(-3, 2.2, 0) });
    const xs = fuseRange(-11.6, 6.4, 90);
    p.mesh(loft(xs.map((x) => fuseRing(x)), { capStart: true, capEnd: false }));
    const ink = p.ink();
    for (const x of [6.4, -4.3, -7.9]) ink.poly(fuseRing(x, 1.002), true);
    ink.poly(fuseRing(-11.6, 1.0), true);
    for (const m of [false, true]) {
      ink.poly(skinOutline([[6.25, 0.22], [6.25, 0.5], [4.5, 0.42], [4.5, 0.27]], m), true); // windshield half
      ink.poly(skinOutline([[4.05, 0.08], [4.4, 0.27], [1.6, 0.3], [1.6, 0.08]], m), true);
      ink.poly(skinOutline([[1.2, 0.08], [1.2, 0.3], [-1.0, 0.27], [-1.7, 0.08]], m), true);
      ink.poly(skinOutline([[-2.1, 0.1], [-2.1, 0.25], [-3.1, 0.2], [-3.5, 0.1]], m), true);
    }
    ink.poly(skinOutline([[4.6, -0.22], [4.6, 0.34], [1.3, 0.34], [1.3, -0.22]]), true); // cabin door
    ink.poly(skinOutline([[-1.55, -0.18], [-1.55, 0.07], [-3.15, 0.07], [-3.15, -0.18]]), true); // baggage door
    ink.poly(fuseRange(-11.6, 4.5, 60).map((x) => fusePoint(x, Math.PI / 2, 1.003)));
    ink.done();
  }

  // ── Cowling
  {
    const p = P('cowling', { skin: true, explode: V(1.6, 3.4, 0), anchor: V(9, 1.1, 0) });
    const xs = fuseRange(6.4, 10.95, 40);
    p.mesh(loft(xs.map((x) => fuseRing(x)), { capStart: false, capEnd: true }));
    const ink = p.ink();
    ink.poly(fuseRing(6.4, 1.003), true).poly(fuseRing(10.95, 1.003), true);
    for (const th of [0, Math.PI]) ink.poly(xs.map((x) => fusePoint(x, th, 1.004)));
    for (const s of [-1, 1]) ink.poly(circlePts(V(10.965, 0.12, s * 0.6), 0.16, 'x', 32).map((q) => V(q.x, 0.12 + (q.y - 0.12) * 0.75, q.z)), true);
    ink.poly(fuseRange(6.6, 10.6, 20).map((x) => fusePoint(x, -Math.PI / 2, 1.004)));
    ink.done();
  }

  // ── Firewall
  {
    const p = P('firewall', { explode: V(1.0, 0, 0), anchor: V(6.4, -0.4, -1.3) });
    const ring = fuseRing(6.4, 0.985, 48);
    const ctr = V(6.4, 0.05, 0);
    const pos = [ctr.x, ctr.y, ctr.z, ...ring.flatMap((q) => [q.x, q.y, q.z])];
    const idx = [];
    for (let i = 0; i < ring.length; i++) idx.push(0, 1 + i, 1 + ((i + 1) % ring.length));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    p.mesh(g, { hull: false });
    p.ink().poly(ring, true).done();
  }

  // ── Wings, flaps, ailerons, tanks
  const surf = {};
  for (const sg of [-1, 1]) {
    const L = sg < 0 ? 'l' : 'r';
    const wing = P('wing-' + L, { skin: true, explode: V(0, 0, sg * 4.2), anchor: wingPt(sg * 12.5, 0.35, 1) });
    for (const [a, b, c0, c1] of [[1.4, 2.25, 0, 1], [2.25, 8.9, 0, 0.76], [8.9, 9.35, 0, 1], [9.35, 15.6, 0, 0.76], [15.6, 17.75, 0, 1]]) {
      foilPanel(wing, wingFrames(sg * a, sg * b), c0, c1);
    }
    // walkway on the right wing root
    if (sg > 0) {
      const ink = wing.ink();
      ink.poly([2.3, 3.6].map((z) => wingPt(z, 0.12, 1, 1.02)).concat([3.6, 2.3].map((z) => wingPt(z, 0.7, 1, 1.03))), true);
      ink.done();
    }

    for (const [kind, a, b, ex] of [['flap', 2.25, 8.9, V(-1.0, -0.35, sg * 4.4)], ['aileron', 9.35, 15.6, V(-0.9, 0, sg * 4.9)]]) {
      const id = `${kind}-${L}`;
      const part = P(id, { skin: true, explode: ex, anchor: wingPt(sg * lerp(a, b, 0.5), 0.88, 1) });
      const zA = Math.min(sg * a, sg * b), zB = Math.max(sg * a, sg * b);
      const side = kind === 'flap' ? -1 : 0;
      const ha = wingPt(zA, 0.76, side), hb = wingPt(zB, 0.76, side);
      const h = hinge(part.group, ha, hb);
      foilPanel(part, wingFrames(sg * a, sg * b), 0.76, 1, { parent: h.inner, n: 10 });
      surf[id] = h;
    }

    const tank = P('tank-' + L, { explode: V(0.6, 1.6, sg * 3.3), anchor: wingPt(sg * 5.2, 0.12, 1) });
    foilPanel(tank, wingFrames(sg * 2.4, sg * 7.9), 0.012, 0.28, { n: 14, k: 0.9 });
    const cap = wingPt(sg * 7.0, 0.11, 1, 0.9);
    tank.mesh(cyl(0.11, 0.08, 'y'), { pos: cap.clone().add(V(0, 0.04, 0)) });
  }
  rig.ailL = surf['aileron-l']; rig.ailR = surf['aileron-r'];
  rig.flapL = surf['flap-l']; rig.flapR = surf['flap-r'];

  // ── Stabilator + anti-servo tab
  {
    const stab = P('stabilator', { skin: true, explode: V(-3.4, 0, 0), anchor: V(-10.6, 0.6, 4.5) });
    const sf = (z) => ({ o: V(-9.6, 0.45, z), ch: 2.5, back: BACK, up: Y, m: 0, p: 0.4, t: 0.12 });
    const pivot = V(-9.6 - 0.25 * 2.5, 0.45, 0);
    const h = hinge(stab.group, pivot.clone().setZ(-1), pivot.clone().setZ(1));
    for (const [a, b, c0, c1] of [[-6.25, -3.3, 0, 1], [-3.3, 3.3, 0, 0.8], [3.3, 6.25, 0, 1]]) foilPanel(stab, [sf(a), sf(b)], c0, c1, { parent: h.inner });
    const pv = stab.ink(h.inner);
    pv.circle(pivot.clone().setZ(-0.32), 0.06, 'z', 16).circle(pivot.clone().setZ(0.32), 0.06, 'z', 16).done();
    rig.stab = h;

    const tab = new Part('tab', mats, { skin: true, explode: V(-0.7, 0, 0), anchor: V(-11.9, 0.5, -2) });
    parts.tab = tab;
    h.inner.add(tab.group);
    const th = hinge(tab.group, V(-11.6, 0.45, -1), V(-11.6, 0.45, 1));
    foilPanel(tab, [sf(-3.3), sf(3.3)], 0.8, 1, { parent: th.inner, n: 8 });
    rig.tab = th;
  }

  // ── Fin + rudder
  {
    const ff = (y) => { const t = (y - 0.9) / 2.7; return { o: V(lerp(-7.6, -10.4, t), y, 0), ch: lerp(4.0, 1.75, t), back: BACK, up: Z, m: 0, p: 0.4, t: 0.12 }; };
    const fin = P('fin', { skin: true, explode: V(-2.2, 1.8, 0), anchor: V(-9.4, 2.6, 0) });
    foilPanel(fin, [ff(0.9), ff(1.15)], 0, 1);
    foilPanel(fin, [ff(1.15), ff(2.4), ff(3.6)], 0, 0.55);
    const rud = P('rudder', { skin: true, explode: V(-3.1, 1.8, 0), anchor: V(-11.3, 2.2, 0) });
    const a = foilPoint(ff(1.15), 0.55, 0), b = foilPoint(ff(3.6), 0.55, 0);
    a.z = 0; b.z = 0;
    const h = hinge(rud.group, a, b);
    foilPanel(rud, [ff(1.15), ff(2.4), ff(3.6)], 0.55, 1, { parent: h.inner, n: 10 });
    rig.rudder = h;
  }

  // ── Propeller + spinner
  {
    const prop = P('prop', { explode: V(6.8, 0.6, 0), anchor: V(11.2, 2.4, 0) });
    const spin = new THREE.Group();
    spin.position.set(10.95, -0.1, 0);
    prop.group.add(spin);
    rig.prop = spin;
    const prof = [];
    for (let i = 0; i <= 24; i++) { const h = i / 24; prof.push(new THREE.Vector2(Math.max(0.001, 0.5 * Math.pow(1 - h * h, 0.55)), h * 1.05)); }
    const sg = new THREE.LatheGeometry(prof, 40);
    sg.rotateZ(-Math.PI / 2);
    prop.mesh(sg, { parent: spin });
    const ink = prop.ink(spin);
    ink.circle(V(0.002, 0, 0), 0.5, 'x', 48).circle(V(0.5, 0, 0), 0.43, 'x', 40);
    ink.done();

    const R = 3.17, r0 = 0.42, N = 22, K = 18;
    const rings = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, r = lerp(r0, R, u);
      let ch = (0.34 + 0.1 * Math.sin(Math.PI * u)) * Math.sqrt(Math.max(0.03, 1 - Math.pow(u, 7)));
      let th = ch * (0.17 - 0.1 * u);
      if (i === 0) { ch = 0.17; th = 0.14; }
      const b = Math.atan(5 / (2 * Math.PI * r));
      const ring = [];
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2, c = (Math.cos(a) * ch) / 2, t = (Math.sin(a) * th) / 2;
        ring.push(V(0.12 + c * Math.sin(b) + t * Math.cos(b), r, c * Math.cos(b) - t * Math.sin(b)));
      }
      rings.push(ring);
    }
    for (const rot of [0, Math.PI]) {
      const g = loft(rings);
      g.rotateX(rot);
      prop.mesh(g, { parent: spin });
      const bi = prop.ink(spin);
      const e1 = rings.map((r) => r[0].clone().applyAxisAngle(X, rot));
      const e2 = rings.map((r) => r[K / 2].clone().applyAxisAngle(X, rot));
      bi.poly(e1).poly(e2).seg(e1[N], e2[N]).done();
    }
  }

  // ── Engine
  const ENG_EX = V(3.4, 0.6, 0);
  const CY = -0.1;
  const cylinders = [
    { n: 1, x: 9.45, side: 1, ph: 0, fire: 0 },
    { n: 2, x: 9.1, side: -1, ph: 0, fire: 2 * Math.PI },
    { n: 3, x: 8.1, side: 1, ph: Math.PI, fire: Math.PI },
    { n: 4, x: 7.75, side: -1, ph: Math.PI, fire: 3 * Math.PI },
  ];
  {
    const e = P('engine', { explode: ENG_EX, anchor: V(8.7, 0.7, 0), companions: ['internals'] });
    e.mesh(rbox(2.3, 0.85, 0.8, 0.16), { pos: V(8.75, CY, 0) });
    e.mesh(rbox(1.4, 0.32, 0.7, 0.1), { pos: V(8.5, CY - 0.58, 0) });
    e.mesh(rbox(0.3, 0.8, 0.9, 0.08), { pos: V(7.45, CY - 0.05, 0) });
    e.mesh(cyl(0.2, 1.1, 'x'), { pos: V(10.35, CY, 0) });
    const ink = e.ink();
    for (const c of cylinders) {
      const zc = c.side * 0.775;
      e.mesh(cyl(0.27, 0.75, 'z', 28), { pos: V(c.x, CY, zc) });
      e.mesh(rbox(0.62, 0.58, 0.3, 0.08), { pos: V(c.x, CY, c.side * 1.3) });
      for (let z = 0.46; z <= 1.12; z += 0.06) ink.circle(V(c.x, CY, c.side * z), 0.35, 'z', 32);
      for (const z of [1.2, 1.27, 1.34, 1.41]) {
        const hw = 0.36, hh = 0.33;
        ink.poly([V(c.x - hw, CY - hh, c.side * z), V(c.x + hw, CY - hh, c.side * z), V(c.x + hw, CY + hh, c.side * z), V(c.x - hw, CY + hh, c.side * z)], true);
      }
      ink.seg(V(c.x - 0.12, CY - 0.38, c.side * 0.42), V(c.x - 0.12, CY - 0.32, c.side * 1.15));
      ink.seg(V(c.x + 0.12, CY - 0.38, c.side * 0.42), V(c.x + 0.12, CY - 0.32, c.side * 1.15));
    }
    ink.done();
    rig.cylinders = cylinders;
  }

  // Pistons, rods and crankshaft, revealed when the engine is cut away.
  {
    const it = P('internals', { sys: 'powerplant', explode: ENG_EX, hidden: true });
    const crank = new THREE.Group();
    crank.position.set(0, CY, 0);
    it.group.add(crank);
    it.mesh(cyl(0.07, 3.3, 'x'), { parent: crank, pos: V(9.05, 0, 0) });
    const rc = 0.18;
    rig.pistons = [];
    for (const c of cylinders) {
      const z0 = c.side * rc * Math.cos(c.ph);
      it.mesh(cyl(0.06, 0.16, 'x'), { parent: crank, pos: V(c.x, 0, z0) });
      it.mesh(rbox(0.12, 0.3, 0.42, 0.04), { parent: crank, pos: V(c.x, 0, z0 / 2) });
      const piston = it.mesh(cyl(0.245, 0.24, 'z', 24), { pos: V(c.x, CY, 0) });
      const rod = it.mesh(new THREE.BoxGeometry(0.07, 0.07, 1), { pos: V(c.x, CY, 0) });
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mats.glow());
      glow.position.set(c.x, CY, c.side * 1.0);
      it.group.add(glow);
      rig.pistons.push({ ...c, piston, rod, glow, rc });
    }
    rig.crank = crank;
  }

  // Accessories
  {
    const m = P('magnetos', { explode: ENG_EX, anchor: V(7.1, 0.45, 0.3) });
    const ink = m.ink();
    for (const s of [-1, 1]) {
      m.mesh(cyl(0.12, 0.35, 'x'), { pos: V(7.15, 0.25, s * 0.28) });
      for (const c of cylinders) ink.poly(smoothPts([V(7.0, 0.3, s * 0.28), V(7.2, 0.5, s * 0.4), V(c.x, 0.32, c.side * 0.9), V(c.x + 0.15 * s, 0.24, c.side * 1.28)], 24));
    }
    ink.done();
  }
  {
    const c = P('carburetor', { explode: ENG_EX, anchor: V(8.4, -1.15, 0) });
    c.mesh(rbox(0.38, 0.32, 0.34, 0.05), { pos: V(8.4, -1.0, 0) });
    const ink = c.ink();
    for (const cy of cylinders) ink.poly(smoothPts([V(8.4, -0.84, 0), V(8.4, -0.62, cy.side * 0.2), V(cy.x, -0.5, cy.side * 0.45), V(cy.x, -0.36, cy.side * 0.62)], 20));
    ink.done();
  }
  {
    const p = P('induction', { explode: ENG_EX, anchor: V(10.4, -0.4, 0.4) });
    p.mesh(rbox(0.3, 0.26, 0.4, 0.05), { pos: V(10.5, -0.5, 0.38) });
    p.mesh(tube([V(10.35, -0.52, 0.38), V(9.4, -0.75, 0.45), V(8.75, -1.1, 0.2), V(8.42, -1.2, 0.0)], 0.07));
  }
  {
    const p = P('exhaust', { explode: ENG_EX, anchor: V(9.9, -0.95, -0.5) });
    p.mesh(cyl(0.15, 1.0, 'z'), { pos: V(9.88, -0.92, 0) });
    for (const c of cylinders) p.mesh(tube([V(c.x, CY - 0.28, c.side * 1.25), V(c.x, -0.75, c.side * 1.05), V(lerp(c.x, 9.88, 0.6), -0.9, c.side * 0.75), V(9.88, -0.92, c.side * 0.5)], 0.055, 32, 8));
    p.mesh(tube([V(9.88, -0.98, -0.3), V(9.6, -1.12, -0.35), V(9.2, -1.3, -0.4)], 0.06, 16, 8));
    const ink = p.ink();
    for (const z of [-0.42, 0.42]) ink.circle(V(9.88, -0.92, z), 0.2, 'z', 28);
    ink.done();
  }
  {
    const p = P('engine-mount', { explode: ENG_EX, anchor: V(6.9, 0.7, 0.6) });
    const ink = p.ink();
    const fw = [V(6.4, 0.7, 0.75), V(6.4, 0.7, -0.75), V(6.4, -0.85, 0.75), V(6.4, -0.85, -0.75)];
    const en = [V(7.3, 0.25, 0.42), V(7.3, 0.25, -0.42), V(7.3, -0.5, 0.42), V(7.3, -0.5, -0.42)];
    en.forEach((q, i) => { ink.seg(q, fw[i]).seg(q, fw[i ^ 2]); ink.circle(q, 0.07, 'x', 14); });
    ink.done();
  }
  {
    const p = P('alternator', { explode: ENG_EX, anchor: V(10.3, -0.75, 0.6) });
    p.mesh(cyl(0.2, 0.45, 'x'), { pos: V(10.3, -0.5, 0.55) });
    const ink = p.ink();
    ink.circle(V(10.6, -0.5, 0.55), 0.12, 'x', 24).circle(V(10.6, CY, 0), 0.22, 'x', 32);
    ink.seg(V(10.6, -0.62, 0.55), V(10.6, -0.3, -0.02)).seg(V(10.6, -0.44, 0.65), V(10.6, -0.08, 0.22));
    ink.done();
  }
  {
    const p = P('starter', { explode: ENG_EX, anchor: V(10.3, -0.75, -0.6) });
    p.mesh(cyl(0.17, 0.55, 'x'), { pos: V(10.25, -0.5, -0.55) });
    p.ink().circle(V(10.75, CY, 0), 0.58, 'x', 64).circle(V(10.75, CY, 0), 0.52, 'x', 64).done();
  }
  {
    const p = P('vacuum-pump', { explode: ENG_EX, anchor: V(7.05, -0.2, 0.5) });
    p.mesh(cyl(0.12, 0.3, 'x'), { pos: V(7.12, -0.3, 0.3) });
  }
  {
    const p = P('fuel-pump', { explode: ENG_EX, anchor: V(7.05, -0.6, -0.5) });
    p.mesh(cyl(0.11, 0.25, 'x'), { pos: V(7.12, -0.5, -0.3) });
  }

  // ── Fuel system components
  {
    const p = P('fuel-selector', { anchor: V(5.35, -0.55, -1.75), explode: V(0, 0, -1.2) });
    p.mesh(cyl(0.13, 0.1, 'z'), { pos: V(5.35, -0.7, -1.72) });
    rig.selector = new THREE.Group();
    rig.selector.position.set(5.35, -0.7, -1.66);
    p.group.add(rig.selector);
    p.mesh(rbox(0.06, 0.24, 0.06, 0.02), { parent: rig.selector, pos: V(0, 0.08, 0) });
  }
  {
    const p = P('boost-pump', { anchor: V(6.05, -0.85, -0.95), explode: V(0.4, -0.6, -0.8) });
    p.mesh(cyl(0.1, 0.3, 'x'), { pos: V(6.05, -0.95, -0.95) });
  }
  {
    const p = P('gascolator', { anchor: V(6.65, -1.05, -0.55), explode: V(0.9, -0.6, -0.6) });
    p.mesh(cyl(0.09, 0.1, 'y'), { pos: V(6.65, -0.88, -0.55) });
    p.mesh(new THREE.SphereGeometry(0.1, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), { pos: V(6.65, -0.93, -0.55) });
  }

  // ── Electrical
  {
    const p = P('battery', { anchor: V(-4.6, -0.05, 0.55), explode: V(-0.8, 2.4, 0.6) });
    p.mesh(rbox(0.65, 0.5, 0.5, 0.05), { pos: V(-4.6, -0.35, 0.55) });
    p.mesh(rbox(0.22, 0.18, 0.18, 0.03), { pos: V(-4.05, -0.5, 0.6) });
    p.ink().circle(V(-4.45, -0.08, 0.45), 0.05, 'y', 12).circle(V(-4.75, -0.08, 0.45), 0.05, 'y', 12).done();
  }
  {
    const p = P('circuit-breakers', { anchor: V(5.6, 0.25, 1.4), explode: V(0.6, 3.0, 0) });
    p.mesh(rbox(0.06, 0.3, 0.5, 0.02), { pos: V(5.62, 0.42, 1.4) });
    const ink = p.ink();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ink.circle(V(5.585, 0.36 + j * 0.12, 1.24 + i * 0.1), 0.025, 'x', 10);
    ink.done();
  }
  {
    const p = P('lights', { anchor: wingPt(17.5, 0.1, 1), explode: V(0, 0, 0) });
    rig.lights = [];
    const add = (pos, color, kind) => {
      p.mesh(new THREE.SphereGeometry(0.09, 16, 10), { pos });
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10), mats.glow(color));
      g.position.copy(pos);
      p.group.add(g);
      rig.lights.push({ mesh: g, kind });
    };
    add(V(4.0, 1.06, -17.82), '#e5484d', 'nav');
    add(V(4.0, 1.06, 17.82), '#30a46c', 'nav');
    add(V(-10.95, 3.7, 0), '#e5484d', 'beacon');
    add(V(10.97, 0.12, -0.6), '#ffffff', 'landing');
  }

  // ── Flight controls (cockpit)
  {
    const p = P('yokes', { anchor: V(4.9, 1.05, -0.95), explode: V(0.3, 2.6, 0) });
    rig.yokes = [];
    for (const z of [-0.95, 0.95]) {
      const g = new THREE.Group();
      g.position.set(4.95, 0.78, z);
      p.group.add(g);
      p.mesh(cyl(0.035, 0.8, 'x'), { parent: g, pos: V(0.4, 0, 0) });
      p.mesh(cyl(0.07, 0.08, 'x'), { parent: g, pos: V(0, 0, 0) });
      p.mesh(tube([V(0, -0.08, -0.34), V(0, 0.1, -0.31), V(0, 0.17, -0.1), V(0, 0.17, 0.1), V(0, 0.1, 0.31), V(0, -0.08, 0.34)], 0.035, 40, 8), { parent: g });
      p.mesh(tube([V(0, 0, 0), V(0, 0.16, 0)], 0.025, 2, 6), { parent: g });
      rig.yokes.push(g);
    }
  }
  {
    const p = P('pedals', { anchor: V(6.0, -0.55, 0.95), explode: V(0.8, 1.8, 0) });
    rig.pedals = [];
    for (const [z, right] of [[-1.25, false], [-0.65, true], [0.65, false], [1.25, true]]) {
      const g = new THREE.Group();
      g.position.set(6.0, -0.82, z);
      p.group.add(g);
      p.mesh(rbox(0.06, 0.34, 0.2, 0.02), { parent: g, rot: [0, 0, -0.35] });
      p.mesh(cyl(0.025, 0.5, 'x'), { parent: g, pos: V(0.25, -0.1, 0) });
      rig.pedals.push({ g, right, x: 6.0 });
    }
  }
  {
    const p = P('flap-lever', { anchor: V(3.0, -0.6, 0), explode: V(0, 2.2, 0) });
    const g = new THREE.Group();
    g.position.set(3.55, -0.95, 0);
    p.group.add(g);
    p.mesh(tube([V(0, 0, 0), V(-0.4, 0.06, 0), V(-0.8, 0.12, 0)], 0.035, 12, 8), { parent: g });
    p.mesh(cyl(0.05, 0.3, 'x'), { parent: g, pos: V(-0.85, 0.12, 0) });
    p.mesh(cyl(0.06, 0.12, 'z'), { parent: g });
    rig.flapLever = g;
  }

  // ── Landing gear
  rig.legs = [];
  for (const sg of [-1, 1]) {
    const L = sg < 0 ? 'l' : 'r';
    const p = P('main-gear-' + L, { explode: V(0, -1.6, sg * 4.6), anchor: V(2.8, -2.05, sg * 5.0) });
    const top = V(2.85, wingPt(sg * 5, 0.37, -1).y, sg * 5.0), axle = V(2.75, GROUND + 0.73, sg * 5.0);
    p.mesh(cyl(0.11, 1.15, 'y'), { pos: V(top.x, top.y - 0.55, top.z) });
    const leg = new THREE.Group();
    p.group.add(leg);
    p.mesh(cyl(0.075, 1.1, 'y'), { parent: leg, pos: V(2.8, top.y - 1.4, top.z) });
    wheel(p, leg, axle, 0.5, 0.23, sg);
    p.mesh(pantGeo(), { parent: leg, pos: V(axle.x + 0.05, axle.y + 0.12, axle.z), scale: [1.2, 0.7, 0.36] });
    const ink = p.ink(leg);
    ink.poly([V(2.95, top.y - 1.0, top.z), V(3.15, top.y - 1.35, top.z), V(2.95, top.y - 1.7, top.z)]);
    ink.done();
    rig.legs.push({ leg, travel: 0.32 });
  }
  {
    const p = P('nose-gear', { explode: V(2.4, -1.6, 0), anchor: V(9.3, -2.0, 0) });
    const axle = V(9.35, GROUND + 0.6, 0);
    p.mesh(cyl(0.1, 1.0, 'y'), { pos: V(9.25, -1.35, 0) });
    const steer = new THREE.Group();
    steer.position.set(9.25, 0, 0);
    p.group.add(steer);
    const leg = new THREE.Group();
    steer.add(leg);
    const inner = new THREE.Group();
    inner.position.set(-9.25, 0, 0);
    leg.add(inner);
    p.mesh(cyl(0.07, 1.0, 'y'), { parent: inner, pos: V(9.25, -2.1, 0) });
    p.mesh(cyl(0.05, 0.6, 'x'), { parent: inner, pos: V(9.0, -1.65, 0.16) });
    wheel(p, inner, axle, 0.42, 0.18, 1);
    p.mesh(pantGeo(), { parent: inner, pos: V(axle.x + 0.05, axle.y + 0.1, 0), scale: [1.0, 0.6, 0.3] });
    rig.nose = steer;
    rig.legs.push({ leg, travel: 0.22 });
  }

  // ── Instruments
  {
    const p = P('pitot', { explode: V(0, -1.2, -4.2), anchor: V(3.6, -0.55, -10.4) });
    const root = wingPt(-10.4, 0.3, -1);
    p.mesh(tube([root, V(root.x, -0.35, -10.4), V(root.x + 0.15, -0.5, -10.4), V(3.85, -0.52, -10.4)], 0.035, 24, 8));
    p.mesh(cyl(0.035, 0.12, 'x'), { pos: V(3.88, -0.52, -10.4) });
  }
  {
    const p = P('panel', { anchor: V(5.6, 1.5, -0.8), explode: V(0.6, 3.0, 0) });
    p.mesh(rbox(0.2, 1.1, 3.5, 0.05), { pos: V(5.75, 0.82, 0) });
    p.mesh(rbox(0.5, 0.08, 3.5, 0.03), { pos: V(5.62, 1.4, 0) });
    const ink = p.ink();
    const fx = 5.645;
    for (const [y, row] of [[1.08, 0], [0.62, 1]]) for (const z of [-1.45, -0.95, -0.45]) {
      ink.circle(V(fx, y, z), 0.19, 'x', 36).circle(V(fx, y, z), 0.16, 'x', 36);
      if (row === 0 && z === -0.95) rig.aiCenter = V(fx - 0.002, y, z);
    }
    for (let i = 0; i < 4; i++) ink.poly([V(fx, 1.18 - i * 0.18, 0.05), V(fx, 1.18 - i * 0.18, 0.62), V(fx, 1.05 - i * 0.18, 0.62), V(fx, 1.05 - i * 0.18, 0.05)], true);
    for (const z of [0.9, 1.2, 1.5]) ink.circle(V(fx, 1.05, z), 0.1, 'x', 24);
    ink.done();
    // attitude indicator horizon bar
    const hz = new THREE.Group();
    hz.position.copy(rig.aiCenter);
    p.group.add(hz);
    p.ink(hz).seg(V(0, 0, -0.14), V(0, 0, 0.14)).seg(V(0, 0.05, -0.05), V(0, 0.05, 0.05)).done();
    rig.horizon = hz;
  }

  // ── Cabin
  {
    const p = P('seats', { anchor: V(2.4, 0.9, 0.95), explode: V(0, 2.4, 0) });
    for (const [x, zs] of [[3.05, [-0.95, 0.95]], [0.45, [-0.85, 0.85]]]) for (const z of zs) {
      p.mesh(rbox(1.2, 0.26, 1.05, 0.1), { pos: V(x, -0.86, z) });
      p.mesh(rbox(0.22, 1.4, 1.05, 0.1), { pos: V(x - 0.7, -0.08, z), rot: [0, 0, 0.18] });
    }
    const ink = p.ink();
    ink.poly([V(5.6, -1.02, -1.5), V(-3.8, -0.85, -1.2), V(-3.8, -0.85, 1.2), V(5.6, -1.02, 1.5)], true);
    ink.done();
  }

  // ── Internal structure (x-ray)
  {
    const p = P('structure', { xrayOnly: true, anchor: wingPt(-13.5, 0.3, 1) });
    const ink = p.ink();
    for (const sg of [-1, 1]) {
      for (let z = 1.6; z <= 17.6; z += 1.2) ink.poly(foilRing(wingFrame(sg * z), 0.01, 0.97, 16, 0.92), true);
      for (const s of [0.25, 0.74]) for (const side of [-1, 1]) ink.poly([1.6, W.kink, 17.6].map((z) => foilPoint(wingFrame(sg * z), s, side, 0.92)));
    }
    for (let x = 6.0; x > -11.4; x -= 1.45) ink.poly(fuseRing(x, 0.97, 48), true);
    for (let i = 0; i < 12; i++) ink.poly(fuseRange(-11.4, 6.3, 40).map((x) => fusePoint(x, (i / 12) * Math.PI * 2 + 0.13, 0.97)));
    for (let z = -6.0; z <= 6.0; z += 1.0) ink.poly(foilRing({ o: V(-9.6, 0.45, z), ch: 2.5, back: BACK, up: Y, m: 0, p: 0.4, t: 0.12 }, 0.02, 0.96, 10, 0.9), true);
    ink.done();
  }

  // ── Wiring (line part)
  {
    const p = P('wiring', { anchor: V(0, -1.0, 1.35) });
    p.ink().poly(smoothPts([V(-4.4, -0.3, 0.55), V(-3.6, -0.75, 1.0), V(1, -1.0, 1.4), V(5.6, -0.95, 1.25), V(6.4, -0.8, 0.8), V(8.5, -1.05, -0.4), V(10.0, -0.6, -0.55)], 80)).done();
  }

  // ── Control cables (line part)
  {
    const p = P('cables', { anchor: V(-3, -0.75, 0) });
    p.ink().poly(smoothPts([V(5.4, -0.95, 0), V(-4, -0.78, 0), V(-9.6, 0.25, 0)], 40)).done();
  }

  // ─────────────────── flows (animated dashes)
  const sel = V(5.35, -0.7, -1.72);
  const fuelL = flow('fuel', [wingPt(-2.6, 0.08, -1, 0.9), V(4.6, -1.05, -1.75), V(5.1, -0.85, -1.78), sel]);
  const fuelR = flow('fuel', [wingPt(2.6, 0.08, -1, 0.9), V(4.7, -1.12, 1.6), V(5.0, -1.15, 0), V(5.15, -1.0, -1.4), sel]);
  const fuelM = flow('fuel', [sel, V(5.8, -0.95, -1.3), V(6.05, -0.95, -0.95), V(6.4, -1.0, -0.7), V(6.65, -0.95, -0.55), V(6.95, -0.72, -0.42), V(7.12, -0.5, -0.3), V(7.6, -0.78, -0.2), V(8.2, -1.0, -0.1), V(8.4, -1.0, 0)]);
  rig.flows = { fuelL, fuelR, fuelM };

  const bus = V(5.6, 0.35, 1.4);
  rig.flows.bat = flow('electrical', [V(-4.6, -0.1, 0.55), V(-4.0, -0.7, 0.95), V(0, -0.98, 1.35), V(4.5, -0.95, 1.45), bus]);
  rig.flows.alt = flow('electrical', [V(10.3, -0.5, 0.55), V(9.0, -1.0, 0.8), V(6.4, -0.75, 0.95), V(5.9, -0.2, 1.35), bus]);
  rig.flows.navL = flow('electrical', [bus, V(4.6, -0.75, -0.6), V(4.3, -0.85, -2.0), wingPt(-8.4, 0.16), wingPt(-17.5, 0.2)]);
  rig.flows.navR = flow('electrical', [bus, V(4.3, -0.85, 2.0), wingPt(8.4, 0.16), wingPt(17.5, 0.2)]);
  rig.flows.beacon = flow('electrical', [bus, V(4.0, -1.0, 1.0), V(-4, -0.72, 0.75), V(-8, 0.1, 0.35), V(-10.0, 1.2, 0), V(-10.85, 3.6, 0)]);

  // Cable runs move with the controls (offset driven from input).
  const cab = (pts, key, dir) => { const f = flow('controls', pts, { cable: true }); f.key = key; f.dir = dir; return f; };
  rig.cables = [
    cab([V(5.3, 0.6, -0.95), V(5.45, -0.95, -0.25), V(-4, -0.78, -0.12), V(-9.5, 0.3, -0.05), V(-10.15, 0.5, -0.05)], 'pitch', 1),
    cab([V(5.3, 0.6, 0.95), V(5.45, -0.95, 0.25), V(-4, -0.78, 0.12), V(-9.5, 0.3, 0.05), V(-10.15, 0.5, 0.05)], 'pitch', -1),
    cab([V(6.0, -0.85, -0.95), V(5.0, -1.05, -1.25), V(-4, -0.8, -0.9), V(-9.2, 0.55, -0.22), V(-9.9, 1.1, -0.15)], 'yaw', 1),
    cab([V(6.0, -0.85, 0.95), V(5.0, -1.05, 1.25), V(-4, -0.8, 0.9), V(-9.2, 0.55, 0.22), V(-9.9, 1.1, 0.15)], 'yaw', -1),
  ];
  for (const sg of [-1, 1]) {
    rig.cables.push(cab([V(5.3, 0.6, sg * 0.95), V(5.3, -0.95, sg * 0.85), V(3.4, -1.0, sg * 1.3), wingPt(sg * 2.2, 0.62), wingPt(sg * 8.4, 0.66), wingPt(sg * 12.4, 0.7)], 'roll', sg));
    rig.cables.push(cab([V(3.55, -0.95, 0), V(2.6, -1.0, sg * 1.1), wingPt(sg * 2.4, 0.7), wingPt(sg * 4.8, 0.74)], 'flaps', sg));
  }

  const ASI = V(5.62, 1.08, -1.45), AI = V(5.62, 1.08, -0.95), DG = V(5.62, 0.62, -0.95);
  const mast = wingPt(-10.4, 0.3, -1);
  rig.flows.pitot = flow('instruments', [V(3.9, -0.52, -10.4), V(mast.x + 0.1, -0.45, -10.4), V(mast.x, mast.y + 0.1, -10.4), wingPt(-6, 0.32), V(3.4, -0.85, -1.9), V(5.2, -0.6, -1.65), ASI]);
  rig.flows.static = flow('instruments', [V(mast.x + 0.05, -0.4, -10.36), V(mast.x - 0.05, mast.y + 0.1, -10.3), wingPt(-6, 0.36), V(3.3, -0.9, -1.8), V(5.3, -0.4, -1.3), V(5.62, 1.08, -0.45)]);
  rig.flows.vac = flow('instruments', [V(7.12, -0.3, 0.3), V(6.7, 0.1, 0.35), V(6.2, 0.6, 0.0), V(5.9, 0.9, -0.6), AI]);
  rig.flows.vac2 = flow('instruments', [V(5.9, 0.9, -0.6), V(5.8, 0.7, -0.85), DG]);

  return { root, parts, flows, rig };
}

function pantGeo() {
  return new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.76);
}

function wheel(p, parent, axle, R, r, sg) {
  const tire = new THREE.TorusGeometry(R, r, 18, 48);
  p.mesh(tire, { parent, pos: axle });
  p.mesh(cyl(R * 0.55, r * 1.5, 'z'), { parent, pos: axle });
  const ink = p.ink(parent);
  ink.circle(V(axle.x, axle.y, axle.z + r * 0.75), R * 0.55, 'z', 32);
  ink.circle(V(axle.x, axle.y, axle.z - r * 0.75), R * 0.55, 'z', 32);
  ink.circle(V(axle.x, axle.y, axle.z - sg * r * 1.0), R * 0.75, 'z', 40);
  ink.done();
}

export function dimensionLines() {
  const segs = [];
  const s = (a, b) => segs.push(a.x, a.y, a.z, b.x, b.y, b.z);
  const tick = (p, d) => s(p.clone().addScaledVector(d, -0.35), p.clone().addScaledVector(d, 0.35));
  const g = GROUND + 0.01;
  // span
  const xs = 9.2;
  for (const z of [-17.75, 17.75]) { s(V(4.15, g, z), V(xs + 0.6, g, z)); tick(V(xs, g, z), V(1, 0, 1).normalize()); }
  s(V(xs, g, -17.75), V(xs, g, 17.75));
  // length
  const zl = -9.0;
  for (const x of [11.95, -12.15]) { s(V(x, g, -0.4), V(x, g, zl - 0.6)); tick(V(x, g, zl), V(1, 0, 1).normalize()); }
  s(V(11.95, g, zl), V(-12.15, g, zl));
  // height
  const xh = -14.6;
  s(V(-12.0, 3.6, 0), V(xh - 0.6, 3.6, 0));
  s(V(-12.0, g, 0), V(xh - 0.6, g, 0));
  tick(V(xh, 3.6, 0), V(1, 1, 0).normalize());
  tick(V(xh, g, 0), V(1, 1, 0).normalize());
  s(V(xh, g, 0), V(xh, 3.6, 0));
  return {
    segs,
    labels: [
      { pos: V(xs, g, 0), text: '35′ 6″', sub: 'span' },
      { pos: V(0, g, zl), text: '24′ 0″', sub: 'length' },
      { pos: V(xh, (g + 3.6) / 2, 0), text: '7′ 3″', sub: 'height' },
    ],
  };
}
