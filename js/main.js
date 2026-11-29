import * as THREE from 'three';
import CameraControls from 'camera-controls';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { buildAircraft, dimensionLines, GROUND } from './plane.js';
import { SYSTEMS, PARTS, OVERVIEW } from './data.js';

CameraControls.install({ THREE });

const DEG = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const SYS = Object.fromEntries(SYSTEMS.map((s) => [s.id, s]));

// ─────────────────────────────────────────── theme

const THEMES = {
  light: { fill: '#f8f7f2', ink: '#1a1c1f', accent: '#d9481c' },
  dark: { fill: '#101826', ink: '#cdd9e8', accent: '#ffb224' },
};
const theme = { fill: new THREE.Color(), ink: new THREE.Color(), accent: new THREE.Color() };
let themeName = 'light';
try { themeName = localStorage.getItem('archer-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch { /* storage unavailable */ }

// ─────────────────────────────────────────── renderer

const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = 'labels';
stage.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 600);
const controls = new CameraControls(camera, renderer.domElement);
controls.dollyToCursor = true;
controls.smoothTime = 0.6;
controls.draggingSmoothTime = 0.1;
controls.minDistance = 2.5;
controls.maxDistance = 150;
controls.maxPolarAngle = 0.56 * Math.PI;
controls.setLookAt(70, 55, 95, 0, -0.5, 0, false);

const RES = new THREE.Vector2(1, 1);
const lineMats = new Set();
const regLine = (m) => { m.resolution.copy(RES); lineMats.add(m); return m; };

const mats = {
  line: () => regLine(new LineMaterial({ color: 0x000000, linewidth: 1.1, transparent: true, depthWrite: false })),
  fill: () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
  hull: () => new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color() }, opacity: { value: 1 }, thickness: { value: 1.5 }, resolution: { value: RES } },
    vertexShader: /* glsl */ `
      uniform float thickness; uniform vec2 resolution;
      void main() {
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec2 nc = (projectionMatrix * vec4(n, 0.0)).xy;
        float l = length(nc);
        if (l > 1e-6) clip.xy += nc / l * thickness * 2.0 / resolution * clip.w;
        gl_Position = clip;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color; uniform float opacity;
      void main() { gl_FragColor = vec4(color, opacity); }`,
    side: THREE.BackSide,
    transparent: true,
    // Push the outline shell behind the fill so thin parts don't z-fight into solid ink.
    polygonOffset: true,
    polygonOffsetFactor: 6,
    polygonOffsetUnits: 12,
  }),
  flow: (o) => regLine(new LineMaterial({
    color: 0x000000, linewidth: o.cable ? 1.6 : 2.2, dashed: true,
    dashSize: o.cable ? 0.22 : 0.34, gapSize: o.cable ? 0.22 : 0.26, transparent: true, depthWrite: false,
  })),
  glow: (color) => new THREE.MeshBasicMaterial({ color: color || 0xffffff, transparent: true, opacity: 0, depthWrite: false, userData: { fixed: !!color } }),
};

// ─────────────────────────────────────────── scene content

const { root, parts, flows, rig } = buildAircraft(mats);
if (new URLSearchParams(location.search).has("debug")) window.__archer = { parts, rig };
scene.add(root);
const partList = Object.values(parts);
const pickables = [];
partList.forEach((p, i) => {
  p.base = p.group.position.clone();
  p.vis = { line: 0, fill: 0, acc: 0 };
  p.delay = 0.25 + i * 0.03;
  pickables.push(...p.fills);
});
flows.forEach((f) => { f.vis = 0; });

