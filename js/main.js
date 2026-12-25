// MDU Campus 3D: the Västerås campus built from OpenStreetMap data.
// x = metres east, z = metres south of the export's centre, y = up.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wallColor, isHouse, gableRoof, addCampus, trimU, libFootprint, trimR, omegaFootprint } from './campus.js';

const NAV_URL = 'https://mohkhalifa90.github.io/mdu-navigator-v0.2/';
const REPORT_MAIL = 'Mai25021@student.mdu.se';
const MOBILE = matchMedia('(pointer:coarse)').matches;

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !MOBILE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bcd9f0');
scene.fog = new THREE.Fog('#cfe3f3', 450, 1100);

const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 3000);

// ---------- light ----------
scene.add(new THREE.HemisphereLight('#eaf4ff', '#9aa58a', 1.1));
const sun = new THREE.DirectionalLight('#fff3df', 2.2);
sun.position.set(-180, 260, 140);
sun.target.position.set(0, 0, 0);
sun.castShadow = !MOBILE;
Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 10, far: 800 });
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

// ---------- textures ----------
function windowTexture(base, frame, glass, cols = 1, rows = 1) {
  // one tile = one window bay: 3.5 m wide, 4.2 m high (one floor)
  const c = document.createElement('canvas'); c.width = 64; c.height = 76;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 64, 76);
  g.fillStyle = frame; g.fillRect(10, 18, 44, 40);
  const gr = g.createLinearGradient(0, 20, 0, 56); gr.addColorStop(0, glass[0]); gr.addColorStop(1, glass[1]);
  g.fillStyle = gr; g.fillRect(13, 21, 38, 34);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / 3.5, 1 / 4.2); t.anisotropy = 4;
  return t;
}
const MAT = {
  campusWall: new THREE.MeshStandardMaterial({ map: windowTexture('#ffffff', '#e0a64a', ['#ffe6b4', '#e2a85a']), vertexColors: true, roughness: 0.75, emissive: '#3a2408', emissiveIntensity: 0.25 }),
  campusRoof: new THREE.MeshStandardMaterial({ color: '#4a5056', roughness: 0.9 }),
  houseWall: new THREE.MeshStandardMaterial({ map: windowTexture('#e9cf7e', '#f7f2e6', ['#8aa0ae', '#55697a']), roughness: 0.85 }),
  houseRoof: new THREE.MeshStandardMaterial({ color: '#a8432f', roughness: 0.9 }),
  wall: new THREE.MeshStandardMaterial({ map: windowTexture('#e3ddd4', '#cfc7bc', ['#a7bccc', '#6d8496']), roughness: 0.85 }),
  roof: new THREE.MeshStandardMaterial({ color: '#a9a29a', roughness: 0.95 }),
  hover: new THREE.MeshStandardMaterial({ color: '#F25A0C', roughness: 0.6, emissive: '#5a1d00' }),
};
const flat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide });
const AREA = { campus: ['#c9b5a6', 0.02], park: ['#a9d18e', 0.03], pitch: ['#86c46e', 0.035], parking: ['#c4c4c0', 0.04], water: ['#7fb9e6', 0.05] };
const ROAD = {
  secondary: ['#6b7079', 0.08], primary: ['#6b7079', 0.08], tertiary: ['#737882', 0.08], residential: ['#80858d', 0.08],
  unclassified: ['#80858d', 0.08], service: ['#8d9198', 0.075], living_street: ['#8d9198', 0.075],
  cycleway: ['#b9746a', 0.09], footway: ['#d8d2c8', 0.085], path: ['#cfc6b6', 0.085], pedestrian: ['#d8d2c8', 0.085], steps: ['#bdb5a8', 0.085], plaza: ['#bba595', 0.085],
};

