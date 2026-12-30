// Campus Eskilstuna: details from photos of the building by the river (Eskilstunaån) at Hamngatan.
// Frame: E is the east corner of the building by the roundabout; U runs along the river-side facade to the north-west,
// V points into the building (south-west). Building h (podium) comes from OSM; the stepped upper floors are added here.
import * as THREE from 'three';
import { logoCanvas, glow, mat, box, shade, WARM_GLASS, bench, facadeMat, totem } from './campus.js?v=202612300201';

const E = [-42, -13], U = [-0.83, -0.56], V = [-0.56, 0.83];
const W = (t, v) => [E[0] + U[0] * t + V[0] * v, E[1] + U[1] * t + V[1] * v];
const RY = Math.atan2(U[0], U[1]) - Math.PI / 2;          // a group's local x runs along U, local z along -V (towards the river)

function frameGroup() { const g = new THREE.Group(); g.position.set(E[0], 0, E[1]); g.rotation.y = RY; return g; }
// local (t, y, -v) inside a frame group
const L = (g, w, h, d, m, t, y, v) => box(w, h, d, m, t, y, -v, g);

// a box whose UVs are in metres (so the facade textures keep their scale), v starting at height y0
function meterBox(w, h, d, y0, m) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k, [fw, fh] = dims[f]; uv.setXY(i, uv.getX(i) * fw, f === 2 || f === 3 ? uv.getY(i) * fh : y0 + uv.getY(i) * fh); }
  return new THREE.Mesh(g, m);
}

function upperFloors(scene, h0) {
  const g = frameGroup(), chk = facadeMat('checker'), roof = mat('#6a6e70'), white = mat('#f4f4f2');
  const add = (t0, t1, v0, v1, y0, y1, m) => { const ms = meterBox(t1 - t0, y1 - y0, v1 - v0, y0, m); ms.position.set((t0 + t1) / 2, (y0 + y1) / 2, -(v0 + v1) / 2); ms.castShadow = ms.receiveShadow = true; g.add(ms); return ms; };
  // a recessed, fully glazed floor on top of the podium (the bright band in the photos)
  const band = WARM_GLASS();
  add(48, 108, -1, 27, h0, h0 + 4, [band, band, roof, roof, band, band]);
  for (let t = 48; t <= 108; t += 2.4) L(g, 0.1, 4, 0.1, mat('#2c3134'), t, h0 + 2, -1.1);
  // the big upper block cantilevering out over the band, and a stepped-back top tier
  add(42, 112, -6, 30, h0 + 4, h0 + 17, [chk, chk, roof, roof, chk, chk]);
  L(g, 70.4, 0.35, 36.4, white, 77, h0 + 4, 12);                                           // white soffit edge
  add(56, 104, 4, 24, h0 + 17, h0 + 24, [chk, chk, roof, roof, chk, chk]);
  for (const t of [70, 78, 86]) L(g, 4.5, 2.4, 4.5, mat('#c9ccce', { metalness: 0.4 }), t, h0 + 25.2, 14);
  // the wide white stair climbing the river facade from the entrance up to the glazed floor, then running along it
  const run = 44, rise = h0, len = Math.hypot(run, rise), ang = Math.atan2(rise, run), t0 = 54;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(len, 0.8, 4.2), white); slab.position.set(t0 + run / 2, rise / 2, 5.6); slab.rotation.z = ang; slab.castShadow = true; g.add(slab);
  const para = new THREE.Mesh(new THREE.BoxGeometry(len, 1.6, 0.35), white); para.position.set(t0 + run / 2, rise / 2 + 1.1, 7.6); para.rotation.z = ang; para.castShadow = true; g.add(para);
  const under = new THREE.Mesh(new THREE.BoxGeometry(len, 1.6, 0.3), mat('#e6e6e3')); under.position.set(t0 + run / 2, rise / 2 - 1.0, 7.6); under.rotation.z = ang; g.add(under);
  L(g, 112 - t0 - run, 0.8, 4.2, white, (t0 + run + 112) / 2, rise, -5.6);
  L(g, 112 - t0 - run, 1.6, 0.35, white, (t0 + run + 112) / 2, rise + 1.1, -7.6);
  scene.add(shade(g));
}

