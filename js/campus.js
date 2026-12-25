// Hand-made details for the MDU Västerås campus, from photos taken on site (Dec 2026).
// Coordinates: metres east (x) and south (z) of the OSM export centre, same as data/vasteras.json.
import * as THREE from 'three';

// the campus streets run at about 67° in this frame (Vasagatan, Gurksaltargatan)
const GRID = THREE.MathUtils.degToRad(67);
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });

// colour of a wall point, by building and position (what the photos show)
export function wallColor(b, x, z) {
  switch (b.id) {
    case '95150996':                                   // U and T
      if (x < -45) return '#a8553f';                   // T: red brick, along Vasagatan
      if (x > 2) return '#d4683f';                     // U east wing by the bridge: orange render
      return '#f2f0ea';                                // U main front on the square: white
    case '1091932415':                                 // R and Södra huset
      return z > 112 ? '#f4f4f1' : '#efe5cf';          // Södra huset white, R cream render
    case '92201504': return '#b5634c';                 // Kårhuset: old brick
  }
  return null;
}

// residential blocks around the campus: yellow render with red tiled roofs
export const isHouse = b => !b.campus && b.pts.length <= 10 && b.area < 2600;

export function gableRoof(b, wallH) {
  // oriented rectangle around the footprint, ridge along its long side
  const P = b.pts; let best = null;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], c = P[(i + 1) % P.length], ang = Math.atan2(c[1] - a[1], c[0] - a[0]);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of P) { const u = x * ca + z * sa, v = -x * sa + z * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ang, u0, u1, v0, v1 };
  }
  let { ang, u0, u1, v0, v1 } = best;
  if (v1 - v0 > u1 - u0) { ang += Math.PI / 2; [u0, u1, v0, v1] = [v0, v1, -u1, -u0]; }
  const L = u1 - u0, W = v1 - v0, H = Math.min(4.5, W * 0.35), o = 0.4;
  const s = new THREE.Shape([new THREE.Vector2(-W / 2 - o, 0), new THREE.Vector2(W / 2 + o, 0), new THREE.Vector2(0, H)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: L + 2 * o, bevelEnabled: false });
  g.translate(0, 0, -(L + 2 * o) / 2); g.rotateY(Math.PI / 2);          // ridge along local x
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  const cx = cu * Math.cos(ang) - cv * Math.sin(ang), cz = cu * Math.sin(ang) + cv * Math.cos(ang);
  g.rotateY(-ang); g.translate(cx, wallH, cz);
  return g;
}

function placeOnGrid(obj, x, z, extra = 0) { obj.position.set(x, 0, z); obj.rotation.y = -GRID + extra; return obj; }

// ---- the University Library (Rosenhill): it fills the south-west corner of the U footprint ----
const LIB = { c: [-66, -16], th: 0.412, u0: -16, u1: 17.5, v0: -16, v1: 16.5 };
const LU = [Math.cos(LIB.th), -Math.sin(LIB.th)], LV = [Math.sin(LIB.th), Math.cos(LIB.th)];
const libW = (u, v) => [LIB.c[0] + u * LU[0] + v * LV[0], LIB.c[1] + u * LU[1] + v * LV[1]];
const libL = (x, z) => { const dx = x - LIB.c[0], dz = z - LIB.c[1]; return [dx * LU[0] + dz * LU[1], dx * LV[0] + dz * LV[1]]; };
// U's outline minus the library corner (so the two don't overlap)
export function trimU(pts) {
  return pts.filter(([x, z]) => { const [u, v] = libL(x, z); return !(u > LIB.u0 - 1 && u < LIB.u1 + 1 && v > LIB.v0 - 1 && v < LIB.v1 + 1); });
}
export const libFootprint = () => [libW(LIB.u0, LIB.v0), libW(LIB.u1, LIB.v0), libW(LIB.u1, LIB.v1), libW(LIB.u0, LIB.v1)];

const WOOD = () => mat('#b36a35', { roughness: 0.6 });
const WARM_GLASS = () => new THREE.MeshStandardMaterial({ color: '#fff0d2', emissive: '#c98a3a', emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.15 });
const shade = g => { g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g; };
const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };

function library(scene) {
  const g = new THREE.Group();
  const W = LIB.u1 - LIB.u0, D = LIB.v1 - LIB.v0, H = 15.5;
  const wood = WOOD(), slat = mat('#b06b38', { roughness: 0.7 }), stone = mat('#aeb0ad'), glass = WARM_GLASS(), frame = mat('#3b2a1e');
  box(W, 1.1, D, stone, 0, 0.55, 0, g);                                  // granite plinth
  box(W - 1.6, H - 1.1, D - 1.6, glass, 0, 1.1 + (H - 1.1) / 2, 0, g);    // glass body
  // facade: broad timber pilasters standing proud of the glass, slatted sun shelves between them, thin mullions
  const sides = [[W, D / 2, 0], [W, -D / 2, Math.PI], [D, W / 2, Math.PI / 2], [D, -W / 2, -Math.PI / 2]];
  for (const [len, off, rot] of sides) {
    const f = new THREE.Group(); f.rotation.y = rot;
    const n = 5, step = len / n;
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + i * step;
      box(2.3, H - 1.1, 1.3, wood, x, 1.1 + (H - 1.1) / 2, off - 0.1, f);
      box(2.5, 1.1, 1.5, stone, x, 0.55, off - 0.1, f);
      if (i < n) {
        for (const y of [5.2, 9.6, 13.2]) {                               // sun shelves of slats
          for (let k = 0; k < 6; k++) box(step - 2.3, 0.12, 0.14, slat, x + step / 2, y, off + 0.2 + k * 0.26, f);
          box(step - 2.3, 0.2, 0.2, frame, x + step / 2, y - 0.1, off + 1.6, f);
        }
        for (let k = 1; k < 3; k++) box(0.12, H - 2, 0.12, frame, x + k * step / 3, H / 2 + 0.5, off - 0.75, f);
      }
    }
    g.add(f);
  }
  // the wide, thin roof with an open slatted soffit
  const R = 4.2;
  box(W + 2 * R, 0.55, D + 2 * R, wood, 0, H + 0.9, 0, g);
  for (let i = 0; i <= 40; i++) box(0.18, 0.35, D + 2 * R - 0.4, slat, -W / 2 - R + 0.2 + i * (W + 2 * R - 0.4) / 40, H + 0.45, 0, g);
  box(W + 2 * R + 0.4, 0.3, 0.5, frame, 0, H + 1.05, D / 2 + R, g); box(W + 2 * R + 0.4, 0.3, 0.5, frame, 0, H + 1.05, -D / 2 - R, g);

  // the "Hus T/U" lobby east of the library: two storeys of glass under a flat dark roof
  const lob = new THREE.Group(); const LW = 12, LD = 15, LH = 8.5, lx = W / 2 + LW / 2, lz = -D / 2 + LD / 2 + 1;
  box(LW, LH, LD, glass, lx, LH / 2, lz, lob);
  box(LW + 0.8, 0.6, LD + 0.8, mat('#2f3438'), lx, LH + 0.3, lz, lob);
  for (let i = 0; i <= 6; i++) box(0.12, LH, 0.12, mat('#2f3438'), lx - LW / 2 + i * LW / 6, LH / 2, lz + LD / 2 + 0.05, lob);
  box(LW, 0.15, 0.15, mat('#2f3438'), lx, 4.2, lz + LD / 2 + 0.05, lob);
  // entrance portal: two heavy dark timber posts on steel feet, a deep beam with a dark fascia, a timber canopy back to the glass
  const post = mat('#4a3426', { roughness: 0.8 }), steel = mat('#8b9094', { metalness: 0.5 }), fascia = mat('#2c3034');
  const pz = lz + LD / 2 + 4.5, pw = 8;
  for (const sx of [-1, 1]) { box(0.95, 3.8, 0.95, post, lx + sx * pw / 2, 0.9 + 1.9, pz, lob); box(1.05, 0.9, 1.05, steel, lx + sx * pw / 2, 0.45, pz, lob); }
  box(pw + 1.4, 0.9, 1.0, post, lx, 5.1, pz, lob);
  box(pw + 1.6, 0.55, 1.15, fascia, lx, 5.8, pz, lob);
  box(pw + 1.4, 0.25, 4.6, mat('#6b4a33'), lx, 5.55, pz - 2.2, lob);
  for (let i = 0; i < 6; i++) box(0.3, 0.45, 4.6, post, lx - pw / 2 + 0.2 + i * (pw - 0.4) / 5, 5.2, pz - 2.2, lob);
  box(4.2, 2.6, 0.2, mat('#3f4a46', { metalness: 0.3 }), lx, 1.3, lz + LD / 2 + 0.12, lob);              // doors
  // the green way-finding sign beside it
  box(1.4, 2.6, 0.3, mat('#2f4a44'), lx - pw / 2 - 2.4, 1.3, pz + 0.3, lob);
  g.add(lob);

  g.position.set(LIB.c[0] + ((LIB.u0 + LIB.u1) / 2) * LU[0] + ((LIB.v0 + LIB.v1) / 2) * LV[0], 0,
                 LIB.c[1] + ((LIB.u0 + LIB.u1) / 2) * LU[1] + ((LIB.v0 + LIB.v1) / 2) * LV[1]);
  g.rotation.y = LIB.th;
  scene.add(shade(g));
}