// ---------- helpers ----------
const shapeOf = pts => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
function flatArea(pts, y) {
  const g = new THREE.ShapeGeometry(shapeOf(pts));
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
function ribbon(pts, w, y) {
  // a flat strip of width w along the polyline (mitred joins, capped by small discs)
  const pos = [], idx = [], h = w / 2;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    let nx = -dz, nz = dx, m = 1;
    if (i > 0 && i < pts.length - 1) {
      let ex = p[0] - a[0], ez = p[1] - a[1]; const E = Math.hypot(ex, ez) || 1; ex /= E; ez /= E;
      // mitre length: 1 / cos(angle between this segment's normal and the averaged normal)
      m = 1 / Math.max(0.35, (-ez) * nx + ex * nz);
    }
    pos.push(p[0] + nx * h * m, y, p[1] + nz * h * m, p[0] - nx * h * m, y, p[1] - nz * h * m);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const parts = [g];
  for (const p of pts) { const d = new THREE.CircleGeometry(h, 10); d.rotateX(-Math.PI / 2); d.translate(p[0], y - 0.002, p[1]); d.deleteAttribute('uv'); parts.push(d.toNonIndexed()); }
  return mergeGeometries(parts.map(q => q.index ? q.toNonIndexed() : q));
}
function inPoly(x, z, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------- build the world ----------
const pickables = []; let DATA, CAMPUS_CENTER = new THREE.Vector3(), walls = [];
const labels = [];

async function build() {
  DATA = await (await fetch('data/vasteras.json')).json();

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), flat('#d7e2c6'));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // areas (campus grounds, parks, pitches, parking, water)
  const byKind = {};
  for (const a of DATA.areas) (byKind[a.k] ||= []).push(flatArea(a.pts, AREA[a.k][1]));
  for (const k in byKind) { const m = new THREE.Mesh(mergeGeometries(byKind[k]), flat(AREA[k][0])); m.receiveShadow = true; scene.add(m); }

  // roads and paths, one mesh per kind
  const byRoad = {};
  // the street through the campus square is paved stone, not asphalt
  for (const r of DATA.roads) if (r.t === 'unclassified' && r.pts.some(([x, z]) => x > -60 && x < 45 && z > -35 && z < 15)) r.t = 'plaza';
  for (const r of DATA.roads) (byRoad[r.t] ||= []).push(ribbon(r.pts, r.w, ROAD[r.t][1]));
  for (const k in byRoad) { const m = new THREE.Mesh(mergeGeometries(byRoad[k]), flat(ROAD[k][0])); m.receiveShadow = true; scene.add(m); }

  // buildings: campus ones stay separate (to pick and label), the rest merge into one mesh
  const others = [], houseWalls = [], houseRoofs = [];
  const box = new THREE.Box3();
  walls.push(libFootprint(), omegaFootprint());
  for (const b of DATA.buildings) {
    if (b.id === '95150996') b.pts = trimU(b.pts);
    if (b.id === '1091932415') b.pts = trimR(b.pts);
    const g = new THREE.ExtrudeGeometry(shapeOf(b.pts), { depth: b.h, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    walls.push(b.pts);
    if (b.campus) {
      const P = g.attributes.position, cols = new Float32Array(P.count * 3), cc = new THREE.Color();
      for (let i = 0; i < P.count; i++) { cc.set(wallColor(b, P.getX(i), P.getZ(i)) || '#f2efe8'); cc.toArray(cols, i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const m = new THREE.Mesh(g, [MAT.campusRoof, MAT.campusWall]);
      m.castShadow = m.receiveShadow = true; m.userData = b; scene.add(m); pickables.push(m);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), new THREE.LineBasicMaterial({ color: '#F25A0C', transparent: true, opacity: 0.55 }));
      scene.add(edges);
      g.computeBoundingBox(); box.union(g.boundingBox);
      const c = new THREE.Vector3(); g.boundingBox.getCenter(c);
      // put the label over the footprint's area-weighted centre, just above the roof
      const cen = centroid(b.pts);
      labels.push({ el: addLabel(b.label, b.label.length <= 5 ? 'big' : '', b), pos: new THREE.Vector3(cen[0], b.h + 3, cen[1]) });
    } else {
      b.area = Math.abs(b.pts.reduce((s, p, i) => { const q = b.pts[(i + 1) % b.pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
      if (isHouse(b)) { houseWalls.push(g); houseRoofs.push(gableRoof(b, b.h)); } else others.push(g);
    }
  }
  // ExtrudeGeometry keeps caps (group 0) and sides (group 1) apart: split them so roofs and walls get their own material
  const roofs = [], sides = [];
  for (const g of others) for (const gr of g.groups) (gr.materialIndex === 0 ? roofs : sides).push(slice(g, gr.start, gr.count));
  for (const [list, mat] of [[roofs, MAT.roof], [sides, MAT.wall]]) {
    const om = new THREE.Mesh(mergeGeometries(list), mat);
    om.castShadow = om.receiveShadow = true; om.userData = { generic: true }; scene.add(om); pickables.push(om);
  }
  // houses: yellow walls (sides only) and red gable roofs
  const hw = []; for (const g of houseWalls) for (const gr of g.groups) if (gr.materialIndex === 1) hw.push(slice(g, gr.start, gr.count));
  for (const [list, mat] of [[hw, MAT.houseWall], [houseRoofs.map(g => g.index ? g.toNonIndexed() : g), MAT.houseRoof]]) {
    if (!list.length) continue;
    const hm = new THREE.Mesh(mergeGeometries(list.map(g => { g = g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); return g; })), mat);
    hm.castShadow = hm.receiveShadow = true; hm.userData = { generic: true }; scene.add(hm); pickables.push(hm);
  }
  // hand-made campus details from the site photos
  for (const L of addCampus(scene, DATA, { inPoly, rnd })) labels.push({ el: addLabel(L.text, ''), pos: L.pos });
  box.getCenter(CAMPUS_CENTER); CAMPUS_CENTER.y = 0;

  // bus stops (one label per name)
  const seen = new Set();
  for (const s of DATA.stops) { if (seen.has(s.name)) continue; seen.add(s.name);
    labels.push({ el: addLabel(s.name, 'stop'), pos: new THREE.Vector3(s.p[0], 4, s.p[1]) }); }

  // trees: decoration only, scattered in parks and along the campus grounds (OSM has no trees here)
  const trunkG = new THREE.CylinderGeometry(0.18, 0.25, 2.2, 6); trunkG.translate(0, 1.1, 0);
  const crownG = new THREE.IcosahedronGeometry(2.1, 1); crownG.translate(0, 3.8, 0);
  const spots = [];
  for (const a of DATA.areas) if (a.k === 'park' || a.k === 'campus') {
    const xs = a.pts.map(p => p[0]), zs = a.pts.map(p => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const n = Math.min(160, Math.round((x1 - x0) * (z1 - z0) / (a.k === 'park' ? 140 : 420)));
    for (let i = 0; i < n * 3 && spots.length < 900; i++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
      if (!inPoly(x, z, a.pts) || blocked(x, z, 4)) continue;
      spots.push([x, z, 0.8 + rnd() * 0.6]);
    }
  }
  const trunks = new THREE.InstancedMesh(trunkG, flat('#7a5a3c'), spots.length);
  const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: '#5f9a4a', roughness: 0.9, flatShading: true }), spots.length);
  const M = new THREE.Matrix4(), col = new THREE.Color();
  spots.forEach(([x, z, s], i) => {
    M.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    trunks.setMatrixAt(i, M); crowns.setMatrixAt(i, M);
    crowns.setColorAt(i, col.setHSL(0.26 + rnd() * 0.06, 0.38, 0.36 + rnd() * 0.1));
  });
  trunks.castShadow = crowns.castShadow = true; scene.add(trunks, crowns);
}
function slice(g, start, count) {
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const at = g.attributes[k]; out.setAttribute(k, new THREE.BufferAttribute(at.array.slice(start * at.itemSize, (start + count) * at.itemSize), at.itemSize));
  }
  return out;
}
function centroid(pts) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const f = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]; a += f;
    cx += (pts[j][0] + pts[i][0]) * f; cz += (pts[j][1] + pts[i][1]) * f;
  }
  a *= 0.5; return [cx / (6 * a), cz / (6 * a)];
}
function blocked(x, z, r = 0.5) {
  for (const w of walls) {
    if (inPoly(x, z, w) || inPoly(x + r, z, w) || inPoly(x - r, z, w) || inPoly(x, z + r, w) || inPoly(x, z - r, w)) return true;
  }
  for (const r2 of DATA.roads) if (r2.w >= 4) for (let i = 1; i < r2.pts.length; i++) {
    if (segDist(x, z, r2.pts[i - 1], r2.pts[i]) < r2.w / 2 + r) return true;
  }
  return false;
}
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
function insideBuilding(x, z, r = 0.45) {
  for (const w of walls) if (inPoly(x, z, w) || inPoly(x + r, z, w) || inPoly(x - r, z, w) || inPoly(x, z + r, w) || inPoly(x, z - r, w)) return true;
  return false;
}