function entrance(scene) {
  const g = frameGroup();
  // two storeys of glass between the old hall and the new block, the stacked wordmark on the glass
  const gl = WARM_GLASS(), dark = mat('#2c3134');
  L(g, 14, 9, 0.3, gl, 45, 4.5, -4.4);
  for (let i = 0; i <= 7; i++) L(g, 0.12, 9, 0.2, dark, 38 + i * 2, 4.5, -4.6);
  L(g, 14, 0.15, 0.2, dark, 45, 4.4, -4.6);  L(g, 14.6, 0.4, 2.4, dark, 45, 9.1, -3.6);
  for (const sd of [38, 52]) L(g, 0.4, 9, 2.2, mat('#f3f3f1'), sd, 4.5, -3.4);
  const tex = new THREE.CanvasTexture(logoCanvas(1024, 512, null, '#d9442f')); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const lg = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), glow(new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.3 }), 0.3, 1.3));
  lg.position.set(44, 6.2, 4.75); g.add(lg);
  L(g, 4.5, 2.8, 0.25, mat('#3d4744', { metalness: 0.3 }), 47, 1.4, -4.7);        // revolving door / doors
  totem(g, ['Campus Eskilstuna', 'Studenttorget', 'Biblioteket', 'Restaurang'], 50.5, 8);
  scene.add(shade(g));
}

// the quay between the building and the river: tall orange poles strung with lights, orange planters,
// the orange frame, a black pergola over picnic tables, glass-roofed bike shelters, a railing along the water
function quay(scene, DATA, inPoly) {
  const water = DATA.areas.filter(a => a.k === 'water');
  const wet = (x, z, r = 1.5) => water.some(a => inPoly(x, z, a.pts) || inPoly(x + r, z, a.pts) || inPoly(x - r, z, a.pts) || inPoly(x, z + r, a.pts) || inPoly(x, z - r, a.pts));
  const orange = mat('#e8762c', { roughness: 0.6 }), steel = mat('#2e3337', { metalness: 0.5 });
  let sd = 4; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const CAR = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service']);
  const onRoad = (x, z) => DATA.roads.some(rd => CAR.has(rd.t) && rd.pts.some((p, i) => { if (!i) return false; const a = rd.pts[i - 1], dx = p[0] - a[0], dz = p[1] - a[1], L2 = dx * dx + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < rd.w / 2 + 1.5; }));
  const poles = [];
  for (let t = -8; t < 110; t += 9) for (let v = -8; v > -45; v -= 8) {
    const tt = t + r() * 4, vv = v - r() * 3, [x, z] = W(tt, vv); if (wet(x, z, 2) || onRoad(x, z) || (tt > 50 && tt < 66 && vv < -30)) continue;
    const h = 7 + r() * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, h, 8), orange); p.position.set(x, h / 2, z); p.castShadow = true; scene.add(p); poles.push([x, z, h]);
  }
  // string lights between neighbouring poles
  const wire = new THREE.LineBasicMaterial({ color: '#3a3a3a' }), pts = [];
  for (const [x, z, h] of poles) { const n = poles.filter(q => q !== undefined && Math.hypot(q[0] - x, q[1] - z) < 9 && (q[0] > x)); for (const q of n.slice(0, 1)) pts.push(new THREE.Vector3(x, h - 0.3, z), new THREE.Vector3(q[0], q[2] - 0.3, q[1])); }
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), wire));
  // big orange planters
  for (const [t, v] of [[30, -6], [62, -7], [95, -6], [8, -22], [74, -30]]) {
    const [x, z] = W(t, v); if (wet(x, z)) continue;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.8, 1.2, 18), orange); pot.position.set(x, 0.6, z); scene.add(pot);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), mat('#5f7d3d')); bush.position.set(x, 1.5, z); bush.scale.y = 0.6; scene.add(bush);
  }
  // the orange frame
  { const [x, z] = W(40, -30); const g = new THREE.Group(); box(4.2, 0.3, 0.3, orange, 0, 3.4, 0, g); box(4.2, 0.3, 0.3, orange, 0, 0.6, 0, g); box(0.3, 3.1, 0.3, orange, -2, 2, 0, g); box(0.3, 3.1, 0.3, orange, 2, 2, 0, g);
    box(0.25, 0.5, 0.25, orange, -1.5, 0.25, 0, g); box(0.25, 0.5, 0.25, orange, 1.5, 0.25, 0, g); g.position.set(x, 0, z); g.rotation.y = RY; scene.add(shade(g)); }
  // pergola over tables on a low concrete deck
  { const g = frameGroup(), [t0, v0] = [55, -36];
    L(g, 16, 0.6, 9, mat('#b9b8b2'), t0, 0.3, v0);
    for (const dt of [-7.5, -2.5, 2.5, 7.5]) for (const dv of [-4, 4]) L(g, 0.15, 3.2, 0.15, steel, t0 + dt, 2.2, v0 + dv);
    for (const dv of [-4, 4]) L(g, 15.5, 0.15, 0.15, steel, t0, 3.8, v0 + dv);
    for (const dt of [-7.5, -2.5, 2.5, 7.5]) L(g, 0.15, 0.15, 8.2, steel, t0 + dt, 3.8, v0);
    const wood = mat('#a5774a');
    for (const dt of [-5, 0, 5]) for (const dv of [-2, 2]) { L(g, 1.8, 0.06, 0.8, wood, t0 + dt, 1.35, v0 + dv); L(g, 1.8, 0.05, 0.3, wood, t0 + dt, 1.05, v0 + dv + 0.6); L(g, 1.8, 0.05, 0.3, wood, t0 + dt, 1.05, v0 + dv - 0.6); }
    scene.add(shade(g)); }
  // glass-roofed bike shelters near the east end
  for (const [t, v] of [[-4, -38], [6, -40]]) { const [x, z] = W(t, v); if (wet(x, z)) continue; const g = new THREE.Group();
    for (const dx of [-3, 0, 3]) box(0.12, 2.3, 0.12, mat('#f1f1ef'), dx, 1.15, 0, g);
    const rf = box(7, 0.08, 2.8, new THREE.MeshStandardMaterial({ color: '#cfe0e4', transparent: true, opacity: 0.5 }), 0, 2.4, 0, g); rf.rotation.x = 0.15;
    g.position.set(x, 0, z); g.rotation.y = RY; scene.add(shade(g)); }
  // wooden loungers and benches along the quay
  for (const t of [20, 30, 85, 100]) { const [x, z] = W(t, -40); if (!wet(x, z, 1)) bench(scene, x, z, RY + Math.PI); }
  // railing along the water's edge (the nearby river bank only)
  const rail = mat('#1f2326', { metalness: 0.5 });
  for (const a of water) { const P = a.pts;
    for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (Math.hypot(mx + 60, mz + 60) > 110 || l < 0.5 || l > 60) continue;
      const ry = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      const top = new THREE.Mesh(new THREE.BoxGeometry(l, 0.05, 0.05), rail); top.position.set(mx, 1.05, mz); top.rotation.y = ry; scene.add(top);
      for (let k = 0; k <= l; k += 1.6) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.05, 0.04), rail); s.position.set(p[0] + (q[0] - p[0]) * k / l, 0.52, p[1] + (q[1] - p[1]) * k / l); scene.add(s); }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(l, 1.4, 0.6), mat('#9c9b95')); wall.position.set(mx, -0.6, mz); wall.rotation.y = ry; scene.add(wall);
    } }
}