// a sign drawn on a canvas, standing on the bridge roof (the orange "mdu" wordmark you see from the square)
function signTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.clearRect(0, 0, 512, 256); x.fillStyle = '#e8622c';
  x.font = '900 200px "Helvetica Neue", Arial, sans-serif'; x.textBaseline = 'alphabetic';
  x.fillText('mdu', 30, 185);
  x.font = '600 30px "Helvetica Neue", Arial, sans-serif'; x.fillText('Mälardalens universitet', 36, 236);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// glass footbridge from U across Gustavsborgsgatan to R, square to the street, at first-floor height
function bridge(scene) {
  const d = [0.378, 0.926], start = [5 - 1.5 * d[0], -27.5 - 1.5 * d[1]], L = 24;
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#b9d2d8', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.45 });
  const frame = mat('#2e3538', { metalness: 0.4 }), white = mat('#f1f1ee');
  const W = 3.6, y0 = 5.2, GH = 3.1;
  box(W + 0.3, 0.9, L, white, 0, y0 - 0.45, 0, g);                         // white deck band
  box(W, GH, L, glass, 0, y0 + GH / 2, 0, g);
  box(W + 0.4, 0.45, L, frame, 0, y0 + GH + 0.22, 0, g);                   // roof
  box(W + 0.05, 0.12, L, frame, 0, y0 + 1.05, 0, g);                       // hand-rail line
  for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) box(0.14, GH, 0.14, frame, s * W / 2, y0 + GH / 2, -L / 2 + i * L / 8, g);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {                   // diagonal braces seen through the glass
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, Math.hypot(L / 8, GH)), frame);
    b.position.set(s * (W / 2 - 0.15), y0 + GH / 2, -L / 2 + (i + 0.5) * L / 8); b.rotation.x = Math.atan2(GH, L / 8) * (i % 2 ? 1 : -1); g.add(b);
  }
  // the sign stands on the roof near the R end and faces both ways
  const tex = signTexture();
  for (const side of [1, -1]) {
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, emissive: '#e8622c', emissiveMap: tex, emissiveIntensity: 0.35 }));
    sg.position.set(side * 0.05, y0 + GH + 1.6, L / 2 - 5); sg.rotation.y = side * Math.PI / 2; g.add(sg);
  }
  box(0.1, 1, 0.1, frame, 0, y0 + GH + 0.7, L / 2 - 6.5, g); box(0.1, 1, 0.1, frame, 0, y0 + GH + 0.7, L / 2 - 3.5, g);
  g.position.set(start[0] + d[0] * L / 2, 0, start[1] + d[1] * L / 2); g.rotation.y = Math.atan2(d[0], d[1]);
  scene.add(shade(g));
}

// the R entrance on the square: a dark timber pergola canopy in front of the glass doors
function rEntrance(scene) {
  const g = new THREE.Group(), post = mat('#4a3426', { roughness: 0.8 }), roof = mat('#5b6066'), steel = mat('#8b9094', { metalness: 0.5 });
  const W = 9, D = 5.5, H = 4.6;
  for (const sx of [-1, 1]) for (const z of [0.8, D]) { box(0.7, H, 0.7, post, sx * W / 2, H / 2 + 0.4, z, g); box(0.8, 0.5, 0.8, steel, sx * W / 2, 0.25, z, g); }
  for (const sx of [-1, 1]) box(0.5, 0.8, D + 0.6, post, sx * W / 2, H + 0.6, D / 2 + 0.4, g);
  for (let i = 0; i < 7; i++) box(0.25, 0.5, D + 0.6, mat('#6b4a33'), -W / 2 + i * W / 6, H + 1.05, D / 2 + 0.4, g);
  box(W + 1.6, 0.25, D + 1.4, roof, 0, H + 1.45, D / 2 + 0.4, g);
  box(W + 1.6, 0.6, 0.5, post, 0, H + 0.6, D + 0.4, g);
  box(4.5, 2.7, 0.25, mat('#3f4a46', { metalness: 0.3 }), 0, 1.35, 0.1, g);
  box(3, 1, 0.12, WARM_GLASS(), 0, 3.4, 0.05, g);
  // stands on R's west face, by the square
  g.position.set(3.2, 0, 1.2); g.rotation.y = Math.atan2(-0.97, 0.24);
  scene.add(shade(g));
}