// ---------- labels ----------
const labelBox = document.getElementById('labels');
function addLabel(text, cls, b) {
  const d = document.createElement('div'); d.className = 'lbl ' + cls; d.textContent = text;
  if (b) d.onclick = () => showCard(b);
  labelBox.appendChild(d); return d;
}
const v = new THREE.Vector3();
let occTick = 0; const occRay = new THREE.Raycaster(), dir = new THREE.Vector3();
function occluded(L) {
  dir.copy(L.pos).sub(camera.position); const d = dir.length(); dir.normalize();
  occRay.set(camera.position, dir); occRay.far = d - 2;
  return occRay.intersectObjects(pickables, false).length > 0;
}
function placeLabels() {
  const w = innerWidth, h = innerHeight;
  if (++occTick % 10 === 0) for (const L of labels) L.hid = occluded(L);
  for (const L of labels) {
    v.copy(L.pos).project(camera);
    const d = camera.position.distanceTo(L.pos);
    const show = !L.hid && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && d < (L.el.classList.contains('stop') ? 260 : 900);
    L.el.style.display = show ? '' : 'none';
    if (show) L.el.style.transform = `translate(${(v.x + 1) / 2 * w}px,${(1 - v.y) / 2 * h}px) translate(-50%,-100%)`;
    L.el.style.left = L.el.style.top = '0';
  }
}