// Ground grid with a radial fade.
const grid = (() => {
  const g = new THREE.Group();
  const mk = (step, R, opacity) => {
    const a = [];
    for (let v = -R; v <= R + 1e-6; v += step) a.push(-R, 0, v, R, 0, v, v, 0, -R, v, 0, R);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color() }, opacity: { value: opacity }, radius: { value: R } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 color; uniform float opacity; uniform float radius; varying vec3 vW; void main(){ float d = length(vW.xz) / radius; gl_FragColor = vec4(color, opacity * (1.0 - smoothstep(0.25, 1.0, d))); }',
      transparent: true, depthWrite: false,
    });
    g.add(new THREE.LineSegments(geo, mat));
    return mat;
  };
  const mats = [mk(2, 64, 0.07), mk(10, 60, 0.14)];
  g.position.y = GROUND;
  scene.add(g);
  return { mats };
})();

// Dimension lines.
const dims = (() => {
  const d = dimensionLines();
  const mat = regLine(new LineMaterial({ color: 0x000000, linewidth: 1, transparent: true, depthWrite: false, opacity: 0 }));
  const obj = new LineSegments2(new LineSegmentsGeometry().setPositions(d.segs), mat);
  scene.add(obj);
  const labels = d.labels.map((l) => {
    const el = document.createElement('div');
    el.className = 'dim';
    el.innerHTML = `<b>${l.text}</b><small>${l.sub}</small>`;
    const o = new CSS2DObject(el);
    o.position.copy(l.pos);
    scene.add(o);
    return el;
  });
  return { mat, labels, vis: 0 };
})();

// Part labels with leader lines.
let labelIdx = 0;
for (const p of partList) {
  if (!p.info) continue;
  const el = document.createElement('button');
  el.className = 'tag';
  el.type = 'button';
  el.style.setProperty('--h', `${22 + ((labelIdx++ * 3) % 5) * 17}px`);
  el.innerHTML = `<i></i><span>${p.info.name}</span>`;
  el.addEventListener('click', (e) => { e.stopPropagation(); selectPart(p.id); });
  el.addEventListener('pointerenter', () => { hoverId = p.id; });
  el.addEventListener('pointerleave', () => { if (hoverId === p.id) hoverId = null; });
  const o = new CSS2DObject(el);
  o.center.set(0, 1);
  let anchor = p.anchor;
  if (!anchor) anchor = new THREE.Box3().setFromObject(p.group).getCenter(V());
  o.position.copy(anchor);
  p.group.add(o);
  p.label = el;
}

// ─────────────────────────────────────────── state

const S = {
  xray: false, explode: 0, dims: false,
  running: true, rpm: 2400, selector: 'L', boost: false, master: true, lights: true,
  pitch: 0, roll: 0, yaw: 0, flaps: 0, auto: true,
};
const anim = { xray: 0, explode: 0, pitch: 0, roll: 0, yaw: 0, flaps: 0, spin: 0, angle: 0, compress: 0 };
let focus = null; // { kind: 'sys' | 'part', id, from? }
let overviewOpen = false;
let hoverId = null;
let time = 0, lastInteract = 0, touchdownAt = -10;
let tourTimer = null;

// ─────────────────────────────────────────── focus + camera

function tierOf(p) {
  if (!focus) return 'none';
  if (focus.kind === 'sys') return p.sys === focus.id ? 'primary' : 'bg';
  const sel = parts[focus.id];
  if (p.id === focus.id || sel.companions.includes(p.id)) return 'primary';
  return p.sys === sel.sys ? 'context' : 'bg';
}

function focusSys() { return focus ? (focus.kind === 'sys' ? focus.id : parts[focus.id].sys) : null; }

function layout() {
  const W = innerWidth, H = innerHeight, mobile = W < 760;
  const panelOpen = !!focus || overviewOpen;
  const rail = mobile ? 0 : 230;
  const panelW = panelOpen && !mobile ? 400 : 0;
  const sheetH = panelOpen && mobile ? H * 0.46 : 0;
  return { W, H, mobile, offX: (panelW - rail) / 2, offY: sheetH / 2 - (mobile ? 40 : 0), aspect: (W - panelW - rail) / (H - sheetH) };
}