// four flagpoles with Swedish flags on the square in front of U
function flags(scene) {
  const c = document.createElement('canvas'); c.width = 80; c.height = 50; const x = c.getContext('2d');
  x.fillStyle = '#006aa7'; x.fillRect(0, 0, 80, 50); x.fillStyle = '#fecc02'; x.fillRect(25, 0, 10, 50); x.fillRect(0, 20, 80, 10);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const fm = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 });
  const pole = mat('#f4f4f4', { metalness: 0.3 });
  const dir = new THREE.Vector2(0.93, -0.37);                              // along U's south front
  for (let i = 0; i < 4; i++) {
    const px = -33 + dir.x * i * 5, pz = -36 + dir.y * i * 5;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 12, 8), pole); p.position.set(px, 6, pz); p.castShadow = true; scene.add(p);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6, 6, 1), fm); f.position.set(px + 1.35, 11, pz); f.castShadow = true;
    const pos = f.geometry.attributes.position; for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sin(pos.getX(k) * 2.2) * 0.18);
    f.geometry.computeVertexNormals(); scene.add(f);
  }
}

// Omega: the round lecture hall on the west side of R, white boarding and a yellow glass entrance
function omega(scene) {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 7.5, 40), mat('#f4f3ee')); wall.position.y = 3.75; g.add(wall);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(11.3, 11.3, 0.6, 40), mat('#4a5258')); roof.position.y = 7.8; g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 0.6), new THREE.MeshStandardMaterial({ color: '#f0b43c', emissive: '#7a5410', emissiveIntensity: 0.5 }));
  door.position.set(-10.4, 2.8, 0); door.rotation.y = Math.PI / 2; g.add(door);
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 7 - i), mat('#585e63')); s.position.set(-11.4 - i * 1.2 + 1.2, 0.15 + i * 0.3 - 0.3 * 2 + 0.6, 0); g.add(s); }
  g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  scene.add(placeOnGrid(g, 7.3, 71.8));
}

// R's roof: tall glass lanterns with orange frames, standing above the cream walls
function lanterns(scene, rPts, inPoly, h) {
  const glass = new THREE.MeshStandardMaterial({ color: '#f6d08a', emissive: '#8a5a14', emissiveIntensity: 0.6, roughness: 0.2 });
  const frame = mat('#d9922e'), cap = mat('#3e4549');
  const ca = Math.cos(GRID), sa = Math.sin(GRID); let n = 0;
  for (let u = -60; u <= 160; u += 19) for (let v = -60; v <= 120; v += 26) {
    const x = 20 + u * ca - v * sa, z = 40 + u * sa + v * ca;
    if (z > 108 || !inPoly(x, z, rPts) || !inPoly(x + 4, z, rPts) || !inPoly(x - 4, z, rPts) || !inPoly(x, z + 4, rPts) || !inPoly(x, z - 4, rPts)) continue;
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4, 4.5), glass); box.position.y = 2; g.add(box);
    for (const [dx, dz] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), frame); p.position.set(dx, 2, dz); g.add(p); }
    const c = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.4, 5.2), cap); c.position.y = 4.2; g.add(c);
    g.position.set(x, h, z); g.rotation.y = -GRID; scene.add(g); n++;
  }
  return n;
}

// beech hedges (rust brown in winter) round the car parks, with green EV chargers inside
function parking(scene, areas, rnd, inPoly) {
  const hedgeM = mat('#7a4330', { roughness: 1 }), chargeM = mat('#8fd9bf'), parts = [];
  for (const a of areas) if (a.k === 'parking') {
    const P = a.pts;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 6) continue;
      const h = new THREE.Mesh(new THREE.BoxGeometry(L, 1.3, 1), hedgeM);
      h.position.set((p[0] + q[0]) / 2, 0.65, (p[1] + q[1]) / 2); h.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      h.castShadow = h.receiveShadow = true; scene.add(h);
    }
    const xs = P.map(p => p[0]), zs = P.map(p => p[1]);
    for (let k = 0, put = 0; k < 40 && put < 6; k++) {
      const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rnd() * (Math.max(...zs) - Math.min(...zs));
      if (!inPoly(x, z, P)) continue;
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.4), chargeM); c.position.set(x, 0.75, z); c.castShadow = true; scene.add(c); put++;
    }
  }
}

export function addCampus(scene, DATA, { inPoly, rnd }) {
  library(scene); bridge(scene); flags(scene); omega(scene); rEntrance(scene);
  const R = DATA.buildings.find(b => b.id === '1091932415');
  if (R) lanterns(scene, R.pts, inPoly, R.h);
  parking(scene, DATA.areas, rnd, inPoly);
  return [
    { text: 'Library', pos: new THREE.Vector3(...[libW(0.75, 0.25)].map(([x, z]) => [x, 19, z])[0]) },
    { text: 'Omega', pos: new THREE.Vector3(7.3, 11, 71.8) },
    { text: 'Södra huset', pos: new THREE.Vector3(48, 16, 140) },
  ];
}
