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

// the R entrance ("Hus R · Cafeteria"): a big free-standing timber canopy, a small glass canopy at the doors, the sign pillar
function rEntrance(scene) {
  const g = new THREE.Group(), post = mat('#5a3826', { roughness: 0.8 }), timber = mat('#6b4630'), roofM = mat('#3a3f43'), conc = mat('#a9aba8');
  const W = 15, D = 10, H = 5.4, z0 = 3;                                   // local x along the facade, z out from the wall
  for (const sx of [-1, 1]) for (const z of [z0, z0 + D - 1]) { box(0.9, H, 0.9, post, sx * (W / 2 - 1), 0.8 + H / 2, z, g); box(1, 0.8, 1, conc, sx * (W / 2 - 1), 0.4, z, g); }
  for (const z of [z0, z0 + D - 1]) box(W - 1, 0.9, 0.7, timber, 0, H + 0.8, z, g);
  for (let i = 0; i < 9; i++) box(0.35, 0.55, D + 1.5, timber, -W / 2 + 1 + i * (W - 2) / 8, H + 1.45, z0 + D / 2 - 0.5, g);
  const roof = box(W + 3, 0.35, D + 3, roofM, 0, H + 1.9, z0 + D / 2 - 0.5, g); roof.rotation.x = -0.05;
  box(W + 3.2, 0.5, 0.3, mat('#2b2f33'), 0, H + 1.75, z0 + D + 1, g);
  // small glass-roofed canopy right at the doors, and the doors
  for (const sx of [-1, 1]) box(0.35, 3.2, 0.35, post, sx * 2.6, 1.6, 2.4, g);
  box(6.2, 0.15, 3, new THREE.MeshStandardMaterial({ color: '#cfe0e4', transparent: true, opacity: 0.5 }), 0, 3.3, 1.4, g);
  box(6.4, 0.2, 0.2, mat('#2b2f33'), 0, 3.25, 2.9, g);
  box(4, 2.8, 0.3, WARM_GLASS(), 0, 1.4, 0.1, g);
  for (const dx of [-2, -0.7, 0.7, 2]) box(0.15, 2.8, 0.35, mat('#d6a24e'), dx, 1.4, 0.12, g);
  // sign pillar
  const c = document.createElement('canvas'); c.width = 128; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = '#2b3236'; x.fillRect(0, 0, 128, 320); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 100);
  x.fillStyle = '#e8622c'; x.font = '900 52px Arial'; x.fillText('mdu', 14, 66);
  x.fillStyle = '#fff'; x.font = '600 22px Arial'; x.fillText('Hus R', 14, 140); x.font = '18px Arial'; x.fillText('Cafeteria', 14, 172);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sm = [mat('#2b3236'), mat('#2b3236'), mat('#2b3236'), mat('#2b3236'), mat('#fff', { map: tx }), mat('#fff', { map: tx })];
  const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.75, 0.4), sm); pil.position.set(-W / 2 - 0.5, 1.38, z0 + D - 0.5); g.add(pil);
  // on R's west face, at the north end of the lawn
  g.position.set(1.2, 0, 41.5); g.rotation.y = Math.atan2(-0.91, 0.41) ;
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

// Omega: the round hall at R's west side (white boarding, a yellow-framed glass entrance towards the lawn)
const OMEGA = { c: [4, 74], r: 10 };
export const trimR = pts => pts.filter(([x, z]) => Math.hypot(x - OMEGA.c[0], z - OMEGA.c[1]) > OMEGA.r + 1.5);
export const omegaFootprint = () => Array.from({ length: 24 }, (_, i) => [OMEGA.c[0] + OMEGA.r * Math.cos(i * Math.PI / 12), OMEGA.c[1] + OMEGA.r * Math.sin(i * Math.PI / 12)]);
function omega(scene) {
  const g = new THREE.Group(), R = OMEGA.r, H = 7;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#f3f3ef'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#d9dad6'; for (let i = 0; i < 64; i += 6) x.fillRect(0, i, 256, 1);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3); t.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 48), mat('#ffffff', { map: t })); wall.position.y = H / 2; g.add(wall);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.6, R + 0.6, 0.5, 48), mat('#3e4549')); roof.position.y = H + 0.25; g.add(roof);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.6, 48), mat('#b9bcbc')); ring.position.y = 0.3; g.add(ring);
  // entrance bay facing the R entrance across the lawn (north-west)
  const bay = new THREE.Group(); const yel = mat('#e9b23a'), gl = WARM_GLASS();
  box(5, 5.2, 1.2, gl, 0, 2.6, 0, bay);
  for (const dx of [-2.5, -0.8, 0.8, 2.5]) box(0.25, 5.2, 1.3, yel, dx, 2.6, 0, bay);
  for (const y of [0.1, 2.6, 5.2]) box(5.2, 0.25, 1.3, yel, 0, y, 0, bay);
  for (let i = 0; i < 3; i++) box(5.4 + i, 0.25, 1.2, mat('#5c6267'), 0, 0.12 + i * 0.0, 1.2 + i * 1.1, bay);
  const ang = Math.atan2(-0.6, -0.8);                                   // direction to the entrance canopy
  bay.position.set(Math.sin(ang) * (R - 0.2), 0, Math.cos(ang) * (R - 0.2)); bay.rotation.y = ang; g.add(bay);
  g.position.set(OMEGA.c[0], 0, OMEGA.c[1]);
  scene.add(shade(g));
}

// lawn between the R entrance and Omega
function lawn(scene) {
  const P = [[2, 46], [9, 56], [6, 63], [-6, 64], [-14, 58], [-13, 48]];
  const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2); g.translate(0, 0.06, 0);
  const m = new THREE.Mesh(g, mat('#6f9a4c', { roughness: 1 })); m.receiveShadow = true; scene.add(m);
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
  library(scene); bridge(scene); flags(scene); omega(scene); lawn(scene); rEntrance(scene);
  const R = DATA.buildings.find(b => b.id === '1091932415');
  if (R) lanterns(scene, R.pts, inPoly, R.h);
  parking(scene, DATA.areas, rnd, inPoly);
  return [
    { text: 'Library', pos: new THREE.Vector3(...[libW(0.75, 0.25)].map(([x, z]) => [x, 19, z])[0]) },
    { text: 'Omega', pos: new THREE.Vector3(4, 10, 74) },
    { text: 'Södra huset', pos: new THREE.Vector3(48, 16, 140) },
  ];
}