function frame(box, dir) {
  const L = layout();
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const vf = camera.fov * DEG, hf = 2 * Math.atan(Math.tan(vf / 2) * L.aspect);
  const dist = clamp((sphere.radius / Math.sin(Math.min(vf, hf) / 2)) * 0.78, 3.5, 110);
  const d = V(...dir).normalize();
  const c = sphere.center;
  controls.setLookAt(c.x + d.x * dist, c.y + d.y * dist, c.z + d.z * dist, c.x, c.y, c.z, true);
  const wpp = (2 * dist * Math.tan(vf / 2)) / L.H;
  controls.setFocalOffset(L.offX * wpp, -L.offY * wpp, 0, true);
}

function partsBox(list) {
  const box = new THREE.Box3();
  for (const p of list) {
    p.group.updateWorldMatrix(true, true);
    for (const m of p.fills) box.expandByObject(m);
    for (const l of p.lineObjs) box.expandByObject(l);
  }
  return box;
}

function overviewCamera() {
  const L = layout();
  const box = new THREE.Box3(V(-12.2, GROUND, -17.8), V(12, 3.7, 17.8));
  if (anim.explode > 0.1 || S.explode > 0.1) box.expandByScalar(4);
  const dir = [0.62, 0.4, 0.9];
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const vf = camera.fov * DEG, hf = 2 * Math.atan(Math.tan(vf / 2) * L.aspect);
  const dist = (sphere.radius / Math.sin(Math.min(vf, hf) / 2)) * 0.66;
  const d = V(...dir).normalize();
  controls.setLookAt(d.x * dist, d.y * dist - 0.5, d.z * dist, 0, -0.5, 0, true);
  const wpp = (2 * dist * Math.tan(vf / 2)) / L.H;
  controls.setFocalOffset(L.offX * wpp, -L.offY * wpp, 0, true);
}

function focusSystem(id) {
  focus = { kind: 'sys', id };
  overviewOpen = false;
  if (id === 'controls') S.auto = true;
  const list = partList.filter((p) => p.sys === id);
  frame(partsBox(list), SYS[id].view);
  render();
}

function selectPart(id) {
  const p = parts[id];
  if (!p?.info) return;
  const from = focus?.kind === 'sys' ? focus.id : focus?.from || null;
  focus = { kind: 'part', id, from };
  overviewOpen = false;
  const list = [p, ...p.companions.map((c) => parts[c])];
  frame(partsBox(list), p.info.view || SYS[p.sys].view);
  render();
}

function back() {
  if (focus?.kind === 'part' && focus.from) return focusSystem(focus.from);
  clearFocus();
}

function clearFocus() {
  focus = null;
  overviewOpen = false;
  overviewCamera();
  render();
}

// ─────────────────────────────────────────── UI

const sysNav = $('#systems');
sysNav.innerHTML = SYSTEMS.map((s) => `<li><button type="button" data-sys="${s.id}"><span class="n">${s.n}</span>${s.name}</button></li>`).join('');
sysNav.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sys]');
  if (!b) return;
  stopTour();
  touch();
  focus?.kind === 'sys' && focus.id === b.dataset.sys ? clearFocus() : focusSystem(b.dataset.sys);
});

const panel = $('#panel');
const panelBody = $('#panelBody');
$('#panelClose').addEventListener('click', () => { stopTour(); clearFocus(); });
$('#brand').addEventListener('click', () => { stopTour(); focus = null; overviewOpen = true; overviewCamera(); render(); });

