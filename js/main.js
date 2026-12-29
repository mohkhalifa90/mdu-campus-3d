// MDU Campus 3D: the Västerås campus built from OpenStreetMap data.
// x = metres east, z = metres south of the export's centre, y = up.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { wallColor, isHouse, gableRoof, addCampus, trimU, libFootprint, trimR, omegaFootprint, campusGeometry, GLOW, mduBus, OBST } from './campus.js?v=202612290453';
import { addEskilstuna } from './eskilstuna.js?v=202612290453';
import { createGuide } from './guide.js?v=202612290453';

const SHOW_NAV = false;   // the Navigator link stays hidden until it is announced
const NAV_URL = 'https://mohkhalifa90.github.io/mdu-navigator-v0.2/';
// which campus: ?campus=eskilstuna, otherwise Västerås
const CAMPUS_ID = new URLSearchParams(location.search).get('campus') === 'eskilstuna' ? 'eskilstuna' : 'vasteras';
const VAS = CAMPUS_ID === 'vasteras';
const REPORT_MAIL = 'Mai25021@student.mdu.se';
const MOBILE = matchMedia('(pointer:coarse)').matches;

const canvas = document.getElementById('c');
{ // campus switch and titles
  const sw = document.getElementById('mCampus'); if (sw) { sw.textContent = VAS ? 'Eskilstuna →' : 'Västerås →'; sw.href = VAS ? '?campus=eskilstuna' : './'; }
  const sub = document.querySelector('.brand span'); if (sub) sub.textContent = (VAS ? 'Västerås' : 'Eskilstuna') + ' · unofficial student project';
  document.title = 'MDU Campus 3D · ' + (VAS ? 'Västerås' : 'Eskilstuna');
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MOBILE, logarithmicDepthBuffer: true });   // log depth: no flicker between the thin ground layers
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
const hemi = new THREE.HemisphereLight('#eaf4ff', '#9aa58a', 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.2);
sun.position.set(-180, 260, 140);
sun.target.position.set(0, 0, 0);
sun.castShadow = !MOBILE;
Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 10, far: 800 });
sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 3;
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------- sky, reflections, day / evening ----------
const sky = new Sky(); sky.scale.setScalar(2800); scene.add(sky);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
const TIMES = {
  day: { elev: 46, az: 200, turb: 2.5, ray: 1.0, sunC: '#fff6e6', sunI: 2.3, hemiI: 0.55, hemiS: '#dcecff', hemiG: '#7f9a62', exp: 0.6, env: 0.35, fog: '#d4e6f5', glow: 0 },
  eve: { elev: 1.2, az: 230, turb: 9, ray: 2.2, sunC: '#ffb27a', sunI: 0.45, hemiI: 0.35, hemiS: '#7f93b8', hemiG: '#3d4048', exp: 0.6, env: 0.25, fog: '#6f7f99', glow: 1 },
};
let timeOfDay = 'day';
function setTime(k) {
  timeOfDay = k; const T = TIMES[k], u = sky.material.uniforms;
  u.turbidity.value = T.turb; u.rayleigh.value = T.ray; u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8;
  const sp = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - T.elev), THREE.MathUtils.degToRad(T.az));
  u.sunPosition.value.copy(sp);
  sun.position.copy(sp).multiplyScalar(400); if (T.elev < 8) sun.position.y = Math.max(sun.position.y, 60);
  sun.color.set(T.sunC); sun.intensity = T.sunI;
  hemi.intensity = T.hemiI; hemi.color.set(T.hemiS); hemi.groundColor.set(T.hemiG);
  renderer.toneMappingExposure = T.exp; scene.environmentIntensity = T.env; scene.fog.color.set(T.fog); scene.background = null;
  // reflections in the glass come from this same sky
  const env = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(100); s2.material.uniforms.sunPosition.value.copy(sp);
  for (const key of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) s2.material.uniforms[key].value = u[key].value;
  env.add(s2); if (envRT) envRT.dispose(); envRT = pmrem.fromScene(env); scene.environment = envRT.texture;
  for (const [m, d, e] of GLOW) m.emissiveIntensity = T.glow ? e : d;
  for (const L of LAMPS) L.material.emissiveIntensity = T.glow ? 2.2 : 0.1;
  const b = document.getElementById('mTime'); if (b) { b.textContent = k === 'day' ? '☾' : '☀'; b.classList.toggle('on', k === 'eve'); }
}
const LAMPS = [];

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
function pavingMat() {
  // large stone slabs in warm grey-red, as on the campus square (one tile = 6 m)
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const l = 44 + r() * 5; g.fillStyle = `hsl(${14 + r() * 6},${16 + r() * 5}%,${l}%)`; g.fillRect(x * 64, y * 64, 64, 64);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '60,40,35'},0.06)`; g.fillRect(x * 64 + r() * 64, y * 64 + r() * 64, 2, 2); }
  }
  g.strokeStyle = 'rgba(60,45,40,0.35)'; g.lineWidth = 1.5; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 5, 1 / 5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide });
}
const AREA = { campus: ['#c9b5a6', 0.02], park: ['#a9d18e', 0.03], pitch: ['#86c46e', 0.035], parking: ['#86807f', 0.04], water: ['#5f7c88', 0.05] };
const ROAD = {
  secondary: ['#6b7079', 0.08], primary: ['#6b7079', 0.08], tertiary: ['#737882', 0.08], residential: ['#80858d', 0.08],
  unclassified: ['#80858d', 0.08], service: ['#86807f', 0.075], living_street: ['#8d9198', 0.075],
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
  DATA = await (await fetch('data/' + CAMPUS_ID + '.json?v=202612290453')).json();

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), flat('#d7e2c6'));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // areas (campus grounds, parks, pitches, parking, water)
  const byKind = {};
  for (const a of DATA.areas) (byKind[a.k] ||= []).push(flatArea(a.pts, AREA[a.k][1]));
  for (const k in byKind) {
    const geo = mergeGeometries(byKind[k]);
    if (k === 'campus') { const P = geo.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i); uv[i * 2 + 1] = P.getZ(i); } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    const m = new THREE.Mesh(geo, k === 'campus' ? pavingMat() : k === 'water' ? new THREE.MeshStandardMaterial({ color: '#6f8f9c', roughness: 0.12, metalness: 0.25 }) : flat(AREA[k][0]));
    m.receiveShadow = true; scene.add(m);
  }

  // roads and paths, one mesh per kind
  const byRoad = {};
  // the street through the campus square is paved stone, not asphalt
  if (VAS) {
    for (const r of [...DATA.roads]) if (r.t === 'unclassified' && r.pts.some(([x, z]) => x > -60 && x < 45 && z > -35 && z < 15)) {
      // the campus walk is paved; the bit across Vasagatan is a zebra crossing on the asphalt
      const i = r.pts.findIndex(([x]) => x > -80);
      if (i > 0) { const a = r.pts[i - 1], b = r.pts[i], k = (-80 - a[0]) / (b[0] - a[0]), m = [-80, a[1] + (b[1] - a[1]) * k];
        const p0 = r.pts[0], p1 = r.pts[1], l0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ext = [p0[0] - (p1[0] - p0[0]) / l0 * 14, p0[1] - (p1[1] - p0[1]) / l0 * 14];
        DATA.roads.push({ t: 'crossing', w: 4, pts: [ext, ...r.pts.slice(0, i), m] }); r.pts = [m, ...r.pts.slice(i)]; }
      r.t = 'plaza'; r.w = 9;
    }
    DATA.roads = DATA.roads.filter(r => !(r.t === 'service' && r.pts.length === 2 && Math.hypot(r.pts[0][0] + 54, r.pts[0][1] - 30) < 2));   // a driveway stub OSM has that isn't there
  }
  for (const r of DATA.roads) if (ROAD[r.t]) (byRoad[r.t] ||= []).push(ribbon(r.pts, r.w, ROAD[r.t][1]));
  for (const k in byRoad) {
    const geo = mergeGeometries(byRoad[k]);
    if (k === 'plaza') { const P = geo.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i); uv[i * 2 + 1] = P.getZ(i); } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    const m = new THREE.Mesh(geo, k === 'plaza' ? pavingMat() : flat(ROAD[k][0])); m.receiveShadow = true; scene.add(m);   // the walk through the campus is paved like the square
  }

  // zebra crossings where a footway or cycle path meets a street (white bars along the traffic, side by side across the road)
  const CAR = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified']), WALK = new Set(['footway', 'cycleway', 'path', 'pedestrian', 'crossing']);
  const zebra = [], seenZ = [];
  const segX = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], den = r[0] * q[1] - r[1] * q[0]; if (Math.abs(den) < 1e-9) return null;
    const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null; };
  for (const road of DATA.roads) if (CAR.has(road.t)) for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1], b = road.pts[i]; if (Math.max(Math.abs(a[0]), Math.abs(a[1])) > 260) continue;
    for (const w of DATA.roads) if (WALK.has(w.t)) for (let j = 1; j < w.pts.length; j++) {
      const P = segX(a, b, w.pts[j - 1], w.pts[j]); if (!P || seenZ.some(([x, z]) => Math.hypot(x - P[0], z - P[1]) < 8)) continue;
      seenZ.push(P); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
      for (let k = -road.w / 2 + 0.5; k <= road.w / 2 - 0.4; k += 1.0) {
        const g = new THREE.PlaneGeometry(0.5, 3.0); g.rotateX(-Math.PI / 2); g.rotateY(-Math.atan2(d[0], d[1]) + Math.PI); g.translate(P[0] + n[0] * k, 0.095, P[1] + n[1] * k); g.deleteAttribute('uv'); zebra.push(g);
      }
    }
  }
  if (zebra.length) { const zm = new THREE.Mesh(mergeGeometries(zebra), new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.6 })); zm.receiveShadow = true; scene.add(zm); }

  // buildings: campus ones stay separate (to pick and label), the rest merge into one mesh
  const others = [], houseWalls = [], houseRoofs = [];
  const box = new THREE.Box3();
  if (VAS) walls.push(libFootprint(), omegaFootprint());
  for (const b of DATA.buildings) {
    if (b.id === '95150996') b.pts = trimU(b.pts);
    if (b.id === '1091932415') b.pts = trimR(b.pts);
    const g = new THREE.ExtrudeGeometry(shapeOf(b.pts), { depth: b.h, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    walls.push(b.pts);
    if (b.campus) {
      const cg = campusGeometry(b, inPoly);
      const mg = mergeGeometries(cg.geos, true); cg.mats[0] = MAT.campusRoof;
      const m = new THREE.Mesh(mg, cg.mats); b._mats = cg.mats;
      m.castShadow = m.receiveShadow = true; m.userData = b; scene.add(m); pickables.push(m);
            g.computeBoundingBox(); box.union(g.boundingBox);
      const c = new THREE.Vector3(); g.boundingBox.getCenter(c);
      // put the label over the footprint's area-weighted centre, just above the roof
      const cen = centroid(b.pts);
      if (b.id !== '219830779') labels.push({ el: addLabel(b.label, b.label.length <= 5 ? 'big' : '', b), pos: new THREE.Vector3(cen[0], b.h + 3, cen[1]) });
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
  if (!VAS) addEskilstuna(scene, DATA, { inPoly });
  if (VAS) for (const L of addCampus(scene, DATA, { inPoly, rnd })) labels.push({ el: addLabel(L.text, ''), pos: L.pos });
  box.getCenter(CAMPUS_CENTER); CAMPUS_CENTER.y = 0;

  // bus stops (one label per name)
  const seen = new Set();
  for (const s of DATA.stops) { if (seen.has(s.name)) continue; seen.add(s.name);
    labels.push({ el: addLabel(s.name, 'stop'), pos: new THREE.Vector3(s.p[0], 4, s.p[1]) }); }

  // the free MDU bus between the campuses: its stop, and the walk from it to the main entrance
  {
    const B = VAS
      ? { stop: [-127.0, -104.1], to: 'Eskilstuna', bus: [-120.6, -106.3, -0.324, -0.947],
          routes: [{ name: 'T/U north', path: [[-127.0, -104.1], [-99.9, -113.5], [-82.9, -68.6], [-67.3, -58.4], [-58.7, -52.5]] },
                   { name: 'T/U main', path: [[-127.0, -104.1], [-86.5, 21.5], [-91, 25], [-64, 13], [-45, -2], [-33, -24], [-31.5, -35.6]] }] }
      : { stop: [19.5, 126.3], to: 'Västerås', bus: [15.6, 132.1, -0.848, -0.53],
          routes: [{ name: 'Drottninggatan', path: [[19.5, 126.3], [14, 125], [-17, 106], [-53, 83], [-72, 72], [-73, 67], [-67, 56], [-69, 41.5], [-71.2, 36.3]] },
                   { name: 'Main entrance', path: [[19.5, 126.3], [14, 125], [-17, 106], [-53, 83], [-72, 72], [-73, 67], [-28, -6], [-37, -14], [-45, -24], [-55.2, -29.2], [-76, -43]] }] };
    B.path = B.routes[0].path;
    const walkMin = P => { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return Math.max(1, Math.round(l / 80)); };
    const mins = Math.min(...B.routes.map(r => walkMin(r.path)));
    const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#9aa0a4', metalness: 0.6, roughness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 8), steel); pole.position.y = 1.6; g.add(pole);
    const c = document.createElement('canvas'); c.width = 256; c.height = 320; const x = c.getContext('2d');
    x.fillStyle = '#1d4f91'; x.fillRect(0, 0, 256, 320); x.fillStyle = '#fff'; x.font = '900 70px Arial'; x.textAlign = 'center'; x.fillText('MDU', 128, 110);
    x.font = '700 44px Arial'; x.fillText('bussen', 128, 170); x.font = '28px Arial'; x.fillText('→ ' + B.to, 128, 240); x.fillStyle = '#e8622c'; x.fillRect(0, 285, 256, 35);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const fm = new THREE.MeshStandardMaterial({ map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.35 }), sm = new THREE.MeshStandardMaterial({ color: '#1d4f91' });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.06), [sm, sm, sm, sm, fm, fm]); sign.position.set(0, 3.0, 0); g.add(sign);
    // a soft glowing ring on the ground so the stop is easy to spot from above
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.8, 40), new THREE.MeshBasicMaterial({ color: '#e8622c', transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.14; g.add(ring);
    const a = B.path[0], b2 = B.path[1]; g.position.set(B.stop[0], 0, B.stop[1]); g.rotation.y = Math.atan2(b2[0] - a[0], b2[1] - a[1]) + Math.PI / 2;
    scene.add(g);
    // the bus itself, waiting at the stop
    { const [bx, bz, ux, uz] = B.bus, bus = mduBus(); bus.position.set(bx, 0, bz); bus.rotation.y = -Math.atan2(uz, ux); scene.add(bus); walls.push([[bx + ux * 7 - uz * 1.4, bz + uz * 7 + ux * 1.4], [bx - ux * 7 - uz * 1.4, bz - uz * 7 + ux * 1.4], [bx - ux * 7 + uz * 1.4, bz - uz * 7 - ux * 1.4], [bx + ux * 7 + uz * 1.4, bz + uz * 7 - ux * 1.4]]); }
    // dotted walking routes to the nearest entrances, a green entrance marker at the end of each
    const dot = new THREE.CircleGeometry(0.55, 14); dot.rotateX(-Math.PI / 2);
    const dm = new THREE.MeshBasicMaterial({ color: '#e8622c' }), M = new THREE.Matrix4();
    for (const R of B.routes) {
      const pts = [];
      for (let i = 1; i < R.path.length; i++) { const p = R.path[i - 1], q = R.path[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let d = 0; d < l; d += 2.6) pts.push([p[0] + (q[0] - p[0]) * d / l, p[1] + (q[1] - p[1]) * d / l]); }
      const dots = new THREE.InstancedMesh(dot, dm, pts.length);
      pts.forEach(([px, pz], i) => { M.makeTranslation(px, 0.13, pz); dots.setMatrixAt(i, M); }); scene.add(dots);
      const [ex, ez] = R.path[R.path.length - 1];
      const em = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: '#1f8a4c', emissive: '#1f8a4c', emissiveIntensity: 0.4 })); em.position.set(ex, 3.4, ez); scene.add(em);
      const er = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 32), new THREE.MeshBasicMaterial({ color: '#1f8a4c', side: THREE.DoubleSide })); er.rotation.x = -Math.PI / 2; er.position.set(ex, 0.14, ez); scene.add(er);
      labels.push({ el: addLabel(`🚪 ${R.name} · ${walkMin(R.path)} min`, 'ent'), pos: new THREE.Vector3(ex, 4.6, ez) });
    }
    labels.push({ el: addLabel(`🚌 MDU bus → ${B.to}`, 'big'), pos: new THREE.Vector3(B.bus[0], 6.2, B.bus[1]) });
    labels.push({ el: addLabel(`${mins} min walk to campus`, 'stop mdu'), pos: new THREE.Vector3(B.stop[0], 3.6, B.stop[1]) });
  }

  // trees: decoration only, scattered in parks and along the campus grounds (OSM has no trees here)
  // winter trees (bare, as in the December photos): a trunk and two levels of branches, merged into one shape and instanced
  const parts = []; let ts = 5; const tr = () => (ts = (ts * 16807) % 2147483647) / 2147483647;
  const limb = (x0, y0, z0, x1, y1, z1, r0, r1) => {
    const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), c = new THREE.CylinderGeometry(r1, r0, L, 5, 1, true); c.translate(0, L / 2, 0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize()));
    c.translate(x0, y0, z0); parts.push(c.toNonIndexed());
  };
  limb(0, 0, 0, 0, 5.2, 0, 0.22, 0.1);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + tr(), y = 2.2 + tr() * 2.6, len = 1.6 + tr() * 1.6, up = 1.4 + tr() * 1.5;
    const ex = Math.cos(a) * len, ez = Math.sin(a) * len, ey = y + up; limb(0, y, 0, ex, ey, ez, 0.08, 0.04);
    for (let k = 0; k < 2; k++) { const b2 = a + (k ? 0.6 : -0.6); limb(ex, ey, ez, ex + Math.cos(b2) * 1.1, ey + 0.9 + tr() * 0.6, ez + Math.sin(b2) * 1.1, 0.04, 0.015); }
  }
  const treeG = mergeGeometries(parts);
  const NO_TREES = [[15.6, 132.1, 9], [-120.6, -106.3, 12], [-77, 24, 5], [-22, -38, 13], [-38, -38, 15], [-2, 40, 13], [8, -18, 10], [4, 74, 14]];    // entrances, bridge foot, Omega
  const spots = [];
  for (const a of DATA.areas) if (a.k === 'park' || a.k === 'campus') {
    const xs = a.pts.map(p => p[0]), zs = a.pts.map(p => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const n = Math.min(160, Math.round((x1 - x0) * (z1 - z0) / (a.k === 'park' ? 140 : 420)));
    for (let i = 0; i < n * 3 && spots.length < 900; i++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
      if (!inPoly(x, z, a.pts) || blocked(x, z, 4) || NO_TREES.some(([p, q, r]) => Math.hypot(x - p, z - q) < r)) continue;
      spots.push([x, z, 0.8 + rnd() * 0.5]);
    }
  }
  for (const [x, z] of spots) OBST.push([x, z, 1.2]);
  const trunks = new THREE.InstancedMesh(treeG, new THREE.MeshStandardMaterial({ color: '#5a5048', roughness: 1 }), spots.length);
  const crowns = new THREE.Group();
  const M = new THREE.Matrix4();
  spots.forEach(([x, z, s], i) => { M.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(s, s, s)); trunks.setMatrixAt(i, M); });
  // summer: full green crowns round the branches
  const cg = []; for (const [cx, cy, cz, r] of [[0, 6.2, 0, 2.6], [1.3, 5.4, 0.6, 1.9], [-1.2, 5.6, -0.7, 2.0], [0.3, 7.6, -0.2, 1.8]]) { const ic = new THREE.IcosahedronGeometry(r, 1); ic.translate(cx, cy, cz); cg.push(ic.index ? ic.toNonIndexed() : ic); }
  const crownM = new THREE.InstancedMesh(mergeGeometries(cg), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true }), spots.length);
  const cc = new THREE.Color();
  spots.forEach(([x, z, s], i) => { trunks.getMatrixAt(i, M); crownM.setMatrixAt(i, M); cc.setHSL(0.24 + rnd() * 0.06, 0.45 + rnd() * 0.15, 0.27 + rnd() * 0.08); crownM.setColorAt(i, cc); });
  crownM.castShadow = crownM.receiveShadow = true; if (!VAS) crowns.add(crownM);   // Västerås keeps its bare trees, as in the photos
  trunks.castShadow = crowns.castShadow = true; scene.add(trunks, crowns);

  // street lamps with flat disc heads along the campus walks and the square
  const poleM = new THREE.MeshStandardMaterial({ color: '#b9bec2', metalness: 0.6, roughness: 0.4 });
  const headM = new THREE.MeshStandardMaterial({ color: '#d9dcdf', emissive: '#ffd59a', emissiveIntensity: 0.1 });
  const lampAt = [];
  for (const r of DATA.roads) if (['footway', 'pedestrian', 'plaza'].includes(r.t)) for (let i = 1; i < r.pts.length; i++) {
    const [a, b] = [r.pts[i - 1], r.pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 8; d < L; d += 22) { const x = a[0] + (b[0] - a[0]) * d / L + 2, z = a[1] + (b[1] - a[1]) * d / L + 1; if (Math.abs(x) < 160 && Math.abs(z) < 200 && !blocked(x, z, 1.5) && !lampAt.some(([p, q]) => Math.hypot(p - x, q - z) < 14)) lampAt.push([x, z]); }
  }
  for (const [x, z] of lampAt.slice(0, 120)) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.6, 6), poleM); p.position.set(x, 2.3, z); scene.add(p);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.15, 0.22, 16), headM.clone()); h.position.set(x, 4.7, z); scene.add(h); LAMPS.push(h); OBST.push([x, z, 0.4]);
  }
  setTime(timeOfDay);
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
  a.hidden = !(SHOW_NAV && b.nav); if (SHOW_NAV && b.nav) a.href = NAV_URL + '#map';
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
  help.classList.remove('fade'); clearTimeout(setHelp.t); if (MOBILE) setHelp.t = setTimeout(() => help.classList.add('fade'), 6000);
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
    if (guide) { guide.start(camera, lookAt); if (MOBILE) setTimeout(() => help.classList.add('fade'), 50); }
  } else {
    if (guide) guide.stop();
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
let guide = null, guideFree = () => true;
// turn the walking camera towards a point (smoothly when k is given)
function lookAt(x, z, k) {
  const want = Math.atan2(-(x - camera.position.x), -(z - camera.position.z));
  if (k == null) yaw = want; else { let d = want - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * k; }
  pitch += (0.02 - pitch) * (k == null ? 1 : k); applyLook();
}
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
    if (hovered) hovered.material = hovered.userData._mats;
    hovered = m || null; if (hovered) hovered.material = [MAT.hover, ...hovered.userData._mats.slice(1)];
    canvas.style.cursor = hovered ? 'pointer' : '';
  }
});

function report() {
  const p = camera.position;
  const body = `What is wrong or missing?\n\n\n(Position: ${p.x.toFixed(0)}, ${p.z.toFixed(0)} · ${mode} mode)`;
  location.href = `mailto:${REPORT_MAIL}?subject=${encodeURIComponent('MDU Campus 3D: report')}&body=${encodeURIComponent(body)}`;
}
document.getElementById('report').onclick = report;
document.getElementById('mTime').onclick = () => setTime(timeOfDay === 'day' ? 'eve' : 'day');
window.__setTime = setTime;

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
const VIDEO = new URLSearchParams(location.search).has('video');   // for filming: no UI, frames drawn on request
if (VIDEO) document.body.classList.add('video');
function loop() {
  if (VIDEO && window.__pause) return requestAnimationFrame(loop);
  const dt = Math.min(window.__fast ? 0.4 : 0.05, clock.getDelta());   // __fast: only for automated previews
  if (mode === 'fly') orbit.update();
  else {
    const moved = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.ArrowUp || keys.ArrowDown || keys.ArrowLeft || keys.ArrowRight || stick.x || stick.y;
    if (guide && guide.touring && moved) guide.cancel();
    if (!(guide && guide.touring)) walkStep(dt);
    if (guide) guide.update(dt, camera, lookAt, clock.elapsedTime, guideFree);
  }
  renderer.render(scene, camera);
  placeLabels();
  requestAnimationFrame(loop);
}

build().then(() => {
  if (VAS) {
    const water = DATA.areas.filter(a => a.k === 'water');
    const free = (x, z, r = 0.55) => !insideBuilding(x, z, r) && !OBST.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + r) && !water.some(a => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([ox, oz]) => inPoly(x + ox * (r + 0.6), z + oz * (r + 0.6), a.pts)));
    guide = createGuide(scene, (x, z) => free(x, z, 0.7)); guideFree = (x, z) => free(x, z, 0.5);
  }
  resize(); setMode('fly'); loop();
  document.getElementById('loading').classList.add('done');
}).catch(err => {
  document.getElementById('loading').textContent = 'Could not load the campus: ' + err.message;
  console.error(err);
});
window.__campus = { scene, camera, orbit, setMode, showCard, get mode() { return mode; } };
window.__shot = (p, t, fov = 55) => { camera.fov = fov; camera.position.set(...p); camera.lookAt(...t); camera.updateProjectionMatrix(); renderer.render(scene, camera); return canvas.toDataURL('image/jpeg', 0.92); };