function paving(scene) {
  // pale stone paving over the whole quay (as in the photos), under the roads
  const P = [W(-25, 2), W(120, 2), W(120, -55), W(-25, -55)];
  const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2); g.translate(0, 0.025, 0);
  const pos = g.attributes.position, uv = new Float32Array(pos.count * 2); for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / 3; uv[i * 2 + 1] = pos.getZ(i) / 3; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#b9b9b5'; x.fillRect(0, 0, 128, 128);
  let sd = 2; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { x.fillStyle = `hsl(40,4%,${66 + r() * 8}%)`; x.fillRect(i * 32 + 1, j * 16 + 1, 30, 14); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(g, mat('#ffffff', { map: t, roughness: 0.8 })); m.receiveShadow = true; scene.add(m);
}

// the side entrance on Drottninggatan, at the west end of the old white hall: glass doors under a dark canopy
function sideEntrance(scene) {
  const g = new THREE.Group(), dark = mat('#2c3134'), fr = mat('#3d4a46', { metalness: 0.5 });
  const dg = new THREE.MeshStandardMaterial({ color: '#cfe0e3', roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.35, depthWrite: false });
  box(4.2, 3.0, 0.5, glow(mat('#f2dcb5', { emissive: '#ffd59a', emissiveIntensity: 0.35 }), 0.35, 1.2), 0, 1.5, -0.2, g);   // the lit lobby behind the doors
  box(3.6, 2.6, 0.06, dg, 0, 1.3, 0.12, g);
  for (const dx of [-1.8, 0, 1.8]) box(0.14, 2.6, 0.2, fr, dx, 1.3, 0.14, g);
  box(3.8, 0.14, 0.14, fr, 0, 2.6, 0.12, g);
  box(4.6, 0.22, 1.8, dark, 0, 3.1, 0.9, g);
  box(0.12, 1.15, 0.12, mat('#8b9094', { metalness: 0.6 }), 2.4, 0.58, 0.5, g);
  box(0.16, 0.24, 0.07, mat('#1d2124'), 2.4, 1.25, 0.54, g);
  g.position.set(-72.35, 0, 35.45); g.rotation.y = Math.atan2(0.855, 0.52);
  scene.add(shade(g));
}

export function addEskilstuna(scene, DATA, { inPoly }) {
  sideEntrance(scene);
  const B = DATA.buildings.find(b => b.id === '1230822775');
  paving(scene);
  if (B) { upperFloors(scene, B.h); entrance(scene); }
  quay(scene, DATA, inPoly);
  return [];
}