const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-k="${k}" data-v="${v}" class="${String(S[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const range = (k, label, min, max, step, fmt = (v) => v) => `<label class="range"><span>${label}<output data-o="${k}">${fmt(S[k])}</output></span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${S[k]}"></label>`;
const pct = (v) => `${Math.round(v * 100)}%`;

function controlsFor(sys) {
  const run = `<div class="row"><span>Engine</span>${seg('running', [['true', 'Running'], ['false', 'Stopped']])}</div>`;
  switch (sys) {
    case 'controls': return `
      <div class="row"><span>Motion</span>${seg('auto', [['true', 'Auto demo'], ['false', 'Manual']])}</div>
      ${range('pitch', 'Pitch (yoke)', -1, 1, 0.01, pct)}
      ${range('roll', 'Roll (yoke)', -1, 1, 0.01, pct)}
      ${range('yaw', 'Yaw (pedals)', -1, 1, 0.01, pct)}
      <div class="row"><span>Flaps</span>${seg('flaps', [[0, '0°'], [10, '10°'], [25, '25°'], [40, '40°']])}</div>`;
    case 'powerplant': return `${run}${range('rpm', 'RPM', 700, 2700, 10, (v) => Math.round(v))}<p class="note">Motion shown 40× slower than real. A cylinder fires every 180° of crank rotation.</p>`;
    case 'fuel': return `<div class="row"><span>Selector</span>${seg('selector', [['L', 'Left'], ['R', 'Right'], ['OFF', 'Off']])}</div><div class="row"><span>Boost pump</span>${seg('boost', [['false', 'Off'], ['true', 'On']])}</div>${run}`;
    case 'electrical': return `<div class="row"><span>Master</span>${seg('master', [['true', 'On'], ['false', 'Off']])}</div><div class="row"><span>Lights</span>${seg('lights', [['true', 'On'], ['false', 'Off']])}</div>${run}`;
    case 'gear': return `${range('yaw', 'Nose-wheel steering', -1, 1, 0.01, pct)}<div class="row"><span>Struts</span><div class="seg"><button type="button" data-act="touchdown">Simulate touchdown</button></div></div>`;
    case 'instruments': return `${range('roll', 'Bank (attitude indicator)', -1, 1, 0.01, pct)}${run}<p class="note">Pitot and static lines carry air pressure; the vacuum line drives the gyros.</p>`;
    default: return '';
  }
}

const specTable = (rows) => (rows?.length ? `<dl class="specs">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : '');