// ---------- info card ----------
const card = document.getElementById('card');
function showCard(b) {
  document.getElementById('cardT').textContent = b.name || 'Building';
  document.getElementById('cardD').textContent = b.campus
    ? `Mälardalen University · ${b.floors} floors${b.nav ? ' · rooms, routes and floor plans in Campus Navigator' : ''}`
    : 'Building (from OpenStreetMap)';
  const a = document.getElementById('cardNav');
  a.hidden = !b.nav; if (b.nav) a.href = NAV_URL + '#map';
  card.hidden = false;
}
document.getElementById('cardX').onclick = () => card.hidden = true;

// ---------- controls: fly (orbit) and walk ----------
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.47; orbit.minDistance = 25; orbit.maxDistance = 900;
orbit.screenSpacePanning = false;
let mode = 'fly';
const keys = {}; let yaw = 0, pitch = 0;
const help = document.getElementById('help'), joy = document.getElementById('joy'), knob = document.getElementById('knob');
function setHelp() {
  help.innerHTML = mode === 'fly'
    ? (MOBILE ? 'Drag to turn · pinch to zoom · two fingers to move · tap a building'
              : 'Drag to turn · right-drag to move · scroll to zoom · click a building')
    : (MOBILE ? 'Left stick to walk · drag on the right to look'
              : 'Click the view, then <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk · mouse to look · <kbd>Shift</kbd> to run · <kbd>Esc</kbd> to stop');
}
function setMode(m) {
  mode = m;
  document.getElementById('mFly').classList.toggle('on', m === 'fly');
  document.getElementById('mWalk').classList.toggle('on', m === 'walk');
  orbit.enabled = m === 'fly';
  joy.hidden = !(m === 'walk' && MOBILE);
  if (m === 'walk') {
    // start on the square between the buildings, looking at R
    let p = walkStart(); camera.position.set(p[0], 1.7, p[1]);
    const r = DATA.buildings.find(b => b.label === 'R'); const c = r ? centroid(r.pts) : [0, 0];
    yaw = Math.atan2(-(c[0] - p[0]), -(c[1] - p[1])); pitch = 0.05; applyLook();
  } else {
    document.exitPointerLock?.();
    camera.position.set(CAMPUS_CENTER.x - 230, 210, CAMPUS_CENTER.z + 260); orbit.target.copy(CAMPUS_CENTER); orbit.update();
  }
  setHelp();
}
function walkStart() {
  const stop = DATA.stops.find(s => s.name === 'Universitetet');
  const base = stop ? stop.p : [CAMPUS_CENTER.x, CAMPUS_CENTER.z];
  for (let r = 0; r < 60; r += 2) for (let a = 0; a < 6.28; a += 0.5) {
    const x = base[0] + Math.cos(a) * r, z = base[1] + Math.sin(a) * r;
    if (!insideBuilding(x, z, 1)) return [x, z];
  }
  return base;
}
function applyLook() { camera.rotation.set(pitch, yaw, 0, 'YXZ'); }
document.getElementById('mFly').onclick = () => setMode('fly');
document.getElementById('mWalk').onclick = () => setMode('walk');

addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) report();
});
addEventListener('keyup', e => keys[e.code] = false);
canvas.addEventListener('click', () => { if (mode === 'walk' && !MOBILE) canvas.requestPointerLock?.(); });
addEventListener('mousemove', e => {
  if (mode !== 'walk' || document.pointerLockElement !== canvas) return;
  yaw -= e.movementX * 0.0025; pitch = Math.max(-1.3, Math.min(1.3, pitch - e.movementY * 0.0025)); applyLook();
});

// touch: joystick (left) to walk, drag (anywhere else) to look
const stick = { id: null, x: 0, y: 0, cx: 0, cy: 0 }, look = { id: null, x: 0, y: 0 };
joy.addEventListener('pointerdown', e => { stick.id = e.pointerId; const r = joy.getBoundingClientRect(); stick.cx = r.left + r.width / 2; stick.cy = r.top + r.height / 2; joy.setPointerCapture(e.pointerId); moveStick(e); });
joy.addEventListener('pointermove', e => { if (e.pointerId === stick.id) moveStick(e); });
joy.addEventListener('pointerup', () => { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; });
function moveStick(e) {
  let dx = e.clientX - stick.cx, dy = e.clientY - stick.cy; const L = Math.hypot(dx, dy), R = 46;
  if (L > R) { dx *= R / L; dy *= R / L; }
  stick.x = dx / R; stick.y = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`;
}
canvas.addEventListener('pointerdown', e => { if (mode === 'walk' && MOBILE) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; } });
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== look.id) return;
  yaw -= (e.clientX - look.x) * 0.005; pitch = Math.max(-1.2, Math.min(1.2, pitch - (e.clientY - look.y) * 0.005));
  look.x = e.clientX; look.y = e.clientY; applyLook();
});
canvas.addEventListener('pointerup', e => { if (e.pointerId === look.id) look.id = null; });

// pick buildings with a click/tap (in fly mode, or a tap in walk mode on mobile)
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let downAt = null, hovered = null;
canvas.addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY, performance.now()]);
canvas.addEventListener('pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6 || performance.now() - downAt[2] > 400) return;
  if (mode === 'walk' && !MOBILE) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pickables)[0];
  if (!hit) { card.hidden = true; return; }
  if (hit.object.userData.generic) showCard({ name: 'Building' }); else showCard(hit.object.userData);
});
canvas.addEventListener('pointermove', e => {
  if (mode !== 'fly' || MOBILE) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pickables.filter(p => !p.userData.generic))[0];
  const m = hit && hit.object;
  if (m !== hovered) {
    if (hovered) hovered.material = [MAT.campusRoof, MAT.campusWall];
    hovered = m || null; if (hovered) hovered.material = [MAT.hover, MAT.campusWall];
    canvas.style.cursor = hovered ? 'pointer' : '';
  }
});

function report() {
  const p = camera.position;
  const body = `What is wrong or missing?\n\n\n(Position: ${p.x.toFixed(0)}, ${p.z.toFixed(0)} · ${mode} mode)`;
  location.href = `mailto:${REPORT_MAIL}?subject=${encodeURIComponent('MDU Campus 3D: report')}&body=${encodeURIComponent(body)}`;
}
document.getElementById('report').onclick = report;

// ---------- loop ----------
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
const clock = new THREE.Clock(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
function walkStep(dt) {
  let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y;
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
  if (!mx && !mz) return;
  const speed = (keys.ShiftLeft || keys.ShiftRight ? 9 : 4.2) * dt;
  fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  const dx = (fwd.x * mz + right.x * mx) * speed, dz = (fwd.z * mz + right.z * mx) * speed;
  const p = camera.position;
  // slide along walls: try the full step, then each axis on its own
  if (!insideBuilding(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; }
  else if (!insideBuilding(p.x + dx, p.z)) p.x += dx;
  else if (!insideBuilding(p.x, p.z + dz)) p.z += dz;
}
function loop() {
  const dt = Math.min(0.05, clock.getDelta());
  if (mode === 'fly') orbit.update(); else walkStep(dt);
  renderer.render(scene, camera);
  placeLabels();
  requestAnimationFrame(loop);
}

build().then(() => {
  resize(); setMode('fly'); loop();
  document.getElementById('loading').classList.add('done');
}).catch(err => {
  document.getElementById('loading').textContent = 'Could not load the campus: ' + err.message;
  console.error(err);
});
window.__campus = { scene, camera, orbit, setMode, showCard, get mode() { return mode; } };