function render() {
  const open = !!focus || overviewOpen;
  panel.classList.toggle('open', open);
  document.body.classList.toggle('panel-open', open);
  document.querySelectorAll('#systems [data-sys]').forEach((b) => b.classList.toggle('on', b.dataset.sys === focusSys()));
  if (!open) return;
  let html = '';
  if (overviewOpen) {
    html = `<div class="crumb">Overview</div><h2>${OVERVIEW.title}</h2><p class="lead">${OVERVIEW.desc}</p>${specTable(OVERVIEW.specs)}
      <h3>V-speeds <small>KIAS</small></h3><table class="vs">${OVERVIEW.vspeeds.map(([a, b, c]) => `<tr><th>${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</table>`;
  } else if (focus.kind === 'sys') {
    const s = SYS[focus.id];
    const list = partList.filter((p) => p.sys === s.id && p.info);
    html = `<div class="crumb">${s.n} · System</div><h2>${s.name}</h2><p class="lead">${s.blurb}</p>${controlsFor(s.id)}
      <h3>Components</h3><ul class="comp">${list.map((p) => `<li><button type="button" data-part="${p.id}">${p.info.name}<span>→</span></button></li>`).join('')}</ul>`;
  } else {
    const p = parts[focus.id], s = SYS[p.sys];
    html = `<button type="button" class="crumb link" data-sys-back="${s.id}">${s.n} · ${s.name}</button><h2>${p.info.name}</h2><p class="lead">${p.info.desc}</p>${controlsFor(s.id)}
      <h3>How it works</h3><p>${p.info.how}</p>${specTable(p.info.specs)}`;
  }
  panelBody.innerHTML = html;
  panelBody.scrollTop = 0;
}

panelBody.addEventListener('click', (e) => {
  touch();
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.part) return selectPart(b.dataset.part);
  if (b.dataset.sysBack) return focusSystem(b.dataset.sysBack);
  if (b.dataset.act === 'touchdown') { touchdownAt = time; return; }
  if (b.dataset.k) {
    const k = b.dataset.k, raw = b.dataset.v;
    S[k] = raw === 'true' ? true : raw === 'false' ? false : isNaN(+raw) ? raw : +raw;
    if (k === 'flaps') S.auto = false;
    if (k === 'auto' && !S.auto) { S.pitch = S.roll = S.yaw = 0; }
    syncControls();
  }
});
panelBody.addEventListener('input', (e) => {
  const k = e.target.dataset.k;
  if (!k) return;
  touch();
  S[k] = +e.target.value;
  if (['pitch', 'roll', 'yaw'].includes(k)) S.auto = false;
  syncControls();
});

function syncControls() {
  panelBody.querySelectorAll('.seg [data-k]').forEach((b) => b.classList.toggle('on', String(S[b.dataset.k]) === b.dataset.v));
  panelBody.querySelectorAll('input[data-k]').forEach((i) => { if (document.activeElement !== i) i.value = S[i.dataset.k]; });
  panelBody.querySelectorAll('output[data-o]').forEach((o) => {
    const k = o.dataset.o, v = S[k];
    o.textContent = k === 'rpm' ? Math.round(v) : `${Math.round(v * 100)}%`;
  });
}

// Toolbar
const xrayBtns = document.querySelectorAll('[data-view]');
xrayBtns.forEach((b) => b.addEventListener('click', () => { touch(); S.xray = b.dataset.view === 'xray'; syncToolbar(); }));
const explodeInput = $('#explode');
explodeInput.addEventListener('input', () => { touch(); S.explode = +explodeInput.value; });
$('#dimsBtn').addEventListener('click', () => { touch(); S.dims = !S.dims; syncToolbar(); });
$('#tourBtn').addEventListener('click', () => (tourTimer ? stopTour() : startTour()));
$('#themeBtn').addEventListener('click', () => applyTheme(themeName === 'light' ? 'dark' : 'light'));
$('#resetBtn').addEventListener('click', () => {
  stopTour();
  Object.assign(S, { xray: false, explode: 0, dims: false, pitch: 0, roll: 0, yaw: 0, flaps: 0, auto: true });
  explodeInput.value = 0;
  syncToolbar();
  clearFocus();
});

function syncToolbar() {
  xrayBtns.forEach((b) => b.classList.toggle('on', (b.dataset.view === 'xray') === S.xray));
  $('#dimsBtn').classList.toggle('on', S.dims);
  $('#tourBtn').classList.toggle('on', !!tourTimer);
  $('#tourBtn').textContent = tourTimer ? 'Stop tour' : 'Tour';
  explodeInput.value = S.explode;
}

function startTour() {
  const seq = SYSTEMS.map((s) => s.id);
  let i = 0;
  const step = () => {
    if (i < seq.length) focusSystem(seq[i++]);
    else { stopTour(); clearFocus(); }
  };
  tourTimer = setInterval(step, 7500);
  step();
  syncToolbar();
}
function stopTour() {
  if (!tourTimer) return;
  clearInterval(tourTimer);
  tourTimer = null;
  syncToolbar();
}

function touch() { lastInteract = time; }

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape') { stopTour(); back(); }
  else if (e.key === 'x' || e.key === 'X') { S.xray = !S.xray; syncToolbar(); }
  else if (e.key === 'e' || e.key === 'E') { S.explode = S.explode > 0.5 ? 0 : 1; syncToolbar(); }
  else if (e.key === 'd' || e.key === 'D') { S.dims = !S.dims; syncToolbar(); }
  touch();
});

// ─────────────────────────────────────────── picking

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tip = $('#tip');
let pointer = null, down = null;

function pick(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  for (const h of ray.intersectObjects(pickables, false)) {
    const m = h.object.material;
    if (!m.visible || m.opacity < 0.5) continue;
    let p = parts[h.object.userData.part];
    if (p.id === 'internals') p = parts.engine;
    if (p?.info && !p.info.listOnly) return p;
    return null;
  }
  return null;
}

const cv = renderer.domElement;
cv.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY, type: e.pointerType }; });
cv.addEventListener('pointerleave', () => { pointer = null; hoverId = null; tip.classList.remove('on'); });
cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; stopTour(); touch(); });
cv.addEventListener('pointerup', (e) => {
  const d = down;
  down = null;
  if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;
  const p = pick(e.clientX, e.clientY);
  if (p) selectPart(p.id);
  else if (focus) back();
});
controls.addEventListener('controlstart', touch);

// ─────────────────────────────────────────── theme apply

function applyTheme(name) {
  themeName = name;
  try { localStorage.setItem('archer-theme', name); } catch { /* ignore */ }
  document.documentElement.dataset.theme = name;
  const t = THEMES[name];
  theme.fill.set(t.fill); theme.ink.set(t.ink); theme.accent.set(t.accent);
  for (const p of partList) p.fillMat.color.copy(theme.fill);
  for (const m of grid.mats) m.uniforms.color.value.copy(theme.ink);
  dims.mat.color.copy(theme.ink);
}

// ─────────────────────────────────────────── frame update

const tmp = V(), tmp2 = V(), Zaxis = V(0, 0, 1);

function update(dt) {
  const k = 1 - Math.exp(-dt * 8);
  const k2 = 1 - Math.exp(-dt * 4);
  anim.xray += ((S.xray ? 1 : 0) - anim.xray) * k;
  anim.explode += (S.explode - anim.explode) * (1 - Math.exp(-dt * 5));
  const E = ease(clamp(anim.explode, 0, 1));

  // Auto demo of the flight controls
  const fs = focusSys();
  if (S.auto && fs === 'controls') {
    S.pitch = Math.sin(time * 0.8) * 0.7;
    S.roll = Math.sin(time * 0.55 + 1.2) * 0.85;
    S.yaw = Math.sin(time * 0.42 + 2.4) * 0.65;
    S.flaps = [0, 10, 25, 40, 25, 10][Math.floor(time / 2.4) % 6];
    if (panel.classList.contains('open')) syncControls();
  }
  for (const key of ['pitch', 'roll', 'yaw', 'flaps']) anim[key] += (S[key] - anim[key]) * k2;

  // Hover
  if (pointer && !down) {
    const p = pointer.type === 'mouse' ? pick(pointer.x, pointer.y) : null;
    const labelHover = hoverId && parts[hoverId]?.label?.matches(':hover');
    if (!labelHover) hoverId = p?.id || null;
    if (p) {
      tip.textContent = p.info.name;
      tip.style.transform = `translate(${pointer.x + 14}px, ${pointer.y + 14}px)`;
      tip.classList.add('on');
    } else tip.classList.remove('on');
    cv.style.cursor = p ? 'pointer' : '';
    pointer = null;
  }

  // Parts
  const engineCut = !!focus && tierOf(parts.engine) === 'primary';
  const ghost = focus?.kind === 'sys' && SYS[focus.id].ghost;
  for (const p of partList) {
    const t = tierOf(p);
    let line = 1, fill = 1;
    if (t === 'none') {
      if (p.xrayOnly) { line = anim.xray * 0.5; fill = 0; }
      else if (p.skin) { line = 1 - 0.84 * anim.xray; fill = 1 - anim.xray; }
    } else if (t === 'primary') {
      if (ghost || p.xrayOnly) fill = 0;
      if (p.info?.cutaway && engineCut) fill = 0;
    } else if (t === 'context') { line = 0.28; fill = 0; }
    else { line = 0.07; fill = 0; }
    if (p.id === 'internals' && !engineCut) line = t === 'bg' ? 0 : line;
    const selected = focus?.kind === 'part' && (focus.id === p.id || (p.id === 'internals' && focus.id === 'engine'));
    const acc = hoverId === p.id || selected ? 1 : 0;
    const rev = ease(clamp((time - p.delay) / 1.1, 0, 1));
    p.vis.line += (line * rev - p.vis.line) * k;
    p.vis.fill += (fill * rev - p.vis.fill) * k;
    p.vis.acc += (acc - p.vis.acc) * k;

    const lm = p.lineMat;
    lm.opacity = p.vis.line;
    lm.visible = p.vis.line > 0.004;
    lm.color.copy(theme.ink).lerp(theme.accent, p.vis.acc);
    lm.linewidth = 1.1 + 0.8 * p.vis.acc;
    const f = p.vis.fill, fm = p.fillMat, opaque = f > 0.995;
    fm.visible = f > 0.01;
    fm.opacity = f;
    fm.transparent = !opaque;
    fm.depthWrite = f > 0.5;
    p.hullMat.visible = fm.visible;
    p.hullMat.uniforms.opacity.value = clamp((f - 0.5) * 2, 0, 1) * Math.min(1, p.vis.line * 1.2);
    p.hullMat.uniforms.color.value.copy(lm.color);
    p.group.position.copy(p.base).addScaledVector(p.explode, E);
    if (p.label) p.label.classList.toggle('on', !!focus && t === 'primary' && E < 0.5 && !(focus.kind === 'part' && focus.id !== p.id));
  }

  // Engine and propeller
  anim.spin += ((S.running ? S.rpm : 0) - anim.spin) * (1 - Math.exp(-dt * (S.running ? 1.5 : 0.8)));
  const omega = ((anim.spin / 60) * Math.PI * 2) / 40;
  anim.angle += omega * dt;
  const a = anim.angle;
  rig.prop.rotation.x = a;
  rig.crank.rotation.x = a;
  const internalsVis = parts.internals.vis.line;
  for (const c of rig.pistons) {
    const th = a + c.ph;
    const pin = tmp.set(c.x, -0.1 - c.side * c.rc * Math.sin(th), c.side * c.rc * Math.cos(th));
    const pz = c.side * (0.72 + c.rc * Math.cos(th));
    c.piston.position.set(c.x, -0.1, pz);
    const pc = tmp2.set(c.x, -0.1, pz - c.side * 0.02);
    c.rod.position.copy(pin).add(pc).multiplyScalar(0.5);
    c.rod.scale.z = pin.distanceTo(pc);
    c.rod.quaternion.setFromUnitVectors(Zaxis, pc.clone().sub(pin).normalize());
    const cyc = ((a % (4 * Math.PI)) + 4 * Math.PI) % (4 * Math.PI);
    const d = (((cyc - c.fire) % (4 * Math.PI)) + 4 * Math.PI) % (4 * Math.PI);
    const inten = anim.spin > 300 && d < Math.PI * 0.8 ? Math.pow(1 - d / (Math.PI * 0.8), 2) : 0;
    c.glow.material.color.copy(theme.accent);
    c.glow.material.opacity = inten * 0.85 * (engineCut ? internalsVis : 0);
    c.glow.visible = c.glow.material.opacity > 0.01;
  }

  // Flight controls
  const ap = anim.pitch, ar = anim.roll, ay = anim.yaw;
  rig.stab.set(-ap * 12 * DEG);
  rig.tab.set(-ap * 9 * DEG);
  rig.ailR.set(ar > 0 ? -ar * 25 * DEG : -ar * 12.5 * DEG);
  rig.ailL.set(ar > 0 ? ar * 12.5 * DEG : ar * 25 * DEG);
  rig.rudder.set(ay * 25 * DEG);
  rig.flapL.set(anim.flaps * DEG);
  rig.flapR.set(anim.flaps * DEG);
  rig.nose.rotation.y = -ay * 30 * DEG;
  for (const g of rig.yokes) { g.position.x = 4.95 - ap * 0.22; g.rotation.x = ar * 0.8; }
  for (const pd of rig.pedals) pd.g.position.x = pd.x + (pd.right ? 1 : -1) * ay * 0.12;
  rig.flapLever.rotation.z = -(anim.flaps / 40) * 0.7;
  rig.horizon.rotation.x = -ar * 0.6;
  const selAngle = { L: 0.9, R: -0.9, OFF: Math.PI }[S.selector];
  rig.selector.rotation.z += (selAngle - rig.selector.rotation.z) * k;

  // Landing gear touchdown
  const td = time - touchdownAt;
  const comp = td >= 0 && td < 1.6 ? Math.sin(Math.min(td / 0.25, 1) * Math.PI / 2) * Math.exp(-td * 2.2) * (1 + 0.25 * Math.sin(td * 14)) : 0;
  for (const l of rig.legs) l.leg.position.y = comp * l.travel;

  // Lights
  const lp = parts.lights.vis.line;
  for (const l of rig.lights) {
    let on = S.master && S.lights;
    if (l.kind === 'beacon') on = on && time % 1.3 < 0.16;
    l.mesh.material.opacity += ((on ? 0.75 * lp : 0) - l.mesh.material.opacity) * (l.kind === 'beacon' ? 0.6 : k);
    l.mesh.visible = l.mesh.material.opacity > 0.01;
  }

  // Flows
  const running = S.running;
  const rf = rig.flows;
  const act = new Map([
    [rf.fuelL, running && S.selector === 'L'], [rf.fuelR, running && S.selector === 'R'], [rf.fuelM, running && S.selector !== 'OFF'],
    [rf.bat, S.master], [rf.alt, S.master && running], [rf.navL, S.master && S.lights], [rf.navR, S.master && S.lights], [rf.beacon, S.master && S.lights],
    [rf.pitot, true], [rf.static, true], [rf.vac, running], [rf.vac2, running],
  ]);
  const flowFade = clamp(1 - E * 4, 0, 1);
  for (const f of flows) {
    const on = f.cable ? true : !!act.get(f);
    const target = fs === f.sys ? (on ? 1 : 0.22) : 0;
    f.vis += (target * flowFade - f.vis) * k;
    f.mat.opacity = f.vis;
    f.mat.visible = f.vis > 0.01;
    f.mat.color.copy(on ? theme.accent : theme.ink);
    if (f.cable) {
      const v = f.key === 'flaps' ? anim.flaps / 40 : anim[f.key];
      f.mat.dashOffset = -v * f.dir * 1.4;
    } else if (on) {
      const speed = f.sys === 'fuel' ? (S.boost ? 1.6 : 1) * (0.4 + anim.spin / 2700) : f.sys === 'instruments' ? 0.5 : 1.1;
      f.mat.dashOffset -= dt * speed;
    }
  }

  // Dimensions
  dims.vis += ((S.dims ? 1 : 0) * (1 - E) - dims.vis) * k;
  dims.mat.opacity = dims.vis * 0.75;
  dims.mat.visible = dims.vis > 0.01;
  for (const el of dims.labels) el.style.opacity = dims.vis;

  // Idle drift
  if (!focus && !tourTimer && time - lastInteract > 8 && time > 6) controls.rotate(dt * 0.03, 0, false);
}

// ─────────────────────────────────────────── loop

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  RES.set(w, h);
  for (const m of lineMats) m.resolution.set(w, h);
}
addEventListener('resize', () => { resize(); if (focus) (focus.kind === 'sys' ? focusSystem(focus.id) : selectPart(focus.id)); else overviewCamera(); });

applyTheme(themeName);
resize();
syncToolbar();
render();

const timer = new THREE.Timer();
renderer.setAnimationLoop((ts) => {
  timer.update(ts);
  const dt = Math.min(timer.getDelta(), 1 / 20);
  time += dt;
  controls.update(dt);
  update(dt);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
});

// Intro: sweep in from a distance once the first frame is ready.
requestAnimationFrame(() => {
  document.body.classList.add('ready');
  controls.smoothTime = 1.4;
  overviewCamera();
  setTimeout(() => { controls.smoothTime = 0.6; }, 2600);
});
