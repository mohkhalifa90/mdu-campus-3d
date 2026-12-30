// Hand-made details for the MDU Västerås campus, from photos taken on site (Dec 2026).
// Coordinates: metres east (x) and south (z) of the OSM export centre, same as data/vasteras.json.
import * as THREE from 'three';

// the campus streets run at about 67° in this frame (Vasagatan, Gurksaltargatan)
const GRID = THREE.MathUtils.degToRad(67);
// obstacles the guide must walk around: [x, z, radius]
export const OBST = []; const ob = (x, z, r) => OBST.push([x, z, r]);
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

const WOOD = () => mat('#bd7d47', { roughness: 0.6 });
// everything that glows in the evening registers here: [material, day intensity, evening intensity]
export const GLOW = [];
const glow = (m, d, e) => { GLOW.push([m, d, e]); return m; };
const WARM_GLASS = () => glow(new THREE.MeshStandardMaterial({ color: '#6f7f88', emissive: '#ffbf6b', emissiveIntensity: 0.08, roughness: 0.06, metalness: 0.75 }), 0.08, 1.1);
const shade = g => { g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g; };
const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };

function shelvesTexture() {
  // warm reading rooms: rows of book spines on cream walls
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f0dfc0'; x.fillRect(0, 0, 512, 256);
  const cols = ['#8c3b2e', '#2f4f6a', '#c79a3b', '#4f6b3a', '#7a5a8a', '#d0c2a4', '#3a3a3a', '#b5653a'];
  let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (const y0 of [18, 66, 114, 162, 210]) { x.fillStyle = '#8a6a48'; x.fillRect(0, y0 + 34, 512, 5);
    for (let xx = 4; xx < 508;) { const w = 3 + r() * 6, h = 22 + r() * 12; x.fillStyle = cols[(r() * cols.length) | 0]; x.fillRect(xx, y0 + 34 - h, w, h); xx += w + 1; if (r() < 0.04) xx += 30; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.5, 1.4); return t;
}

function library(scene) {
  const g = new THREE.Group();
  const W = LIB.u1 - LIB.u0, D = LIB.v1 - LIB.v0, H = 15.5;
  const wood = WOOD(), slat = mat('#b06b38', { roughness: 0.7 }), stone = mat('#aeb0ad'), glass = WARM_GLASS(), frame = mat('#3b2a1e');
  box(W, 1.1, D, stone, 0, 0.55, 0, g);                                  // granite plinth
  // inside, seen through the glass: lit floors, a core of bookshelves
  const ceil = glow(mat('#fff1d6', { emissive: '#ffd9a0', emissiveIntensity: 0.25 }), 0.25, 2.2), slab = mat('#4a4440');
  for (const y of [1.1, 5.0, 9.4, 13.4]) box(W - 2, 0.35, D - 2, [slab, slab, mat('#8b7c6c'), ceil, slab, slab], 0, y, 0, g);
  const shelf = shelvesTexture();
  const shelfM = glow(mat('#ffffff', { map: shelf, emissive: '#ffffff', emissiveMap: shelf, emissiveIntensity: 0.12 }), 0.12, 1.1);
  box(W - 12, H - 1.6, D - 12, shelfM, 0, 1.1 + (H - 1.6) / 2, 0, g);
  // the glass skin: clear, a little reflective
  const skin = new THREE.MeshStandardMaterial({ color: '#a9bfc8', roughness: 0.03, metalness: 0.55, transparent: true, opacity: 0.28, depthWrite: false });
  box(W - 1.6, H - 1.1, D - 1.6, skin, 0, 1.1 + (H - 1.1) / 2, 0, g).castShadow = false;
  // facade: broad timber pilasters standing proud of the glass, slatted sun shelves between them, thin mullions
  const sides = [[W, D / 2, 0], [W, D / 2, Math.PI], [D, W / 2, Math.PI / 2], [D, W / 2, -Math.PI / 2]];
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
        for (const y of [1.3, 5.2, 9.6, 13.5]) box(step - 2.3, 0.14, 0.14, frame, x + step / 2, y, off - 0.75, f);
      }
    }
    g.add(f);
  }
  // the wide, thin roof with an open slatted soffit
  const R = 4.2;
  box(W + 2 * R, 0.55, D + 2 * R, [wood, wood, mat('#5e5850'), wood, wood, wood], 0, H + 0.9, 0, g);
  for (let i = 0; i <= 40; i++) box(0.18, 0.35, D + 2 * R - 0.4, slat, -W / 2 - R + 0.2 + i * (W + 2 * R - 0.4) / 40, H + 0.45, 0, g);
  box(W + 2 * R + 0.4, 0.3, 0.5, frame, 0, H + 1.05, D / 2 + R, g); box(W + 2 * R + 0.4, 0.3, 0.5, frame, 0, H + 1.05, -D / 2 - R, g);

  g.position.set(LIB.c[0] + ((LIB.u0 + LIB.u1) / 2) * LU[0] + ((LIB.v0 + LIB.v1) / 2) * LV[0], 0,
                 LIB.c[1] + ((LIB.u0 + LIB.u1) / 2) * LU[1] + ((LIB.v0 + LIB.v1) / 2) * LV[1]);
  g.rotation.y = LIB.th;
  scene.add(shade(g));
}

// a sign drawn on a canvas, standing on the bridge roof (the orange "mdu" wordmark you see from the square)
function logoCanvas(w, h, bg, fg = '#e8622c', sub = true) {
  // the stacked wordmark: "m" and "D" on top, "U" hanging under the D, the name in small type beside the U
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  const s = h / 256; x.fillStyle = fg; x.strokeStyle = fg; x.lineCap = 'butt';
  const L = (x0, y0, x1, y1, lw) => { x.lineWidth = lw * s; x.beginPath(); x.moveTo(x0 * s, y0 * s); x.lineTo(x1 * s, y1 * s); x.stroke(); };
  const ox = (w / s - 330) / 2;
  // m
  L(ox + 40, 70, ox + 40, 140, 22);
  x.lineWidth = 22 * s; x.beginPath(); x.moveTo((ox + 40) * s, 95 * s); x.arc((ox + 75) * s, 95 * s, 35 * s, Math.PI, 0); x.lineTo((ox + 110) * s, 140 * s); x.stroke();
  x.beginPath(); x.moveTo((ox + 110) * s, 95 * s); x.arc((ox + 145) * s, 95 * s, 35 * s, Math.PI, 0); x.lineTo((ox + 180) * s, 140 * s); x.stroke();
  // D whose stem runs on down into the U
  L(ox + 210, 30, ox + 210, 190, 22);
  x.beginPath(); x.moveTo((ox + 210) * s, 41 * s); x.lineTo((ox + 235) * s, 41 * s); x.arc((ox + 235) * s, 90 * s, 49 * s, -Math.PI / 2, Math.PI / 2); x.lineTo((ox + 210) * s, 139 * s); x.stroke();
  x.beginPath(); x.moveTo((ox + 210) * s, 190 * s); x.arc((ox + 252) * s, 190 * s, 42 * s, Math.PI, 0, true); x.lineTo((ox + 294) * s, 125 * s); x.stroke();
  if (sub) { x.font = `600 ${19 * s}px Arial, sans-serif`; x.textAlign = 'right'; x.fillText('Mälardalens', (ox + 195) * s, 185 * s); x.fillText('universitet', (ox + 195) * s, 208 * s); }
  return c;
}
function signTexture() { const t = new THREE.CanvasTexture(logoCanvas(1024, 512)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// glass footbridge from U's orange end across Gustavsborgsgatan to R, at top-floor level
function bridge(scene) {
  const d = [0.378, 0.926], start = [5 - 1.5 * d[0], -27.5 - 1.5 * d[1]], L = 24;
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#a9c4c9', roughness: 0.04, metalness: 0.6, transparent: true, opacity: 0.5 });
  const frame = mat('#262b2e', { metalness: 0.4 }), white = mat('#eeeeea'), rod = mat('#9aa3a6', { metalness: 0.6 });
  const W = 3.4, y0 = 8.6, GH = 3.0;
  box(W + 0.2, 0.75, L, white, 0, y0 - 0.38, 0, g);                       // white deck band
  box(W, 0.06, L, mat('#7d7f80'), 0, y0 + 0.03, 0, g);                     // floor
  box(W, GH, L, glass, 0, y0 + GH / 2, 0, g);
  box(W + 0.25, 0.28, L, frame, 0, y0 + GH + 0.14, 0, g);                  // thin black roof edge
  for (const s2 of [-1, 1]) { box(0.1, 0.1, L, frame, s2 * W / 2, y0 + 1.0, 0, g); box(0.12, 0.14, L, frame, s2 * W / 2, y0 + 0.1, 0, g); }
  const n = 8;
  for (let i = 0; i <= n; i++) for (const s2 of [-1, 1]) box(0.12, GH, 0.12, frame, s2 * W / 2, y0 + GH / 2, -L / 2 + i * L / n, g);
  for (let i = 0; i < n; i++) for (const s2 of [-1, 1]) {                  // thin diagonal tie rods behind the glass
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(L / n, GH), 5), rod);
    b.position.set(s2 * (W / 2 - 0.2), y0 + GH / 2, -L / 2 + (i + 0.5) * L / n); b.rotation.x = Math.PI / 2 - Math.atan2(GH, L / n) * (i % 2 ? 1 : -1); g.add(b);
  }
  // the wordmark stands on the roof near the R end, on a low rail, readable from both sides
  const tex = signTexture();
  for (const side of [1, -1]) {
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.2), glow(new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.5, side: THREE.FrontSide }), 0.35, 1.3));
    sg.position.set(side * 0.04, y0 + GH + 2.45, 0); sg.rotation.y = side * Math.PI / 2; g.add(sg);
  }
  box(0.08, 0.08, 7.8, frame, 0, y0 + GH + 0.45, 0, g); for (const dz of [-3.4, 0, 3.4]) box(0.06, 0.6, 0.06, frame, 0, y0 + GH + 0.4, dz, g);
  g.position.set(start[0] + d[0] * L / 2, 0, start[1] + d[1] * L / 2); g.rotation.y = Math.atan2(d[0], d[1]);
  scene.add(shade(g));
}

// the Hus T/U entrance: a two-storey glass lobby at the end of the walk between the library and white U,
// a timber portal with a dark fascia, a glass stair tower, the way-finding totem and heather planters
function totemTexture(lines) {
  // as on site: white head with the orange wordmark, dark green-grey body, the house name big, then the services
  const W = 420, Hh = 1000, c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d');
  x.fillStyle = '#2b4641'; x.fillRect(0, 0, W, Hh);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, 300); x.drawImage(logoCanvas(W, 290, null, '#e8622c', true), 0, 8);
  x.fillStyle = '#fff'; x.font = '700 64px Arial, sans-serif'; x.fillText(lines[0], 34, 400);
  lines.slice(1).forEach((l, i) => {
    const y = 490 + i * 84; let f = 38; x.font = `600 ${f}px Arial, sans-serif`;
    while (x.measureText(l).width > W - 70 && f > 20) x.font = `600 ${--f}px Arial, sans-serif`;
    x.fillStyle = '#fff'; x.fillText(l, 34, y); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(34, y + 26, W - 68, 2);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function totem(parent, lines, x, z, ry = 0) {
  const tx = totemTexture(lines), side = mat('#2b4641');
  const face = () => glow(mat('#fff', { map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.12, roughness: 0.6 }), 0.12, 0.7);
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.25, 3.0, 0.3), [side, side, mat('#fff'), side, face(), face()]);
  m.position.set(x, 1.5, z);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 0.4), mat('#8b9094', { metalness: 0.5 })); foot.position.set(x, 0.06, z); foot.rotation.y = ry; parent.add(foot); m.rotation.y = ry; m.castShadow = true; parent.add(m); return m;
}
function obLocal(g, pts) { g.updateMatrixWorld(true); for (const [lx, lz, r] of pts) { const w = g.localToWorld(new THREE.Vector3(lx, 0, lz)); ob(w.x, w.z, r); } }
function planter(parent, x, z) {
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.6, 0.55, 16), mat('#9a9c98')); bowl.position.set(x, 0.28, z); parent.add(bowl);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#8e2f45', { roughness: 1 })); h.position.set(x, 0.5, z); h.scale.y = 0.5; parent.add(h);
}
function interiorTexture(kind) {
  // what you see through the glass: warm walls, doorways, plants, tables and people, pendant lights
  const W = 1024, Hh = 256, c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d');
  let sd = kind === 'cafe' ? 21 : 33; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const g = x.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#f7e3c0'); g.addColorStop(1, '#c9a77c'); x.fillStyle = g; x.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(120,80,45,0.35)'; x.fillRect(60 + i * 170, 70, 60, 150); }                 // doorways / counters
  x.fillStyle = '#e9d2a8'; x.fillRect(0, 220, W, 36);                                                                       // floor
  for (let i = 0; i < 14; i++) {                                                                                             // tables and chairs / benches
    const tx = 20 + i * 72 + r() * 20; x.fillStyle = '#6b4a30'; x.fillRect(tx, 178, 46, 6); x.fillRect(tx + 20, 184, 5, 36);
    if (kind === 'cafe') { x.fillRect(tx - 10, 196, 10, 24); x.fillRect(tx + 46, 196, 10, 24); }
  }
  for (let i = 0; i < 9; i++) { const px = 40 + r() * 950; x.fillStyle = `rgba(40,35,40,${0.55 + r() * 0.3})`; x.beginPath(); x.arc(px, 150, 9, 0, 7); x.fill(); x.fillRect(px - 9, 159, 18, 50); }   // people
  for (let i = 0; i < 4; i++) { const px = 100 + i * 260 + r() * 40; x.fillStyle = '#3f6b3a'; x.beginPath(); x.arc(px, 175, 22, 0, 7); x.fill(); x.fillStyle = '#5a5552'; x.fillRect(px - 12, 190, 24, 30); }  // plants
  for (let i = 0; i < 16; i++) { const px = 30 + i * 64; x.fillStyle = 'rgba(255,240,200,0.9)'; x.beginPath(); x.arc(px, 30, kind === 'cafe' ? 9 : 6, 0, 7); x.fill(); }                   // lights
  if (kind !== 'cafe') { x.fillStyle = '#c94b2f'; for (let i = 0; i < 30; i++) { x.beginPath(); x.arc(15 + i * 34, 55 + (i % 2) * 8, 6, 0, 7); x.fill(); } }  // the paper decorations
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function downlightTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#d9d6cf'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#fffbe8';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) x.fillRect(10 + i * 32, 12 + j * 30, 12, 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
}
function tuEntrance(scene) {
  const g = new THREE.Group(); g.name = 'tuLobby'; const _u = 0, glass = WARM_GLASS(), dark = mat('#2c3134'), post = mat('#4a3426', { roughness: 0.8 }), steel = mat('#8b9094', { metalness: 0.5 });
  // the lobby: two storeys of clear glass in a fine dark grid, and behind it a bright hall
  // (ceiling downlights, a gallery with a glass balustrade upstairs, warm walls)
  const LW = 26, LD = 6, LH = 9.2, lz = 4.2, front = lz + LD / 2;
  const lights = downlightTexture(), ceilM = glow(mat('#ffffff', { map: lights, emissive: '#ffffff', emissiveMap: lights, emissiveIntensity: 0.9 }), 0.9, 2.4);
  const wallM = glow(mat('#f3e6cf', { emissive: '#ffd7a0', emissiveIntensity: 0.25 }), 0.25, 1.4), floorM = mat('#b9b2a8', { roughness: 0.3 });
  const inT = interiorTexture('hall'), inM = glow(mat('#ffffff', { map: inT, emissive: '#ffffff', emissiveMap: inT, emissiveIntensity: 0.45 }), 0.45, 1.1);
  box(LW, 4.5, 0.3, [wallM, wallM, wallM, wallM, inM, inM], 0, 2.25, lz - LD / 2, g); box(LW, 4.6, 0.3, [wallM, wallM, wallM, wallM, inM, inM], 0, 6.9, lz - LD / 2 + 2.2, g);                                     // back wall
  box(LW, 0.1, LD, floorM, 0, 0.05, lz, g);
  box(LW, 0.4, LD - 2.2, [dark, dark, floorM, ceilM, dark, dark], 0, 4.6, lz - 1.1, g);  // gallery floor, lit underneath
  box(LW, 0.3, LD, [dark, dark, dark, ceilM, dark, dark], 0, LH - 0.15, lz, g);          // roof, lit underneath
  box(LW, 1.0, 0.05, new THREE.MeshStandardMaterial({ color: '#cfe0e3', transparent: true, opacity: 0.35 }), 0, 5.3, lz + LD / 2 - 2.2, g);
  box(LW, 0.06, 0.08, mat('#c9cdd0', { metalness: 0.6 }), 0, 5.82, lz + LD / 2 - 2.2, g);
  for (const xx of [-8, -1, 6]) { box(0.6, 4.5, 0.6, mat('#e9e6df'), xx, 2.3, lz - 0.6, g); }       // columns
  // inside the hall: the festive paper decorations hanging in rows, a tree with lights, orange sofas, plants, a reception desk
  { let sd = 12; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const cols = ['#d63a2f', '#f2a33a', '#ffffff', '#e8622c'], strM = mat('#555'), glowB = glow(mat('#ffd59a', { emissive: '#ffd59a', emissiveIntensity: 0.6 }), 0.6, 1.8);
    for (let xx = -12; xx <= 12; xx += 1.6) for (const zz of [lz - 1.8, lz + 0.2, lz + 1.9]) {
      const h = 0.6 + r() * 1.8, y = LH - 0.4 - h;
      box(0.01, h, 0.01, strM, xx, y + h / 2, zz, g);
      const b = new THREE.Mesh(r() < 0.5 ? new THREE.SphereGeometry(0.18 + r() * 0.12, 10, 8) : new THREE.OctahedronGeometry(0.22 + r() * 0.1), mat(cols[(r() * 4) | 0], { roughness: 0.7 }));
      b.position.set(xx + (r() - 0.5) * 0.5, y, zz); g.add(b);
    }
    // the tree
    const tg = new THREE.Group(); for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.3 - k * 0.28, 1.2, 10), mat('#2f5a35')); c.position.y = 0.9 + k * 0.75; tg.add(c); }
    for (let k = 0; k < 26; k++) { const a = r() * 6.28, hh = 0.5 + r() * 3, rad = (1.3 - (hh - 0.5) * 0.36) * 0.95; const L = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), glowB); L.position.set(Math.cos(a) * rad, hh, Math.sin(a) * rad); tg.add(L); }
    tg.position.set(-9.5, 0.1, lz - 1.2); g.add(tg);
    // sofas and plants
    const sofa = mat('#e2622c', { roughness: 0.8 });
    for (const [xx, zz] of [[-4.5, lz + 1.6], [2.5, lz + 1.6], [8.5, lz - 1.5]]) { box(2.2, 0.45, 0.8, sofa, xx, 0.33, zz, g); box(2.2, 0.5, 0.18, sofa, xx, 0.75, zz - 0.32, g); }
    for (const [xx, zz] of [[-6.5, lz - 2], [4.5, lz - 2], [11, lz + 1]]) { box(0.5, 0.5, 0.5, mat('#4a4a48'), xx, 0.3, zz, g); const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), mat('#3f7a3a', { flatShading: true })); pl.position.set(xx, 1.1, zz); g.add(pl); }
    box(3.2, 1.05, 0.7, mat('#c9a77c'), 0.5, 0.55, lz - 2.1, g); box(3.3, 0.06, 0.8, mat('#f0ede6'), 0.5, 1.1, lz - 2.1, g);
  }
  const skin = new THREE.MeshStandardMaterial({ color: '#c3d6dc', roughness: 0.03, metalness: 0.4, transparent: true, opacity: 0.22, depthWrite: false });
  box(LW, LH, 0.06, skin, 0, LH / 2, front, g);
  box(LW + 0.6, 0.6, LD + 0.8, dark, 0, LH + 0.3, lz, g);
  for (let i = 0; i <= 13; i++) box(0.09, LH, 0.12, dark, -LW / 2 + i * LW / 13, LH / 2, front + 0.04, g);
  for (const y of [0.15, 2.4, 4.6, 6.9]) box(LW, 0.1, 0.12, dark, 0, y, front + 0.04, g);
  // portal: two heavy timber posts on steel feet, deep beam, dark fascia, timber soffit back to the glass
  const pz = lz + LD / 2 + 4.2, pw = 7.5;
  for (const sx of [-1, 1]) { box(0.95, 3.9, 0.95, post, sx * pw / 2, 0.85 + 1.95, pz, g); box(1.05, 0.85, 1.05, steel, sx * pw / 2, 0.43, pz, g); }
  box(pw + 1.4, 0.9, 1.0, post, 0, 5.2, pz, g);
  box(pw + 1.7, 0.6, 1.2, dark, 0, 5.9, pz, g);
  box(pw + 1.4, 0.25, 4.2, mat('#7a5638'), 0, 5.6, pz - 2.1, g);
  for (let i = 0; i < 6; i++) box(0.3, 0.45, 4.2, post, -pw / 2 + 0.2 + i * (pw - 0.4) / 5, 5.25, pz - 2.1, g);
  // the entrance doors: two pairs of glass doors in green-grey steel frames, a transom above, push bars,
  // and the card reader on its post beside them
  { const fz = lz + LD / 2 + 0.12, fr = mat('#3d4a46', { metalness: 0.5, roughness: 0.4 }), dg = new THREE.MeshStandardMaterial({ color: '#cfe0e3', roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.3, depthWrite: false });
    for (const cx of [-1.3, 1.3]) {
      box(2.3, 2.5, 0.06, dg, cx, 1.25, fz, g);
      for (const dx of [-1.15, 0, 1.15]) box(0.1, 2.5, 0.12, fr, cx + dx, 1.25, fz, g);
      box(2.4, 0.12, 0.12, fr, cx, 2.5, fz, g); box(2.4, 0.18, 0.12, fr, cx, 0.09, fz, g);
      for (const dx of [-0.35, 0.35]) box(0.04, 0.9, 0.06, mat('#c9cdd0', { metalness: 0.8 }), cx + dx, 1.1, fz + 0.1, g);
    }
    box(5.0, 0.6, 0.06, dg, 0, 2.9, fz, g); box(5.1, 0.12, 0.12, fr, 0, 3.22, fz, g);
    for (const dx of [-2.55, 2.55]) box(0.14, 3.3, 0.14, fr, dx, 1.65, fz, g);
    // card reader
    box(0.12, 1.15, 0.12, mat('#8b9094', { metalness: 0.6 }), 3.2, 0.58, fz + 0.4, g);
    box(0.16, 0.24, 0.07, mat('#1d2124'), 3.2, 1.25, fz + 0.44, g);
    box(0.08, 0.05, 0.02, glow(mat('#33ff88', { emissive: '#33ff88', emissiveIntensity: 0.8 }), 0.8, 1.5), 3.2, 1.33, fz + 0.48, g);
    // green emergency-exit sign and a small round 'automatic door' sticker
    box(0.5, 0.22, 0.04, glow(mat('#1fa14b', { emissive: '#1fa14b', emissiveIntensity: 0.5 }), 0.5, 1.2), 0, 3.0, fz + 0.06, g);
  }
  // glass stair tower poking above U's roof
  const T = new THREE.Group(); box(6, 17, 6, new THREE.MeshStandardMaterial({ color: '#cfe0e6', emissive: '#6a5a3a', emissiveIntensity: 0.25, roughness: 0.1 }), 0, 8.5, 0, T);
  for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box(0.2, 17, 0.2, dark, dx, 8.5, dz, T);
  for (const y of [4.6, 9.2, 13.6, 17]) box(6.2, 0.2, 6.2, dark, 0, y, 0, T);
  T.position.set(9, 0, 1); g.add(T);
  totem(g, ['Hus T/U', 'Studentcentrum', 'Studenttorget', 'Universitetsbiblioteket', 'Restaurang'], -pw / 2 - 2.2, pz + 0.8);
  planter(g, -pw / 2 + 0.5, pz + 3); planter(g, pw / 2 + 2, pz + 2.5); planter(g, pw / 2 + 4.5, pz + 4);
  g.position.set(-36.5 + 0.37 * 0.4, 0, -48 + 0.93 * 0.4); g.rotation.y = 0.379;
  scene.add(shade(g));
  obLocal(g, [[-pw / 2, pz, 0.75], [pw / 2, pz, 0.75], [-pw / 2 - 2.2, pz + 0.8, 0.6], [-pw / 2 + 0.5, pz + 3, 1], [pw / 2 + 2, pz + 2.5, 1], [pw / 2 + 4.5, pz + 4, 1], [3.2, lz + LD / 2 + 0.5, 0.3]]);
}

// the shallow fountain pool on the square: stone rim round the water
function pool(scene, areas) {
  const rim = mat('#b9b6b0');
  for (const a of areas) if (a.k === 'water' && a.pts.every(([x, z]) => x > -60 && x < 40 && z > -20 && z < 50)) {
    const P = a.pts;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1) continue;
      const m = new THREE.Mesh(new THREE.BoxGeometry(L + 0.5, 0.3, 0.5), rim);
      m.position.set((p[0] + q[0]) / 2, 0.15, (p[1] + q[1]) / 2); m.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]); m.castShadow = m.receiveShadow = true; scene.add(m);
    }
  }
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
  totem(g, ['Hus R', 'Cafeteria'], -W / 2 - 0.8, z0 + D - 0.5);
  // on R's west face, where the small west wing was, at the north end of the lawn
  g.position.set(1.6, 0, 37); g.rotation.y = Math.atan2(-0.97, 0.26);
  scene.add(shade(g));
  obLocal(g, [[-6.5, 3, 0.7], [6.5, 3, 0.7], [-6.5, 12, 0.7], [6.5, 12, 0.7], [-2.6, 2.4, 0.35], [2.6, 2.4, 0.35], [-W / 2 - 0.8, z0 + D - 0.5, 0.6]]);
}

// four flagpoles with Swedish flags on the square in front of U
function flags(scene) {
  const c = document.createElement('canvas'); c.width = 80; c.height = 50; const x = c.getContext('2d');
  x.fillStyle = '#006aa7'; x.fillRect(0, 0, 80, 50); x.fillStyle = '#fecc02'; x.fillRect(25, 0, 10, 50); x.fillRect(0, 20, 80, 10);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const fm = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 });
  // the university flag: white with the orange wordmark
  const mc = document.createElement('canvas'); mc.width = 320; mc.height = 200; const mx = mc.getContext('2d');
  mx.fillStyle = '#ffffff'; mx.fillRect(0, 0, 320, 200); mx.drawImage(logoCanvas(300, 180, null, '#e8622c', true), 10, 10);
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace; mt.anisotropy = 4;
  const mm = new THREE.MeshStandardMaterial({ map: mt, side: THREE.DoubleSide, roughness: 0.9 });
  const pole = mat('#f4f4f4', { metalness: 0.3 });
  const dir = new THREE.Vector2(0.93, -0.37);                              // along U's south front
  for (let i = 0; i < 4; i++) {
    const px = -33.6 + 0.37 * (7 + i * 4.5) - 0.93 * 7.5, pz = -38.2 + 0.93 * (7 + i * 4.5) + 0.37 * 7.5;   // a row beside the walk to the entrance
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 12, 8), pole); p.position.set(px, 6, pz); ob(px, pz, 0.4); p.castShadow = true; scene.add(p);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6, 6, 1), i % 2 ? mm : fm);          // Swedish, MDU, Swedish, MDU
    f.position.set(px + 1.35, 11, pz); f.castShadow = true;
    const pos = f.geometry.attributes.position; for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sin(pos.getX(k) * 2.2) * 0.18);
    f.geometry.computeVertexNormals(); scene.add(f);
  }
}

// Omega: the round hall at R's west side (white boarding, a yellow-framed glass entrance towards the lawn)
const OMEGA = { c: [4, 74], r: 10 };
// R's outline without Omega (drawn on its own) and without the small west wing where the entrance canopy stands
export const trimR = pts => pts.filter(([x, z]) => Math.hypot(x - OMEGA.c[0], z - OMEGA.c[1]) > OMEGA.r + 1.5 && !(x < -0.8 && z > 29.5 && z < 43));
export const omegaFootprint = () => Array.from({ length: 24 }, (_, i) => [OMEGA.c[0] + OMEGA.r * Math.cos(i * Math.PI / 12), OMEGA.c[1] + OMEGA.r * Math.sin(i * Math.PI / 12)]);
function omega(scene) {
  const g = new THREE.Group(), R = OMEGA.r, H = 7;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#f3f3ef'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#d9dad6'; for (let i = 0; i < 64; i += 6) x.fillRect(0, i, 256, 1);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3); t.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 48), mat('#ffffff', { map: t })); wall.position.y = H / 2; g.add(wall);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.7, R + 0.7, 0.35, 48), mat('#5d666c', { metalness: 0.4 })); roof.position.y = H + 0.18; g.add(roof);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(R + 0.7, 2.2, 48, 1, true), mat('#7c868c', { metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide })); cone.position.y = H + 1.45; g.add(cone);   // standing-seam metal roof
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.6, 48), mat('#b9bcbc')); ring.position.y = 0.3; g.add(ring);
  // entrance bay facing the R entrance across the lawn (north-west)
  const bay = new THREE.Group(); const yel = mat('#e9b23a'), gl = WARM_GLASS();
  box(5, 5.2, 1.2, gl, 0, 2.6, 0, bay);
  for (const dx of [-2.5, -0.8, 0.8, 2.5]) box(0.25, 5.2, 1.3, yel, dx, 2.6, 0, bay);
  for (const y of [0.1, 2.6, 5.2]) box(5.2, 0.25, 1.3, yel, 0, y, 0, bay);
  for (let i = 0; i < 4; i++) box(9 - i * 1.4, 0.22, 1.0, mat('#55595c'), 0, 0.11 + (3 - i) * 0.22, 1.3 + i * 0.95 - 0.95 * 3 + 2.85, bay);   // wide fanned steps
  const ang = Math.atan2(-0.6, -0.8);                                   // direction to the entrance canopy
  bay.position.set(Math.sin(ang) * (R - 0.2), 0, Math.cos(ang) * (R - 0.2)); bay.rotation.y = ang; g.add(bay);
  g.position.set(OMEGA.c[0], 0, OMEGA.c[1]);
  scene.add(shade(g));
}

// lawn between the R entrance and Omega
function lawn(scene) {
  const P = [[-7, 46], [-3, 58], [-6, 64], [-16, 61], [-17, 48]];
  const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2); g.translate(0, 0.06, 0);
  const m = new THREE.Mesh(g, mat('#6fae4a', { roughness: 1 })); m.receiveShadow = true; scene.add(m);
}

// R's roof: tall glass lanterns with orange frames, standing above the cream walls
function lanterns(scene, rPts, inPoly, h) {
  const glass = WARM_GLASS();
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
let DRIVES = [];
const nearLine = (x, z, pts, r) => pts.some((p, i) => { if (!i) return false; const a = pts[i - 1], dx = p[0] - a[0], dz = p[1] - a[1], L2 = dx * dx + dz * dz || 1;
  const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < r; });
function parking(scene, areas, rnd, inPoly) {
  const hedgeM = mat('#7a4330', { roughness: 1 }), chargeM = mat('#7fd6b8'), parts = [];
  for (const a of areas) if (a.k === 'parking') {
    const P = a.pts;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 6) continue;
      if (Math.hypot((p[0] + q[0]) / 2 - MAPSIGN.p[0], (p[1] + q[1]) / 2 - MAPSIGN.p[1]) < 28) continue;   // the side by the map sign is the open garage entrance
      // hedge in 1 m pieces, left open where a driveway crosses it (the garage / car park entrances)
      for (let k = 0; k < L; k += 1) {
        const k1 = Math.min(L, k + 1), mx = p[0] + (q[0] - p[0]) * (k + k1) / 2 / L, mz = p[1] + (q[1] - p[1]) * (k + k1) / 2 / L;
        if (DRIVES.some(rd => nearLine(mx, mz, rd.pts, rd.w / 2 + 1.8))) continue;
        const h = new THREE.Mesh(new THREE.BoxGeometry(k1 - k, 1.3, 1), hedgeM);
        h.position.set(mx, 0.65, mz); h.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]); h.castShadow = h.receiveShadow = true; scene.add(h);
      }
    }
    // gravel islands with a curb, a young tree and a lamp, in rows across the car park
    { const curbM = mat('#b9b8b2'), grav = mat('#8f8c86', { roughness: 1 }), bark = mat('#5a5048', { roughness: 1 });
      let e = 0, ea = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > e) { e = l; ea = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
      const ux = Math.cos(ea), uz = Math.sin(ea), cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length;
      for (let a = -120; a <= 120; a += 17) for (let b = -120; b <= 120; b += 24) {
        const x = cx + ux * b - uz * a, z = cz + uz * b + ux * a;
        if (!inPoly(x, z, P) || !inPoly(x + ux * 5, z + uz * 5, P) || !inPoly(x - ux * 5, z - uz * 5, P)) continue;
        const isl = new THREE.Mesh(new THREE.BoxGeometry(9, 0.18, 1.8), [curbM, curbM, grav, curbM, curbM, curbM]); isl.position.set(x, 0.09, z); isl.rotation.y = -ea; isl.receiveShadow = true; scene.add(isl);
        const tg = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3, 6), bark); tr.position.y = 1.5; tg.add(tr);
        for (let k = 0; k < 6; k++) { const an = k * 1.05 + rnd(), len = 1.3 + rnd(), br = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, len, 4), bark), tl = 0.35 + rnd() * 0.3;
          br.position.set(Math.cos(an) * Math.sin(tl) * len / 2, 2.6 + rnd() * 0.6 + Math.cos(tl) * len / 2, Math.sin(an) * Math.sin(tl) * len / 2); br.rotation.set(Math.sin(an) * tl, 0, -Math.cos(an) * tl); tg.add(br); }
        tg.position.set(x + ux * 2.5, 0.18, z + uz * 2.5); scene.add(shade(tg)); ob(x, z, 5);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.6, 6), mat('#b9bec2', { metalness: 0.6 })); pole.position.set(x - ux * 2.5, 2.3, z - uz * 2.5); scene.add(pole);
        const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.14, 0.2, 14), glow(mat('#d9dcdf', { emissive: '#ffd59a', emissiveIntensity: 0.1 }), 0.1, 2.2)); hd.position.set(x - ux * 2.5, 4.7, z - uz * 2.5); scene.add(hd);
      } }
    const xs = P.map(p => p[0]), zs = P.map(p => p[1]);
    for (let k = 0, put = 0; k < 40 && put < 6; k++) {
      const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rnd() * (Math.max(...zs) - Math.min(...zs));
      if (!inPoly(x, z, P)) continue;
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.4), chargeM); c.position.set(x, 0.75, z); c.castShadow = true; scene.add(c); put++;
    }
  }
}

// R's dark overhanging eaves: one over the ground-floor glazing and one at the roof edge
function eaves(scene, b, inPoly) {
  const m = mat('#3a4044'), P = b.pts;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); if (L < 1.5) continue;
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, sod = mz > 112;
    let nx = dz / L, nz = -dx / L; if (inPoly(mx + nx * 0.15, mz + nz * 0.15, P)) { nx = -nx; nz = -nz; }
    for (const [y, d] of [[sod ? 8.75 : 5.55, 1.3], [b.h + 0.15, 1.0]]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(L + d, 0.3, d), m);
      e.position.set(mx + nx * d / 2, y, mz + nz * d / 2); e.rotation.y = -Math.atan2(dz, dx); e.castShadow = true; scene.add(e);
    }
  }
}

// dark steel benches with slatted seats and backs, picnic sets by the R lawn, bins
function bench(scene, x, z, ry, metal = false) {
  // two kinds, as on site: wooden slats by the Hus T/U entrance, all dark steel round the pool
  const g = new THREE.Group(), steel = mat('#2a2e31', { metalness: 0.55, roughness: 0.45 }), wood = metal ? mat('#33383c', { metalness: 0.5, roughness: 0.5 }) : mat('#a5774a', { roughness: 0.7 });
  for (let i = 0; i < 4; i++) box(1.8, 0.04, 0.1, wood, 0, 0.45, -0.2 + i * 0.13, g);                        // seat slats
  for (let i = 0; i < 3; i++) { const b = box(1.8, 0.09, 0.035, wood, 0, 0.6 + i * 0.13, -0.29 - i * 0.03, g); b.rotation.x = -0.18; }
  for (const sx of [-0.92, 0.92]) {
    box(0.05, 0.43, 0.05, steel, sx, 0.21, 0.17, g); box(0.05, 0.9, 0.05, steel, sx, 0.45, -0.3, g);            // legs
    box(0.05, 0.05, 0.52, steel, sx, 0.42, -0.06, g); box(0.06, 0.04, 0.45, steel, sx, 0.66, -0.03, g);         // seat rail, armrest
    box(0.04, 0.24, 0.04, steel, sx, 0.54, 0.17, g);
  }
  g.position.set(x, 0, z); g.rotation.y = ry; scene.add(shade(g)); ob(x, z, 1.1);
}
function picnic(scene, x, z, ry) {
  const g = new THREE.Group(), steel = mat('#5a3d28'), top = mat('#9a6a42', { roughness: 0.75 });
  box(1.8, 0.06, 0.8, top, 0, 0.75, 0, g); box(1.8, 0.05, 0.3, top, 0, 0.45, 0.65, g); box(1.8, 0.05, 0.3, top, 0, 0.45, -0.65, g);
  for (const sz of [-0.8, 0.8]) { const bk = box(1.8, 0.28, 0.05, top, 0, 0.75, sz, g); bk.rotation.x = sz * 0.12; }
  for (const sx of [-0.8, 0.8]) { box(0.06, 0.75, 0.06, steel, sx, 0.37, 0, g); box(0.06, 0.06, 1.6, steel, sx, 0.4, 0, g); }
  g.position.set(x, 0, z); g.rotation.y = ry; scene.add(shade(g)); ob(x, z, 1.3);
}
function bin(scene, x, z) { ob(x, z, 0.4); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.9, 12), mat('#7c8286', { metalness: 0.5 })); m.position.set(x, 0.45, z); m.castShadow = true; scene.add(m); }
function furniture(scene) {
  const face = (fx, fz) => Math.atan2(fx, fz);
  // round the raised pool on the wide square in front of R: dark steel benches facing the water
  const C = [-26.5, 20.5], A = [0.94, -0.34], B = [0.34, 0.94];               // pool centre, long axis, short axis
  for (const t of [-5, 0, 5]) {
    bench(scene, C[0] + A[0] * t - B[0] * 9.5, C[1] + A[1] * t - B[1] * 9.5, face(B[0], B[1]), true);
    bench(scene, C[0] + A[0] * t + B[0] * 9.5, C[1] + A[1] * t + B[1] * 9.5, face(-B[0], -B[1]), true);
  }
  for (const s2 of [-1, 1]) bench(scene, C[0] + A[0] * s2 * 12, C[1] + A[1] * s2 * 12, face(-A[0] * s2, -A[1] * s2), true);
  // wooden benches beside the walk to the Hus T/U entrance, facing the walk
  const O = [-36.5, -48], X = [0.929, -0.37], Z = [0.37, 0.929];
  for (const [lx, lz] of [[12.5, 10], [12.5, 13.5], [12.5, 17]]) bench(scene, O[0] + X[0] * lx + Z[0] * lz, O[1] + X[1] * lx + Z[1] * lz, face(-X[0], -X[1]));
  // picnic tables on the paving beside the R lawn (as in the photos), bins
  // the cafeteria terrace between R and Omega: rows of wooden tables with benches
  const U = [0.45, 0.89], N = [-0.89, 0.45], base = [4.2, 47];                      // along R's west face, and outwards
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { if (i === 4 && j === 0) continue; picnic(scene, base[0] + U[0] * i * 3.3 + N[0] * (2.6 + j * 3), base[1] + U[1] * i * 3.3 + N[1] * (2.6 + j * 3), Math.atan2(U[0], U[1]) + (j % 2 ? 0.25 : -0.15)); }
  // wooden benches along the path to Södra huset
  for (const [x, z, r] of [[2, 112, 2.0], [-4, 104, 2.0]]) bench(scene, x, z, r);
  for (const [x, z] of [[-30, 8], [-20, 33], [-16, 47], [-24, -37]]) bin(scene, x, z);
}

// the big white campus-map sign where you walk in from Vasagatan, past the crossing, beside the library
const MAPSIGN = (() => { const d = [0.909, -0.413], r = [0.413, 0.909], c = [-83, 22]; return { d, p: [c[0] + d[0] * 2 + r[0] * 4.3, c[1] + d[1] * 2 + r[1] * 4.3], r }; })();
function mapSign(scene, DATA) {
  const W = 1200, Hh = 900, c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d');
  x.fillStyle = '#f7f7f5'; x.fillRect(0, 0, W, Hh);
  x.drawImage(logoCanvas(380, 190, null, '#d9442f', true), W - 400, 10);
  x.fillStyle = '#eceeee'; x.fillRect(30, 220, W - 60, 600);
  // the directory on the left
  x.fillStyle = '#444'; x.font = '600 22px Arial'; x.fillText('Hus / Building', 60, 270);
  x.font = '18px Arial';
  ['Hus R', 'Hus T', 'Hus U', 'Universitetsbiblioteket', 'Studentcentrum', 'Studenttorget', 'Restaurang', 'Cafeteria', 'Omega', 'Kårhuset', 'Parkering', 'Busshållplats'].forEach((t, i) => { x.fillText(t, 60, 310 + i * 38); x.fillRect(330, 304 + i * 38, 40, 2); });
  // the map: campus buildings in red, the rest grey, campus ground pale
  const box = [-140, -200, 150, 180], mx = 460, my = 240, mw = W - mx - 60, mh = 560;
  const P = ([px, pz]) => [mx + (px - box[0]) / (box[2] - box[0]) * mw, my + (pz - box[1]) / (box[3] - box[1]) * mh];
  const poly = (pts, fill) => { x.beginPath(); pts.forEach((p, i) => { const [a, b] = P(p); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.fillStyle = fill; x.fill(); };
  x.save(); x.beginPath(); x.rect(mx, my, mw, mh); x.clip();
  x.fillStyle = '#c9cfd2'; x.fillRect(mx, my, mw, mh);
  for (const a of DATA.areas) if (a.k === 'campus') poly(a.pts, '#e4e7e8'); else if (a.k === 'park' || a.k === 'pitch') poly(a.pts, '#cfe0a8');
  x.strokeStyle = '#ffffff'; x.lineCap = 'round';
  for (const r of DATA.roads) { x.lineWidth = Math.max(3, r.w * 1.2); x.beginPath(); r.pts.forEach((p, i) => { const [a, b] = P(p); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); }
  for (const b of DATA.buildings) poly(b.pts, b.campus ? '#d9442f' : '#a9b1b5');
  x.restore();
  x.fillStyle = '#d9442f'; x.beginPath(); const [hx, hy] = P(MAPSIGN.p); x.arc(hx, hy, 10, 0, 7); x.fill(); x.font = '700 18px Arial'; x.fillText('Du är här', hx + 14, hy + 6);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const g = new THREE.Group(), white = mat('#f4f4f2'), face = glow(mat('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.05 }), 0.05, 0.6);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.95, 0.9), [white, white, white, white, face, face]); body.position.y = 0.55 + 0.98; g.add(body);
  box2(g, 2.7, 0.55, 1.0, mat('#9c9d99'), 0, 0.27, 0);
  box2(g, 2.62, 0.06, 0.92, mat('#2c3134'), 0, 2.52, 0);
  for (const dx of [-0.8, 0.7]) box2(g, 0.35, 0.25, 0.3, mat('#2c3134'), dx, 2.67, 0);      // the lamps on top
  // just past the cycle path you cross coming in from Vasagatan, on the right of the walk, facing the people walking in
  g.position.set(MAPSIGN.p[0], 0, MAPSIGN.p[1]); g.rotation.y = Math.atan2(-MAPSIGN.d[0], -MAPSIGN.d[1]);
  scene.add(shade(g));
  const [lx, lz] = [MAPSIGN.p[0] - MAPSIGN.r[0] * 1.9 + MAPSIGN.d[0] * 0.3, MAPSIGN.p[1] - MAPSIGN.r[1] * 1.9 + MAPSIGN.d[1] * 0.3];   // the lamp post right beside it
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.6, 6), mat('#b9bec2', { metalness: 0.6, roughness: 0.4 })); pole.position.set(lx, 2.3, lz); scene.add(pole);
  ob(MAPSIGN.p[0], MAPSIGN.p[1], 1.5); ob(MAPSIGN.p[0] + MAPSIGN.r[0] * 1.0, MAPSIGN.p[1] + MAPSIGN.r[1] * 1.0, 1.0); ob(MAPSIGN.p[0] - MAPSIGN.r[0] * 1.0, MAPSIGN.p[1] - MAPSIGN.r[1] * 1.0, 1.0); ob(lx, lz, 0.4);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.15, 0.22, 16), glow(mat('#d9dcdf', { emissive: '#ffd59a', emissiveIntensity: 0.1 }), 0.1, 2.2)); head.position.set(lx, 4.7, lz); scene.add(head);
}
const box2 = (g, w, h, d, m, x, y, z) => box(w, h, d, m, x, y, z, g);

// bus shelters at the Universitetet stops on Vasagatan: glass back and sides, dark steel frame, flat roof, bench, stop sign
function busShelters(scene, DATA) {
  const CAR = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified']);
  const steel = mat('#2c3236', { metalness: 0.5, roughness: 0.45 });
  const glassM = new THREE.MeshStandardMaterial({ color: '#c8d8dd', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.3, depthWrite: false });
  const c = document.createElement('canvas'); c.width = 256; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = '#1f5fa8'; x.fillRect(0, 0, 256, 200); x.fillStyle = '#fff'; x.fillRect(48, 50, 160, 90); x.fillStyle = '#1f5fa8'; x.fillRect(62, 62, 132, 40);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(85, 150, 16, 0, 7); x.arc(171, 150, 16, 0, 7); x.fill();
  x.fillStyle = '#f4f4f2'; x.fillRect(0, 200, 256, 120); x.fillStyle = '#222'; x.font = '700 30px Arial'; x.fillText('Universitetet', 22, 272);
  const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace;
  const done = [];
  for (const sp of DATA.stops) if (sp.name === 'Universitetet' && !done.some(q => Math.hypot(q[0] - sp.p[0], q[1] - sp.p[1]) < 20)) {
    done.push(sp.p);
    let best = null;
    for (const r of DATA.roads) if (CAR.has(r.t)) for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz; if (!L2) continue;
      const t = Math.max(0, Math.min(1, ((sp.p[0] - a[0]) * dx + (sp.p[1] - a[1]) * dz) / L2)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(sp.p[0] - px, sp.p[1] - pz);
      if (!best || d < best.d) best = { d, px, pz, dx, dz, w: r.w };
    }
    if (!best) continue;
    const L = Math.hypot(best.dx, best.dz), ux = best.dx / L, uz = best.dz / L; let nx = -uz, nz = ux;
    // stand on the library (campus) side of the street
    if ((sp.p[0] - best.px) * nx + (sp.p[1] - best.pz) * nz < 0 && best.d > 0.5) { nx = -nx; nz = -nz; }
    if (best.d <= 0.5 && (-60 - best.px) * nx + (-10 - best.pz) * nz < 0) { nx = -nx; nz = -nz; }
    const off = best.w / 2 + 2.6, g = new THREE.Group(), W = 5, D = 1.6, H = 2.6;
    for (const sx of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) box(0.1, H, 0.1, steel, sx, H / 2, z, g);
    box(W + 0.5, 0.15, D + 0.6, steel, 0, H + 0.07, 0.15, g);                     // roof
    box(W, H - 0.3, 0.04, glassM, 0, (H - 0.3) / 2 + 0.15, -D / 2, g);            // back
    for (const sx of [-W / 2, W / 2]) box(0.04, H - 0.3, D * 0.9, glassM, sx, (H - 0.3) / 2 + 0.15, -0.05, g);
    box(W - 0.6, 0.05, 0.4, mat('#a5774a'), 0, 0.48, -D / 2 + 0.3, g); box(0.06, 0.46, 0.3, steel, -1.6, 0.24, -D / 2 + 0.3, g); box(0.06, 0.46, 0.3, steel, 1.6, 0.24, -D / 2 + 0.3, g);
    box(1.2, 1.8, 0.06, glow(mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.15 }), 0.15, 0.9), W / 2 - 0.9, 1.3, -D / 2 + 0.05, g);   // timetable / ad panel
    const pole = box(0.08, 3.0, 0.08, mat('#9aa0a4', { metalness: 0.6 }), W / 2 + 1.2, 1.5, D / 2, g);
    const sm = mat('#ffffff', { map: st });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.75, 0.04), [steel, steel, steel, steel, sm, sm]); sign.position.set(W / 2 + 1.2, 2.75, D / 2); g.add(sign);
    g.position.set(best.px + nx * off, 0, best.pz + nz * off);
    g.rotation.y = Math.atan2(-nx, -nz);                                            // open side faces the road
    scene.add(shade(g));
  }
}

// Södra huset: tall yellow-framed glass bays rising above the roof, the wordmark on the front towards the campus,
// a timber entrance canopy with a glass roof and its totem
function sodra(scene, b, inPoly) {
  const P = b.pts, yel = mat('#dca54a'), gl = WARM_GLASS(), cap = mat('#3a4044');
  let front = null;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; if (mz < 112 || L < 12) continue;
    let nx = dz / L, nz = -dx / L; if (inPoly(mx + nx * 0.15, mz + nz * 0.15, P)) { nx = -nx; nz = -nz; }
    const ry = Math.atan2(nx, nz);
    for (let t = 6; t < L - 4; t += 13) {                                    // glass bays
      const g = new THREE.Group(); const bw = t % 26 < 13 ? 4.2 : 3.2, top = b.h + (bw > 4 ? 2.2 : 1.2);
      box(bw, top - 8.9, 1.3, gl, 0, 8.9 + (top - 8.9) / 2, 0.55, g);
      for (const sx of [-bw / 2, -bw / 6, bw / 6, bw / 2]) box(0.14, top - 8.9, 1.35, yel, sx, 8.9 + (top - 8.9) / 2, 0.55, g);
      for (let y = 8.9; y <= top; y += 1.15) box(bw + 0.1, 0.12, 1.35, yel, 0, y, 0.55, g);
      box(bw + 0.4, 0.3, 1.8, cap, 0, top + 0.15, 0.55, g);
      g.position.set(p[0] + dx / L * t, 0, p[1] + dz / L * t); g.rotation.y = ry; scene.add(shade(g));
    }
    if (nz < -0.3 && (!front || L > front.L)) front = { p, dx, dz, L, nx, nz, ry };
  }
  if (!front) return;
  const { p, dx, dz, L, nx, nz, ry } = front, at = t => [p[0] + dx / L * t, p[1] + dz / L * t];
  // wordmark high on the front
  const tex = new THREE.CanvasTexture(logoCanvas(1024, 512)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const lg = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), glow(new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.3 }), 0.3, 1.3));
  const [lx, lz] = at(L * 0.3); lg.position.set(lx + nx * 0.12, b.h - 2.3, lz + nz * 0.12); lg.rotation.y = ry; scene.add(lg);
  // entrance canopy: light timber posts, glass roof on a dark frame
  const g = new THREE.Group(), wood = mat('#c99a63', { roughness: 0.7 }), dark = mat('#2c3134');
  for (const sx of [-3, 3]) { box(0.35, 3.2, 0.35, wood, sx, 1.6, 4.2, g); box(0.4, 0.3, 0.4, mat('#9c9d99'), sx, 0.15, 4.2, g); }
  box(6.8, 0.3, 0.35, wood, 0, 3.3, 4.2, g); for (const sx of [-3, 0, 3]) box(0.2, 0.25, 4.4, wood, sx, 3.45, 2.1, g);
  box(7.2, 0.08, 4.8, new THREE.MeshStandardMaterial({ color: '#cfe0e4', transparent: true, opacity: 0.45 }), 0, 3.62, 2.1, g); box(7.3, 0.12, 0.12, dark, 0, 3.6, 4.5, g);
  box(3.2, 2.6, 0.2, WARM_GLASS(), 0, 1.3, 0.15, g);
  totem(g, ['Södra huset'], 4.5, 5.5);
  const [ex, ez] = at(L * 0.62); g.position.set(ex, 0, ez); g.rotation.y = ry; scene.add(shade(g));
}

// the restaurant terrace along white U on the square: raised on a stone wall, wide steps, wooden tables,
// the white sculpture by the steps, steel benches and heather bowls below on the square
function restaurantTerrace(scene) {
  const A = [-23, -53], U = [0.377, 0.925], N = [-0.925, 0.377], ry = Math.atan2(N[0], N[1]);
  const at = (t, o) => [A[0] + U[0] * t + N[0] * o, A[1] + U[1] * t + N[1] * o];
  const g = new THREE.Group(), stone = mat('#a7a59f'), deck = mat('#8a7f74', { roughness: 0.9 }), Hh = 0.9, L = 26, D = 6.5;
  // local frame: x along the facade, z out onto the square
  box(L, Hh, D, [stone, stone, deck, stone, stone, stone], L / 2, Hh / 2, D / 2, g);
  for (const sx of [6, 19]) for (let i = 0; i < 4; i++) box(5, Hh - i * 0.225, 0.4, stone, sx, (Hh - i * 0.225) / 2, D + 0.2 + i * 0.4, g);   // wide steps
  box(L, 0.05, 0.05, mat('#9aa0a4', { metalness: 0.6 }), L / 2, Hh + 1.0, D - 0.1, g);                                 // rail
  for (let x = 0.5; x < L; x += 2.5) if (Math.abs(x - 6) > 3 && Math.abs(x - 19) > 3) box(0.05, 1.0, 0.05, mat('#9aa0a4', { metalness: 0.6 }), x, Hh + 0.5, D - 0.1, g);
  g.position.set(A[0], 0, A[1]); g.rotation.y = Math.atan2(U[0], U[1]) - Math.PI / 2;
  scene.add(shade(g));
  // the restaurant glazing: a glass front in dark timber frames along the facade, warm room behind, canopy above
  const cafeT = interiorTexture('cafe'), cafeM = glow(mat('#ffffff', { map: cafeT, emissive: '#ffffff', emissiveMap: cafeT, emissiveIntensity: 0.5 }), 0.5, 1.2);
  const fr = mat('#4b3424', { roughness: 0.7 }), skin2 = new THREE.MeshStandardMaterial({ color: '#c7d6da', roughness: 0.03, metalness: 0.45, transparent: true, opacity: 0.2, depthWrite: false });
  const cg = new THREE.Group(), GH2 = 3.5;
  box(L, GH2, 0.1, cafeM, L / 2, Hh + GH2 / 2, 0.15, cg);                               // the room seen inside
  box(L, GH2, 0.05, skin2, L / 2, Hh + GH2 / 2, 1.3, cg);                              // glass front
  box(L, 0.08, 1.2, mat('#8a7f74'), L / 2, Hh + 0.02, 0.75, cg);
  for (let xx = 0; xx <= L; xx += 1.75) box(0.12, GH2, 0.14, fr, xx, Hh + GH2 / 2, 1.3, cg);
  for (const yy of [Hh + 0.05, Hh + 2.5, Hh + GH2]) box(L, 0.12, 0.14, fr, L / 2, yy, 1.3, cg);
  for (const sx of [0, L]) box(0.1, GH2, 1.2, fr, sx, Hh + GH2 / 2, 0.75, cg);
  box(L + 0.6, 0.25, 2.6, mat('#2f3437'), L / 2, Hh + GH2 + 0.15, 1.2, cg);             // canopy
  const dl = downlightTexture(), dlM = glow(mat('#ffffff', { map: dl, emissive: '#ffffff', emissiveMap: dl, emissiveIntensity: 0.6 }), 0.6, 1.8);
  box(L, 0.02, 1.15, dlM, L / 2, Hh + GH2 - 0.02, 0.75, cg);
  cg.position.copy(g.position); cg.rotation.y = g.rotation.y; scene.add(shade(cg));
  // tables on the terrace
  for (let i = 0; i < 6; i++) for (const o of [2.9, 5.0]) { const [x, z] = at(2.5 + i * 4.2, o); const t = new THREE.Group(); scene.add(t); picnic(t, 0, 0, ry + Math.PI / 2); t.position.set(x, Hh, z); }
  // the white sculpture by the steps
  // polished steel drop: a wide round belly drawn up into a point, on a low dark base
  const prof = new THREE.SplineCurve([[0.001, 0], [0.3, 0.01], [0.44, 0.14], [0.47, 0.32], [0.4, 0.5], [0.26, 0.66], [0.14, 0.8], [0.06, 0.93], [0.015, 1.03], [0.001, 1.08]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40);
  const sc = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), new THREE.MeshStandardMaterial({ color: '#e9ecef', metalness: 1, roughness: 0.08 }));
  const [sx, sz] = at(25, D - 0.6); sc.position.set(sx, Hh, sz); sc.castShadow = true; scene.add(sc);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.08, 24), mat('#2e3236')); base.position.set(sx, Hh + 0.04, sz); scene.add(base);
  // steel benches on the square in front, backs to the terrace, and heather bowls
  for (const t of [2, 12.5, 25.5]) { const [x, z] = at(t, D + 2.6); bench(scene, x, z, ry, true); }
  for (const t of [3.2, 9, 16, 22]) { const [x, z] = at(t, D + 0.9); planterAt(scene, x, z); }
}
function planterAt(scene, x, z) { ob(x, z, 1); const g = new THREE.Group(); planter(g, 0, 0); g.position.set(x, 0, z); scene.add(shade(g)); }

// along R's front under the bridge: a low planted strip in the ground (no benches) and bike racks
function rFrontPlanting(scene, R, inPoly) {
  const P = R.pts, shrub = mat('#7a4330', { roughness: 1 }), soil = mat('#4b3b30', { roughness: 1 }), steel = mat('#9aa0a4', { metalness: 0.6 });
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; if (L < 3 || mz < -8 || mz > 32 || mx > 16) continue;
    let nx = dz / L, nz = -dx / L; if (inPoly(mx + nx * 0.15, mz + nz * 0.15, P)) { nx = -nx; nz = -nz; }
    const ry = -Math.atan2(dz, dx), o = 1.6;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(L - 1, 0.12, 1.4), soil); bed.position.set(mx + nx * o, 0.06, mz + nz * o); bed.rotation.y = ry; scene.add(bed);
    const h = new THREE.Mesh(new THREE.BoxGeometry(L - 1.4, 0.5, 0.9), shrub); h.position.set(mx + nx * o, 0.37, mz + nz * o); h.rotation.y = ry; h.castShadow = true; scene.add(h);
    if (L > 6) for (let t = -L / 2 + 2; t < L / 2 - 1.5; t += 1.2) {             // a row of bike hoops in front of the strip
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 6, 12, Math.PI), steel);
      hoop.position.set(mx + dx / L * t + nx * 3.4, 0, mz + dz / L * t + nz * 3.4); hoop.rotation.y = ry + Math.PI / 2; scene.add(hoop);
    }
  }
}

// the walk from the bus stop along the library's street side: square setts with fine gravel between (for the snow),
// a row of bare trees, the grey vent drums by T; the short stretch from the cycle path in is plain asphalt
function libraryWalk(scene) {
  const flatP = (P, y, m, uvScale) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    if (uvScale) { const pos = g.attributes.position, uv = new Float32Array(pos.count * 2); for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / uvScale; uv[i * 2 + 1] = pos.getZ(i) / uvScale; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    const ms = new THREE.Mesh(g, m); ms.receiveShadow = true; scene.add(ms);
  };
  const quadUV = (u0, u1, v0, v1) => [libW(u0, v0), libW(u1, v0), libW(u1, v1), libW(u0, v1)];
  // setts and gravel
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#a9a69f'; x.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2500; k++) { const g2 = 120 + r() * 80 | 0; x.fillStyle = `rgb(${g2},${g2 - 4},${g2 - 10})`; x.fillRect(r() * 256, r() * 256, 2, 2); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const l = 62 + r() * 8; x.fillStyle = `hsl(30,4%,${l}%)`; x.fillRect(i * 64 + 6, j * 64 + 6, 52, 52); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  flatP(quadUV(-30, LIB.u0 - 0.3, -46, LIB.v1 + 3), 0.05, mat('#ffffff', { map: t, roughness: 0.95 }), 2.4);
  const curb = mat('#d8d8d4');
  flatP(quadUV(-30.3, -30, -46, LIB.v1 + 3), 0.06, curb);                                              // thin edging along the walk
  const bark = mat('#5a5048', { roughness: 1 });
  // the way in from Vasagatan is an asphalt road along the library front, up to the square;
  // a brick pavement with caged trees along the library, the car park entrance off to the right
  const A0 = [-91, 25.5], B = [-64, 13.2], d = [B[0] - A0[0], B[1] - A0[1]], L = Math.hypot(...d), u = [d[0] / L, d[1] / L], nn = [-u[1], u[0]];
  const A = [A0[0] - u[0] * 9, A0[1] - u[1] * 9], C = [B[0] + u[0] * 30, B[1] + u[1] * 30], o = (p, k) => [p[0] + nn[0] * k, p[1] + nn[1] * k];
  const asphalt = mat('#5f636a', { roughness: 0.9 });
  flatP([o(A, -3.2), o(B, -6.2), o(C, -6.2), o(C, 1.5), o(B, 10.5), o(A0, 10.5), o(A, 3.4)], 0.087, asphalt);
  // brick pavement along the library and its curb
  const bc = document.createElement('canvas'); bc.width = bc.height = 128; const bx = bc.getContext('2d'); bx.fillStyle = '#5b4a45'; bx.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { bx.fillStyle = `hsl(10,${10 + r() * 6}%,${38 + r() * 8}%)`; bx.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); }
  const bt = new THREE.CanvasTexture(bc); bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.colorSpace = THREE.SRGBColorSpace;
  flatP(quadUV(LIB.u0 - 3, LIB.u1 + 2, LIB.v1 + 0.2, LIB.v1 + 4.2), 0.098, mat('#ffffff', { map: bt, roughness: 0.9 }), 1.6);
  flatP(quadUV(LIB.u0 - 3, LIB.u1 + 2, LIB.v1 + 4.2, LIB.v1 + 4.45), 0.1, curb);
  // a pale stone footpath from the crossing to the map sign, on the car park side
  flatP([o(A0, 4.6), o(B, 4.6), o(B, 6.4), o(A0, 6.4)], 0.088, mat('#a9aaa6', { roughness: 0.9 }));
  // white squares where the cycle path crosses the road
  for (const side of [-1.6, 1.6]) for (let k = -3; k <= 10; k += 1.2) { const c0 = o([A0[0] + u[0] * (7.6 + side), A0[1] + u[1] * (7.6 + side)], k);
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), mat('#f2f2ee')); sq.rotation.x = -Math.PI / 2; sq.position.set(c0[0], 0.1, c0[1]); scene.add(sq); }
  // caged trees along the curb
  const cage = mat('#1f2326', { metalness: 0.5 });
  for (let uu = LIB.u0 - 1; uu <= LIB.u1 + 1; uu += 8) { const [tx, tz] = libW(uu, LIB.v1 + 3.4);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 4), cage); bar.position.set(tx + Math.cos(a) * 0.35, 0.9, tz + Math.sin(a) * 0.35); scene.add(bar); }
    const tg = new THREE.Group(), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 3.4, 6), bark); tr.position.y = 1.7; tg.add(tr);
    for (let k = 0; k < 7; k++) { const a = k * 0.9 + r(), len = 1.6 + r() * 1.3, br = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, len, 5), bark), tilt = 0.5 + r() * 0.4;
      br.position.set(Math.cos(a) * Math.sin(tilt) * len / 2, 3 + r() * 0.8 + Math.cos(tilt) * len / 2, Math.sin(a) * Math.sin(tilt) * len / 2); br.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); tg.add(br); }
    tg.position.set(tx, 0, tz); scene.add(shade(tg)); ob(tx, tz, 1.1); }
  // bare trees, like the rest of the campus in winter
  for (let v = -40; v <= LIB.v1; v += 6.5) {
    const [px, pz] = libW(-23.5 + r() * 1.2, v + r() * 1.5), g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 3, 6), bark); tr.position.y = 1.5; g.add(tr);
    for (let k = 0; k < 7; k++) { const a = k * 0.9 + r(), len = 1.6 + r() * 1.2, br = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.07, len, 5), bark);
      const tilt = 0.6 + r() * 0.4; br.position.set(Math.cos(a) * Math.sin(tilt) * len / 2, 2.6 + r() * 0.8 + Math.cos(tilt) * len / 2, Math.sin(a) * Math.sin(tilt) * len / 2);
      br.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); g.add(br); }
    g.position.set(px, 0, pz); scene.add(shade(g)); ob(px, pz, 1.1);
  }
  for (const v of [-20, -25]) { const [px, pz] = libW(-24.6, v); ob(px, pz, 1.6); const dm = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.6, 20), mat('#9fa3a6', { roughness: 0.6 })); dm.position.set(px, 1.8, pz); dm.castShadow = true; scene.add(dm);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.25, 20), mat('#7d8184')); cap.position.set(px, 3.7, pz); scene.add(cap); }
}

// the courtyard behind T/U: a long narrow water channel with a stone rim, lawns on both sides, benches along the walk
function courtyard(scene) {
  const O = [-84, -119.5], U = [0.354, 0.936], N = [0.936, -0.354], L = 59.3;
  const at = (t, o) => [O[0] + U[0] * t + N[0] * o, O[1] + U[1] * t + N[1] * o];
  const quad = (t0, t1, o0, o1, y, m) => { const P = [at(t0, o0), at(t1, o0), at(t1, o1), at(t0, o1)];
    const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const ms = new THREE.Mesh(g, m); ms.receiveShadow = true; scene.add(ms); };
  const grass = mat('#6f9a4a', { roughness: 1 });
  quad(0, L, 3.4, 11, 0.04, grass); quad(0, L, -6.6, -14, 0.04, grass);
  const rim = mat('#b5b3ad'), ry = -Math.atan2(U[1], U[0]);
  for (const o of [-2.9, 2.6]) { const [x, z] = at(L / 2, o); const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.35, 0.6), rim); m.position.set(x, 0.17, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); }
  for (const t of [0, L]) { const [x, z] = at(t, -0.15); const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 6.1), rim); m.position.set(x, 0.17, z); m.rotation.y = ry; scene.add(m); }
  for (const t of [8, 20, 34, 48]) { const [x, z] = at(t, -15.2); bench(scene, x, z, Math.atan2(N[0], N[1]), true); }
}

function studentkarTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 128);
    x.fillStyle = '#29abe2'; x.fillRect(12, 14, 100, 100); x.fillStyle = '#ffffff';
    for (const [y, w] of [[34, 12], [62, 13], [90, 12]]) { x.beginPath(); x.moveTo(12, y + w); x.bezierCurveTo(40, y - 8, 70, y + 22, 112, y - 6); x.lineTo(112, y + 4); x.bezierCurveTo(72, y + 30, 40, y + 2, 12, y + w + 12); x.closePath(); x.fill(); }
    x.fillStyle = '#111'; x.font = '900 46px Arial'; x.fillText('MÄLARDALENS', 128, 62); x.font = '800 30px Arial'; x.textAlign = 'center'; x.fillText('STUDENTKÅR', 318, 108);
    x.fillRect(132, 97, 56, 3); x.fillRect(448, 97, 56, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Kårhuset details: wide eaves with a timber soffit, the tall glass bay with yellow frames and its own gable, the banner, bike racks
function karhuset(scene, b, inPoly) {
  const P = b.pts, h = b.h, soffit = mat('#c9965a', { roughness: 0.7 }), roofM = mat('#5b5f63'), yel = mat('#e2ad2a');
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; let nx = dz / L, nz = -dx / L; if (inPoly(mx + nx * 0.15, mz + nz * 0.15, P)) { nx = -nx; nz = -nz; }
    const e = new THREE.Mesh(new THREE.BoxGeometry(L + 3, 0.35, 2.2), [roofM, roofM, roofM, soffit, roofM, roofM]);
    e.position.set(mx + nx * 1.1, h + 0.15, mz + nz * 1.1); e.rotation.y = -Math.atan2(dz, dx); e.castShadow = true; scene.add(e);
  }
  // the sloping metal roof strip that runs round the house between the two floors
  { const cm = mat('#7a7f83', { metalness: 0.5, roughness: 0.5 }), tA = [73.7, -31.8], tC = [114.4, -48.9], tL = Math.hypot(tC[0] - tA[0], tC[1] - tA[1]);
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); if (L < 2) continue;
      let nx = dz / L, nz = -dx / L; const mx0 = (p[0] + q[0]) / 2, mz0 = (p[1] + q[1]) / 2; if (inPoly(mx0 + nx * 0.15, mz0 + nz * 0.15, P)) { nx = -nx; nz = -nz; }
      const isFront = Math.abs(p[0] - tA[0]) < 0.5 && Math.abs(q[0] - tC[0]) < 0.5;
      const spans = isFront ? [[0, tL * 0.28 - 4.6], [tL * 0.28 + 4.6, L]] : [[0, L]];
      for (const [t0, t1] of spans) { const tm = (t0 + t1) / 2, cx = p[0] + dx / L * tm, cz = p[1] + dz / L * tm;
        const e = new THREE.Mesh(new THREE.BoxGeometry(t1 - t0, 0.12, 1.5), cm); e.position.set(cx + nx * 0.75, 3.55, cz + nz * 0.75); const ry = -Math.atan2(dz, dx), lz = [-dz / L, dx / L]; e.rotation.set(0, ry, 0); e.rotateX(0.3 * Math.sign(nx * lz[0] + nz * lz[1])); e.castShadow = true; scene.add(e);
        const gut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, t1 - t0, 6), mat('#c9ccce', { metalness: 0.6 })); gut.rotation.z = Math.PI / 2; gut.rotation.y = -Math.atan2(dz, dx); gut.position.set(cx + nx * 1.5, 3.3, cz + nz * 1.5); scene.add(gut); }
    } }
  // low pitched roof over the main wing
  const rg = gableRoof({ pts: [[73.7, -31.8], [114.4, -48.9], [122.5, -29.4], [81.8, -12.3]] }, h + 0.3); const rm = new THREE.Mesh(rg, roofM); rm.scale.y = 0.6; rm.position.y = (h + 0.3) * 0.4; rm.castShadow = true; scene.add(rm);
  // the glass bay on the west front
  const a = [73.7, -31.8], c = [114.4, -48.9], L = Math.hypot(c[0] - a[0], c[1] - a[1]), u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], n = [-u[1], u[0]];
  const nn = inPoly(a[0] + u[0] * L / 2 + n[0] * 0.3, a[1] + u[1] * L / 2 + n[1] * 0.3, P) ? [-n[0], -n[1]] : n;
  const g = new THREE.Group(), BW = 7.4, BH = h + 3.5, gl = WARM_GLASS(), red = mat('#a63a2c');
  // the entrance tower: falu-red boarding in a yellow grid, a narrow glazed column in yellow frames either side,
  // the blue barred double doors under a small canopy, opening-hours boards in the glass, the square union sign high up
  for (const sx of [-2.45, 2.45]) {
    box(1.1, BH, 1.6, gl, sx, BH / 2, 0.8, g);
    for (const dx of [-0.55, 0.55]) box(0.16, BH, 1.7, yel, sx + dx, BH / 2, 0.8, g);
    for (let y = 0.1; y < BH; y += 1.1) box(1.2, 0.14, 1.7, yel, sx, y, 0.8, g);
    { const c = document.createElement('canvas'); c.width = 96; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#121416'; x.fillRect(0, 0, 96, 128);
      x.fillStyle = '#fff'; x.font = '700 13px Arial'; x.fillText('ÖPPETTIDER', 8, 20); x.font = '9px Arial'; ['Café', 'Mån–Fre', 'Pub', 'Ons, Tor, Fre'].forEach((t, i) => x.fillText(t, 8, 44 + i * 18));
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const bd = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), mat('#fff', { map: t })); bd.position.set(sx, 1.5, 1.66); g.add(bd); }
  }
  box(3.8, BH, 1.4, red, 0, BH / 2, 0.7, g);
  for (let y = 3.9; y < BH; y += 1.25) box(3.8, 0.12, 0.05, yel, 0, y, 1.42, g);
  for (const dx of [-0.95, 0, 0.95]) box(0.12, BH - 3.9, 0.05, yel, dx, 3.9 + (BH - 3.9) / 2, 1.43, g);
  box(4.6, 0.15, 1.5, mat('#8a8f93', { metalness: 0.5 }), 0, 3.4, 2.1, g);
  box(3.6, 3.15, 0.1, mat('#5aa6e0'), 0, 1.58, 1.42, g);
  for (let i = 0; i < 16; i++) box(0.05, 2.9, 0.06, mat('#d9ecfa'), -1.65 + i * 0.22, 1.55, 1.5, g);
  box(0.04, 2.9, 0.08, mat('#2a4a6a'), 0, 1.55, 1.52, g);
  box(0.55, 0.08, 0.02, glow(mat('#ffb36b', { emissive: '#ffb36b', emissiveIntensity: 0.8 }), 0.8, 2.2), 0, 3.3, 2.02, g);
  { const c = document.createElement('canvas'); c.width = 256; c.height = 300; const x = c.getContext('2d');
    x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, 256, 300); x.fillStyle = '#1c2e5a'; x.fillRect(22, 44, 212, 212);
    for (const [y, col] of [[80, '#2a7fd4'], [140, '#1f63b8'], [200, '#3a9be8']]) { x.fillStyle = col; x.beginPath(); x.moveTo(22, y + 30); x.bezierCurveTo(80, y - 30, 150, y + 40, 234, y - 10); x.lineTo(234, y + 18); x.bezierCurveTo(150, y + 66, 80, y, 22, y + 58); x.closePath(); x.fill(); }
    x.fillStyle = '#16233f'; x.font = '900 27px Arial'; x.textAlign = 'center'; x.fillText('MÄLARDALENS', 128, 32); x.fillText('STUDENTKÅR', 128, 288);
    const t = studentkarTex(); t.image = c; t.needsUpdate = true;
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.7), mat('#fff', { map: t })); sg.position.set(0, BH - 2.4, 1.46); g.add(sg);
    box(2.45, 2.85, 0.06, mat('#c9ccce', { metalness: 0.4 }), 0, BH - 2.4, 1.42, g); }
  const gs = new THREE.Shape([new THREE.Vector2(-BW / 2 - 1.6, 0), new THREE.Vector2(BW / 2 + 1.6, 0), new THREE.Vector2(0, 2.2)]);
  const gg = new THREE.ExtrudeGeometry(gs, { depth: 5, bevelEnabled: false }); gg.translate(0, BH, -2.4);
  g.add(new THREE.Mesh(gg, [roofM, soffit]));
  { const tri = new THREE.Shape([new THREE.Vector2(-BW / 2 + 0.2, 0), new THREE.Vector2(BW / 2 - 0.2, 0), new THREE.Vector2(0, 1.9)]); const tm = new THREE.Mesh(new THREE.ShapeGeometry(tri), red); tm.position.set(0, BH, 1.42); g.add(tm); }
  // in front: a paved apron at the doors, the red gravel walk with the student associations' painted roundels,
  // a grass strip at the kerb with two white flagpoles and a lamp, black urns by the doors, a clipped conifer and round shrubs
  { const gravel = mat('#7d5446', { roughness: 1 }), pave = mat('#8a6a5e', { roughness: 0.9 }), grass = mat('#6e8a48', { roughness: 1 });
    const flat = (w, d, m, x0, z0, y) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); f.rotation.x = -Math.PI / 2; f.position.set(x0, y, z0); f.receiveShadow = true; g.add(f); };
    flat(46, 6, gravel, 4, 3.2, 0.13); flat(5.6, 6, pave, 0, 3.2, 0.14); flat(46, 2.2, grass, 4, 7.3, 0.135);
    box(46, 0.2, 0.25, mat('#b8b4ac'), 4, 0.1, 8.45, g);
    const disc = (cx, cz, rad, draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#7d5446'; x.fillRect(0, 0, 256, 256);
      x.fillStyle = '#efefe8'; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill(); draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.CircleGeometry(rad, 32), mat('#fff', { map: t, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.set(cx, 0.145, cz); g.add(m); };
    const ring = (x, col, r1) => { x.fillStyle = col; x.beginPath(); x.arc(128, 128, r1, 0, 7); x.fill(); };
    disc(-5.2, 4.6, 1.3, x => { ring(x, '#2c7a4a', 104); x.strokeStyle = '#efefe8'; x.lineWidth = 6; for (let k = 0; k < 3; k++) { x.beginPath(); x.ellipse(128, 128, 70, 26, k * 1.05, 0, 7); x.stroke(); } });
    disc(4.6, 4.8, 0.9, x => { ring(x, '#2b4f8a', 100); x.strokeStyle = '#efefe8'; x.lineWidth = 10; x.beginPath(); x.moveTo(80, 170); x.lineTo(128, 70); x.lineTo(176, 170); x.stroke(); });
    disc(8.2, 4.4, 0.95, x => { ring(x, '#efefe8', 100); x.fillStyle = '#3a3a3a'; x.fillRect(70, 100, 116, 18); for (let k = 0; k < 4; k++) x.fillRect(80 + k * 28, 118, 10, 50); x.fillRect(66, 168, 124, 14); });
    disc(12.5, 4.6, 1.6, x => { ring(x, '#2f8a4a', 108); x.strokeStyle = '#efefe8'; x.lineWidth = 7; x.beginPath(); x.arc(128, 128, 60, 0, 7); x.stroke(); x.beginPath(); x.moveTo(68, 128); x.lineTo(188, 128); x.stroke(); });
    disc(-9.5, 4.2, 0.9, x => { ring(x, '#3aa0b8', 100); x.fillStyle = '#efefe8'; for (let k = 0; k < 6; k++) x.fillRect(70 + k * 20, 100 - (k % 2) * 18, 10, 60 + (k % 2) * 36); });
    disc(16.5, 4.3, 1.0, x => { ring(x, '#e0b52a', 104); x.fillStyle = '#2b2b2b'; x.font = '900 34px Arial'; x.textAlign = 'center'; x.fillText('★', 128, 140); });
    disc(20.5, 4.6, 1.2, x => { ring(x, '#efefe8', 110); ring(x, '#3e9a52', 80); ring(x, '#e6b830', 40); });
    disc(-13.5, 4.6, 1.1, x => { ring(x, '#c94d3a', 100); x.fillStyle = '#efefe8'; x.beginPath(); x.arc(128, 128, 40, 0, 7); x.fill(); });
    const white = mat('#f2f2ee', { metalness: 0.3 });
    for (const sx of [-6.3, 6.3]) { const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 11, 8), white); fp.position.set(sx, 5.5, 7.1); fp.castShadow = true; g.add(fp); const k = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), white); k.position.set(sx, 11.05, 7.1); g.add(k); }
    { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.6, 8), mat('#8c9296', { metalness: 0.5 })); pl.position.set(2.7, 2.3, 6.6); g.add(pl);
      const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.12, 0.24, 18), glow(mat('#e8eaec', { emissive: '#ffe2b0', emissiveIntensity: 0.15 }), 0.15, 2.6)); hd.position.set(2.7, 4.7, 6.6); g.add(hd); }
    const urn = mat('#1d1f21', { metalness: 0.4 });
    for (const sx of [-2.0, 2.6]) { const u2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.6, 12), urn); u2.position.set(sx, 0.4, 2.7); g.add(u2); }
    box(0.5, 0.95, 0.45, mat('#2b2f31'), 4.2, 0.48, 2.3, g);
    const conM = mat('#2f5236', { roughness: 1 }), bushM = mat('#38553a', { roughness: 1 });
    { const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.75, 4.2, 10), conM); cn.position.set(4.6, 2.1, 2.0); cn.castShadow = true; g.add(cn); }
    for (const [bx, bs] of [[6.5, 1.2], [8.6, 1.0], [10.6, 1.3], [13, 1.1]]) { const bu = new THREE.Mesh(new THREE.SphereGeometry(bs, 12, 8), bushM); bu.scale.y = 0.85; bu.position.set(bx, bs * 0.8, 1.5); bu.castShadow = true; g.add(bu); }
  }
  // the A-board by the door
  { const c = document.createElement('canvas'); c.width = 200; c.height = 300; const x = c.getContext('2d');
    x.fillStyle = '#1fb0ec'; x.fillRect(0, 0, 200, 300); x.fillStyle = '#fff'; x.font = '900 20px Arial'; x.fillText('MISSING OUT THE', 12, 32); x.fillText('BENEFITS OF A', 12, 56); x.fillText('MEMBER?', 12, 80);
    x.save(); x.translate(100, 125); x.rotate(-0.12); x.fillStyle = '#fff'; x.fillRect(-95, -24, 190, 48); x.fillStyle = '#1fb0ec'; x.font = '900 38px Arial'; x.textAlign = 'center'; x.fillText('MEMBER', 0, 14);
    x.fillStyle = 'rgba(255,255,255,0.55)'; for (let i = -95; i < 95; i += 7) x.fillRect(i, -24, 2, 48); x.restore();
    x.fillStyle = '#fff'; x.font = '900 24px Arial'; x.fillText('BECOME A', 12, 196); x.fillText('MEMBER', 12, 224); x.fillText('TODAY', 12, 252);
    x.font = '700 12px Arial'; x.fillText('MÄLARDALENS STUDENTKÅR', 12, 286);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const pm = mat('#fff', { map: t }), fr = mat('#2a2e31', { metalness: 0.4 });
    const board = new THREE.Group();
    for (const sd of [1, -1]) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.85, 0.05), [fr, fr, fr, fr, pm, pm]); pnl.position.set(0, 0.97, sd * 0.18); pnl.rotation.x = sd * 0.14; pnl.position.z = sd * 0.24; board.add(pnl); }
    board.position.set(-3.4, 0, 3.4); board.rotation.y = -0.25; g.add(board); }
  // the banner and a blue panel beside the bay
  const c2 = document.createElement('canvas'); c2.width = 256; c2.height = 200; const x = c2.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 200); gr.addColorStop(0, '#0d2a6b'); gr.addColorStop(1, '#2a6fd0'); x.fillStyle = gr; x.fillRect(0, 0, 256, 200);
  x.fillStyle = '#fff'; x.font = '900 42px Georgia'; x.fillText('Kårhuset', 22, 52); x.font = '15px Arial'; ['Restaurang', 'Pub', 'Studentaktiviteter'].forEach((t, i) => x.fillText(t, 24, 82 + i * 20));
  x.fillStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(30 + i * 26, 190, 14, Math.PI, 0); x.fill(); }
  const bt = new THREE.CanvasTexture(c2); bt.colorSpace = THREE.SRGBColorSpace;
  // the banner hangs on the short front towards the square
  { const f0 = [73.7, -31.8], f1 = [82.1, -12.3], fl = Math.hypot(f1[0] - f0[0], f1[1] - f0[1]), fu = [(f1[0] - f0[0]) / fl, (f1[1] - f0[1]) / fl]; let fn = [-fu[1], fu[0]];
    const fm = [f0[0] + (f1[0] - f0[0]) * 0.27, f0[1] + (f1[1] - f0[1]) * 0.27]; if (inPoly(fm[0] + fn[0] * 0.3, fm[1] + fn[1] * 0.3, P)) fn = [-fn[0], -fn[1]];
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.1), mat('#fff', { map: bt })); ban.position.set(fm[0] + fn[0] * 0.15, h - 3.4, fm[1] + fn[1] * 0.15); ban.rotation.y = Math.atan2(fn[0], fn[1]); scene.add(ban); }
  // bike racks in front
  const steel = mat('#9aa0a4', { metalness: 0.6 });
  for (let i = 0; i < 10; i++) { const hp = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 6, 12, Math.PI), steel); hp.position.set(-BW / 2 - 1.6 - i * 0.9, 0, 1.0); g.add(hp); }
  const mid = [a[0] + u[0] * L * 0.28, a[1] + u[1] * L * 0.28];
  g.position.set(mid[0], 0, mid[1]); g.rotation.y = Math.atan2(nn[0], nn[1]);
  scene.add(shade(g));
  g.updateMatrixWorld(true);
  for (const [lx, lz, rr2] of [[-6.3, 7.1, 0.4], [6.3, 7.1, 0.4], [2.7, 6.6, 0.4], [4.6, 2.0, 0.9], [6.5, 1.5, 1.3], [8.6, 1.5, 1.1], [10.6, 1.5, 1.4], [13, 1.5, 1.2], [-3.4, 3.4, 0.8], [4.2, 2.3, 0.4]]) { const w = g.localToWorld(new THREE.Vector3(lx, 0, lz)); ob(w.x, w.z, rr2); }
}

// the tree-lined walk along Vasagatan from the MDU bus stop to the library (as on the car-free-campus map)
function vasagatanWalk(scene) {
  const bark = mat('#5a5048', { roughness: 1 }), A = [-124, -100], B = [-93, 18], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [u[1], -u[0]];
  let sd = 21; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let d = 6; d < L; d += 9) for (const off of [3.6]) {
    const x = A[0] + u[0] * d + n[0] * off, z = A[1] + u[1] * d + n[1] * off, g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 3.2, 6), bark); tr.position.y = 1.6; g.add(tr);
    for (let k = 0; k < 7; k++) { const a = k * 0.9 + r(), len = 1.8 + r() * 1.3, br = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.07, len, 5), bark), tl = 0.45 + r() * 0.4;
      br.position.set(Math.cos(a) * Math.sin(tl) * len / 2, 2.8 + r() * 0.8 + Math.cos(tl) * len / 2, Math.sin(a) * Math.sin(tl) * len / 2); br.rotation.set(Math.sin(a) * tl, 0, -Math.cos(a) * tl); g.add(br); }
    g.position.set(x, 0, z); scene.add(shade(g)); ob(x, z, 1.1);
  }
}

// upright, egg-shaped winter crowns of the clipped pyramidal trees along Vasagatan and the car park
function uprightTree(scene, x, z, r, s = 1) {
  const bark = mat('#4f4640', { roughness: 1 }), g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 2.2 * s, 6), bark); tr.position.y = 1.1 * s; g.add(tr);
  for (let k = 0; k < 28; k++) { const a = k * 2.4 + r(), len = (3.2 + r() * 2.8) * s, tl = 0.07 + r() * 0.26, br = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * s, 0.06 * s, len, 4), bark);
    const y0 = (1.9 + r() * 1.2) * s; br.position.set(Math.cos(a) * Math.sin(tl) * len / 2, y0 + Math.cos(tl) * len / 2, Math.sin(a) * Math.sin(tl) * len / 2); br.rotation.set(Math.sin(a) * tl, 0, -Math.cos(a) * tl); g.add(br); }
  const veil = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#4d3f3a', transparent: true, opacity: 0.4, depthWrite: false, roughness: 1 }));
  veil.scale.set(1.5 * s, 3.0 * s, 1.5 * s); veil.position.y = 5.1 * s; g.add(veil);
  g.position.set(x, 0, z); scene.add(shade(g)); ob(x, z, 1.1);
}
// Vasagatan past the car park: a grass verge at the kerb, the cycle path, then a row of upright trees in front of the beech hedge;
// the same trees line the campus side of the car park along the walk from the square
function carParkEdges(scene) {
  let sd = 33; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const flat = (P, y, m) => { const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const ms = new THREE.Mesh(g, m); ms.receiveShadow = true; scene.add(ms); };
  const strip = (A, B, n, o0, o1, t0, t1, y, m) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], at = (t, o) => [A[0] + u[0] * t + n[0] * o, A[1] + u[1] * t + n[1] * o]; flat([at(t0, o0), at(t1, o0), at(t1, o1), at(t0, o1)], y, m); return { L, u, at }; };
  const grass = mat('#6e8f48', { roughness: 1 }), cyc = mat('#6a6d72', { roughness: 0.9 }), curb = mat('#c4c2bb');
  // the Vasagatan side: hedge line (-82,33)→(-31,154), outward towards the road
  const A = [-82, 33], B = [-31, 154], n = [-0.921, 0.389];
  const e = strip(A, B, n, 0.6, 3.6, 12, 128, 0.09, grass);
  strip(A, B, n, 3.6, 6.3, 12, 128, 0.095, cyc); strip(A, B, n, 6.3, 8.2, 12, 128, 0.09, grass); strip(A, B, n, 8.2, 8.45, 12, 128, 0.1, curb);
  for (let t = 16; t < 126; t += 8.5) { const [x, z] = e.at(t, 2.0); uprightTree(scene, x, z, r); }
  for (let t = 22; t < 126; t += 26) { const [x, z] = e.at(t, 7.2); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 8, 8), mat('#9aa0a4', { metalness: 0.5 })); pole.position.set(x, 4, z); scene.add(pole);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 0.35), glow(mat('#dfe2e4', { emissive: '#ffe2b0', emissiveIntensity: 0.15 }), 0.15, 2.6)); hd.position.set(x + n[0] * 0.5, 8, z + n[1] * 0.5); scene.add(hd); ob(x, z, 0.4); }
  // the campus side: hedge line (-53,20)→(-1,141), trees just outside it
  const A2 = [-53, 20], B2 = [-1, 141], n2 = [0.919, -0.395], L2 = Math.hypot(B2[0] - A2[0], B2[1] - A2[1]);
  for (let t = 10; t < L2 - 6; t += 8.5) { const x = A2[0] + (B2[0] - A2[0]) / L2 * t + n2[0] * 1.6, z = A2[1] + (B2[1] - A2[1]) / L2 * t + n2[1] * 1.6; uprightTree(scene, x, z, r, 0.95); }
}

// the campus street: asphalt from the way in by the library, across the middle of the campus, under the glass bridge
// and on to Kårhuset, with low granite kerbs on both sides
function campusStreet(scene) {
  const P = [[-83, 22], [-61, 12], [-52, 8], [41, -30], [63, -39], [118, -63]], W = 6.4;
  const asphalt = mat('#55595f', { roughness: 0.85 }), kerb = mat('#bdbbb4', { roughness: 0.9 });
  const ribbon = (o0, o1, y, m) => {
    const pos = [], idx = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      pos.push(P[i][0] + nx * o0, y, P[i][1] + nz * o0, P[i][0] + nx * o1, y, P[i][1] + nz * o1);
      if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); }
    const ms = new THREE.Mesh(g, m); ms.receiveShadow = true; scene.add(ms);
  };
  ribbon(-W / 2, W / 2, 0.092, asphalt);
  ribbon(-W / 2 - 0.25, -W / 2, 0.11, kerb); ribbon(W / 2, W / 2 + 0.25, 0.11, kerb);
}

// the north entrance of T/U: glass doors at the head of the courtyard, facing the water channel
function tuNorthDoor(scene) {
  const g = new THREE.Group(), fr = mat('#3d4a46', { metalness: 0.5 }), dg = new THREE.MeshStandardMaterial({ color: '#cfe0e3', roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.35, depthWrite: false });
  box(4.4, 3.2, 0.5, glow(mat('#f2dcb5', { emissive: '#ffd59a', emissiveIntensity: 0.35 }), 0.35, 1.2), 0, 1.6, -0.25, g);
  box(3.8, 2.6, 0.06, dg, 0, 1.3, 0.1, g);
  for (const dx of [-1.9, 0, 1.9]) box(0.14, 2.6, 0.2, fr, dx, 1.3, 0.12, g);
  box(4, 0.14, 0.2, fr, 0, 2.6, 0.12, g); box(4.8, 0.22, 1.6, mat('#2c3134'), 0, 3.0, 0.8, g);
  box(0.12, 1.15, 0.12, mat('#8b9094', { metalness: 0.6 }), 2.5, 0.58, 0.5, g); box(0.16, 0.24, 0.07, mat('#1d2124'), 2.5, 1.25, 0.54, g);
  g.position.set(-58.0, 0, -50.8); g.rotation.y = Math.atan2(-0.354, -0.936);
  scene.add(shade(g));
}

export function addCampus(scene, DATA, { inPoly, rnd }) {
  library(scene); bridge(scene); flags(scene); omega(scene); lawn(scene); rEntrance(scene); tuEntrance(scene); pool(scene, DATA.areas); furniture(scene); tuNorthDoor(scene); libraryWalk(scene); vasagatanWalk(scene); courtyard(scene); carParkEdges(scene); campusStreet(scene); mapSign(scene, DATA); busShelters(scene, DATA); restaurantTerrace(scene);
  const R = DATA.buildings.find(b => b.id === '1091932415');
  const KH = DATA.buildings.find(b => b.id === '92201504'); if (KH) karhuset(scene, KH, inPoly);
  if (R) { lanterns(scene, R.pts, inPoly, R.h); eaves(scene, R, inPoly); sodra(scene, R, inPoly); rFrontPlanting(scene, R, inPoly); }
  DRIVES = DATA.roads.filter(r => ['service', 'residential', 'unclassified', 'tertiary', 'living_street'].includes(r.t));
  parking(scene, DATA.areas, rnd, inPoly);
  return [
    { text: 'Library', pos: new THREE.Vector3(...[libW(0.75, 0.25)].map(([x, z]) => [x, 19, z])[0]) },
    { text: 'Omega', pos: new THREE.Vector3(4, 10, 74) },
    { text: 'Södra huset', pos: new THREE.Vector3(48, 16, 140) },
  ];
}

// ---------- facades painted from the photos (one texture tile = one bay wide, the whole wall high) ----------
const PX = 24;                         // pixels per metre
let SEED = 11; const rr = () => (SEED = (SEED * 16807) % 2147483647) / 2147483647;
// three maps drawn together: colour, roughness/metalness (G/B, as three.js reads them) and the evening glow of lit rooms
function facadeTex(wm, hm, paint) {
  const W = Math.round(wm * PX), Hh = Math.round(hm * PX);
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d'); x.translate(0, Hh); x.scale(1, -1); return [c, x]; };
  const [cc, x] = mk(), [oc, o] = mk(), [ec, e] = mk();
  o.fillStyle = 'rgb(0,215,0)'; o.fillRect(0, 0, W, Hh); e.fillStyle = '#000'; e.fillRect(0, 0, W, Hh);
  const R = (x0, y0, w, h, col, rough = 215) => { x.fillStyle = col; x.fillRect(x0 * PX, y0 * PX, w * PX, h * PX); o.fillStyle = `rgb(0,${rough},0)`; o.fillRect(x0 * PX, y0 * PX, w * PX, h * PX); e.fillStyle = '#000'; e.fillRect(x0 * PX, y0 * PX, w * PX, h * PX); };
  const glass = (x0, y0, w, h, lit = true) => {
    const g = x.createLinearGradient(0, y0 * PX, 0, (y0 + h) * PX); g.addColorStop(0, '#3a464e'); g.addColorStop(1, '#6b7c87');
    x.fillStyle = g; x.fillRect(x0 * PX, y0 * PX, w * PX, h * PX);
    o.fillStyle = 'rgb(0,18,200)'; o.fillRect(x0 * PX, y0 * PX, w * PX, h * PX);
    if (lit && rr() < 0.8) {                                    // a lit room: warm light, brighter near the ceiling, a few ceiling lamps
      const q = e.createLinearGradient(0, y0 * PX, 0, (y0 + h) * PX); q.addColorStop(0, '#5a3510'); q.addColorStop(1, '#ffcf86');
      e.fillStyle = q; e.fillRect(x0 * PX, y0 * PX, w * PX, h * PX);
      e.fillStyle = '#fff3d6'; for (let k = 0.6; k < w - 0.3; k += 1.4) e.fillRect((x0 + k) * PX, (y0 + h - 0.35) * PX, 0.5 * PX, 0.12 * PX);
    }
  };
  paint(R, glass, x);
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / wm, 1 / hm); return t; };
  return { map: tex(cc, true), orm: tex(oc, false), emi: tex(ec, true) };
}
const H = 13.6;
const STYLES = {
  // white U on the square: café glazing in wood frames at ground level, long ribbon windows above
  uWhite: () => facadeTex(7, H, (R, G) => {
    R(0, 0, 7, H, '#f4f3ef');
    R(0, 0, 7, 0.5, '#8c8d8a'); G(0.15, 0.5, 6.7, 3.6); R(0, 4.1, 7, 0.35, '#6b4a33');
    for (const xx of [0, 1.75, 3.5, 5.25]) R(xx, 0.5, 0.12, 3.6, '#7a5638');
    for (const y of [5.6, 9.9]) { R(0, y - 0.12, 7, 2.3, '#2d3235'); G(0, y, 7, 2.05); for (const xx of [0, 3.5]) R(xx, y, 0.1, 2.05, '#2d3235'); }
  }),
  // U's orange end walls and east wing: orange render, punched dark windows
  uOrange: () => facadeTex(3.5, H, (R, G) => {
    R(0, 0, 3.5, H, '#e2723f'); R(0, 0, 3.5, 0.5, '#7d4a37');
    for (const y of [1.2, 5.6, 9.9]) { R(0.55, y - 0.1, 2.4, 2.1, '#3b3633'); G(0.65, y, 2.2, 1.9); }
  }),
  // T: red-orange render, dark ribbon windows (seen behind the library)
  tRed: () => facadeTex(7, H, (R, G) => {
    R(0, 0, 7, H, '#c4573c'); R(0, 0, 7, 0.5, '#7b4535');
    for (const y of [1.0, 5.4, 9.7]) { R(0, y - 0.12, 7, 2.25, '#2d3235'); G(0, y, 7, 2.0); for (const xx of [0, 1.75, 3.5, 5.25]) R(xx, y, 0.1, 2.0, '#2d3235'); }
  }),
  // Kårhuset: red brick, white-framed windows
  brick: () => facadeTex(3.2, H, (R, G, x) => {
    R(0, 0, 3.2, H, '#a7533e');
    x.fillStyle = 'rgba(80,30,20,0.25)'; for (let y = 0; y < H; y += 0.25) x.fillRect(0, y * PX, 3.2 * PX, 1);
    R(0, 0, 3.2, 0.6, '#6f6a63');
    for (const y of [1.1, 5.5, 9.8]) { R(0.7, y - 0.12, 1.8, 2.3, '#f1ece2'); G(0.8, y, 1.6, 2.06, y > 1); R(1.55, y, 0.1, 2.06, '#f1ece2'); }
  }),
  // R: yellow-framed glazing at ground level, white boarded band under a dark eave, cream render with yellow windows above
  rCream: () => facadeTex(10.5, H, (R, G, x) => {
    R(0, 0, 10.5, H, '#efe6d2');
    R(0, 0, 10.5, 0.45, '#9a9b97'); G(0, 0.45, 10.5, 3.4);
    for (let i = 0; i <= 6; i++) R(i * 1.75, 0.45, 0.14, 3.4, '#d9a347'); R(0, 2.6, 10.5, 0.12, '#d9a347');
    R(0, 3.85, 10.5, 1.5, '#f7f7f4'); x.fillStyle = '#d5d6d2'; for (let y = 3.9; y < 5.35; y += 0.18) x.fillRect(0, y * PX, 10.5 * PX, 1);
    R(0, 5.35, 10.5, 0.45, '#3c4246');
    G(0, 6.0, 10.5, 2.6); for (let i = 0; i <= 6; i++) R(i * 1.75, 6.0, 0.14, 2.6, '#d9a347'); R(0, 6.0, 10.5, 0.14, '#d9a347'); R(0, 8.5, 10.5, 0.14, '#d9a347');
    R(0, 8.9, 10.5, 0.35, '#3c4246');
    for (const xx of [1.0, 6.2]) { R(xx - 0.12, 9.9, 2.4, 2.3, '#d9a347'); G(xx, 10.0, 2.16, 2.1); R(xx + 1.0, 10.0, 0.1, 2.1, '#d9a347'); }
    x.fillStyle = '#d9a347'; x.beginPath(); x.arc(4.6 * PX, 11.1 * PX, 0.6 * PX, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#6a5a44'; x.beginPath(); x.arc(4.6 * PX, 11.1 * PX, 0.45 * PX, 0, Math.PI * 2); x.fill();
  }),
  // Södra huset: two storeys of yellow-framed glass with a white boarded band between, a dark eave, cream render above
  sodra: () => facadeTex(10.5, H, (R, G, x) => {
    R(0, 0, 10.5, H, '#efe8d8'); R(0, 0, 10.5, 0.4, '#9a9b97');
    for (const [y0, hh] of [[0.4, 3.5], [4.9, 3.5]]) { G(0, y0, 10.5, hh); for (let i = 0; i <= 6; i++) R(i * 1.75, y0, 0.13, hh, '#dca54a'); R(0, y0 + hh - 0.1, 10.5, 0.12, '#dca54a'); R(0, y0 + 1.2, 10.5, 0.1, '#dca54a'); }
    R(0, 3.9, 10.5, 1.0, '#f6f6f3'); x.fillStyle = '#d6d7d3'; for (let y = 3.95; y < 4.9; y += 0.16) x.fillRect(0, y * PX, 10.5 * PX, 1);
    R(0, 8.4, 10.5, 0.5, '#3a4044');
    x.fillStyle = '#dca54a'; x.beginPath(); x.arc(5.2 * PX, 10.6 * PX, 0.55 * PX, 0, 7); x.fill(); x.fillStyle = '#6a5a44'; x.beginPath(); x.arc(5.2 * PX, 10.6 * PX, 0.42 * PX, 0, 7); x.fill();
    R(8.2, 10.0, 1.1, 1.3, '#dca54a'); G(8.28, 10.08, 0.94, 1.14);
  }),
};
// Eskilstuna: the new building's white panels with windows set in a staggered, checkerboard rhythm (seen in every photo)
STYLES.checker = () => facadeTex(9.6, 44, (R, G) => {
  // white aluminium cassettes, 1.2 m wide, one floor = 3.6 m in two rows; dark windows sit in a stepped, pixel-like pattern
  R(0, 0, 9.6, 44, '#f3f3f1');
  G(0, 0.4, 9.6, 3.9); for (let i = 0; i <= 8; i++) R(i * 1.2, 0.4, 0.08, 3.9, '#2c3134'); R(0, 0, 9.6, 0.4, '#8f9294');
  for (let f = 0; f < 11; f++) for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) {
    const y = 4.4 + f * 3.6 + row * 1.8, x0 = i * 1.2;
    R(x0 + 1.12, y, 0.08, 1.8, '#d4d5d2'); R(x0, y, 1.2, 0.07, '#dcddda');                 // cassette joints and their shadow
    const dark = ((i * 5 + f * 3 + row * 2) % 7) < 3 && !(row === 1 && ((i + f) % 3 === 0));
    if (dark) { R(x0 + 0.1, y + 0.12, 1.0, 1.6, '#1f2427'); G(x0 + 0.16, y + 0.18, 0.88, 1.48, f < 4 || (i + f) % 2 === 0); }
  }
});
// the older white building: plain white render, tall windows in light timber frames
STYLES.whiteOld = () => facadeTex(6, H, (R, G) => {
  // the old white hall: tall window bands in timber frames from the ground nearly to the eaves
  R(0, 0, 6, H, '#f4f3ee'); R(0, 0, 6, 0.4, '#8f9294');
  R(0.5, 0.6, 5, 12.2, '#6b4a2e'); G(0.62, 0.72, 4.76, 11.96);
  for (let i = 1; i < 4; i++) R(0.5 + i * 1.25, 0.6, 0.12, 12.2, '#6b4a2e');
  for (const y of [3.4, 6.6, 9.8]) R(0.5, y, 5, 0.14, '#6b4a2e');
});
// Kårhuset: falu-red vertical boarding, yellow window frames, a blue band at street level
STYLES.karhus = () => facadeTex(6, H, (R, G, x) => {
  // falu-red vertical boarding, white trim, wide yellow-framed window groups on both floors
  R(0, 0, 6, H, '#8e2f25'); x.fillStyle = 'rgba(40,8,5,0.35)'; for (let i = 0; i < 6; i += 0.15) x.fillRect(i * PX, 0, 1, H * PX);
  R(0, 0, 6, 0.35, '#cfcac0');
  R(0.5, 0.95, 4.6, 1.75, '#e3a92c'); G(0.62, 1.05, 4.36, 1.55); for (let k = 1; k < 4; k++) R(0.5 + k * 1.15, 0.95, 0.1, 1.75, '#e3a92c');
  R(0, 3.3, 6, 0.18, '#e9e6de');
  R(0.9, 4.35, 3.6, 1.45, '#e3a92c'); G(1.0, 4.45, 3.4, 1.25); for (let k = 1; k < 3; k++) R(0.9 + k * 1.2, 4.35, 0.1, 1.45, '#e3a92c');
  R(0, 6.9, 6, 0.15, '#e9e6de');
});
const facadeCache = {};
export const facadeTexFor = k => STYLES[k]();
export const facadeMat = k => facadeCache[k] ||= (() => {
  const t = STYLES[k]();
  return glow(new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, roughness: 1, metalness: 1,
    emissiveMap: t.emi, emissive: '#ffffff', emissiveIntensity: 0.06, side: THREE.DoubleSide }), 0.06, 1.0);
})();

export function facadeStyle(b, x, z) {
  switch (b.id) {
    case '95150996': if (x < -45 && z < -30) return 'tRed'; if (x > 2) return 'uOrange'; return 'uWhite';
    case '1091932415': return z > 112 ? 'sodra' : 'rCream';
    case '92201504': return 'karhus';
    case '1230822775': { const t = (x + 42) * -0.83 + (z + 13) * -0.56; return t < 42 ? 'whiteOld' : 'checker'; }
  }
  return 'uWhite';
}

// a campus building as one mesh: roof (group 0) and wall quads grouped by facade style
// the Hus T/U lobby stands in front of U; U's wall must not show inside it
const inLobby = (x, z) => { const dx = x + 36.352, dz = z + 47.628, c = Math.cos(0.379), sn = Math.sin(0.379), lx = dx * c - dz * sn, lzz = dx * sn + dz * c; return lx > -13.2 && lx < 13.2 && lzz > 0.9 && lzz < 7.6; };
export function campusGeometry(b, inPoly) {
  const P = b.pts, h = b.h, keys = [], parts = {};
  const SEG = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.05) continue;
    const n = b.id === '95150996' ? Math.max(1, Math.ceil(L / 1)) : 1;
    for (let k = 0; k < n; k++) { const a = [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n], c = [p[0] + (q[0] - p[0]) * (k + 1) / n, p[1] + (q[1] - p[1]) * (k + 1) / n];
      if (b.id === '95150996' && inLobby((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)) { SEG.push(null); continue; } SEG.push([a, c, i]); }
  }
  for (const sg of SEG) {
    if (!sg) continue;
    const [p, q] = sg, dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); if (L < 0.02) continue;
    let nx = dz / L, nz = -dx / L; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    const flip = inPoly(mx + nx * 0.15, mz + nz * 0.15, P);
    const k = facadeStyle(b, mx, mz); (parts[k] ||= { pos: [], nor: [], uv: [], u: 0 });
    const S = parts[k], a = flip ? q : p, c = flip ? p : q; if (flip) { nx = -nx; nz = -nz; }
    const u0 = S.u, u1 = S.u + L; S.u = u1 % 10.5;
    S.pos.push(a[0], 0, a[1], c[0], 0, c[1], c[0], h, c[1], a[0], 0, a[1], c[0], h, c[1], a[0], h, a[1]);
    for (let j = 0; j < 6; j++) S.nor.push(nx, 0, nz);
    S.uv.push(u0, 0, u1, 0, u1, h, u0, 0, u1, h, u0, h);
  }
  const roof = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))));
  roof.rotateX(-Math.PI / 2); roof.translate(0, h, 0);
  const geos = [roof.index ? roof.toNonIndexed() : roof], mats = [null];
  for (const k in parts) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(parts[k].pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(parts[k].nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(parts[k].uv, 2));
    geos.push(g); mats.push(facadeMat(k));
  }
  return { geos, mats };
}

export { logoCanvas, glow, mat, box, shade, WARM_GLASS, bench, planterAt };

// the MDU bus: a blue double-decker with dark window bands, the white operator panel and the orange wordmark
export function mduBus() {
  const L = 13.4, W = 2.55, H = 4.1;
  const side = (flip) => {
    const c = document.createElement('canvas'); c.width = 1072; c.height = 328; const x = c.getContext('2d');
    x.fillStyle = '#1f6fd6'; x.fillRect(0, 0, 1072, 328);
    const g = x.createLinearGradient(0, 0, 0, 328); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.12)'); x.fillStyle = g; x.fillRect(0, 0, 1072, 328);
    x.fillStyle = '#16202a'; x.fillRect(20, 24, 1032, 118); x.fillRect(20, 168, 1032, 78);           // upper and lower window bands
    x.fillStyle = 'rgba(120,150,170,0.35)'; for (let i = 0; i < 9; i++) x.fillRect(40 + i * 112, 30, 4, 106);
    const px = flip ? 760 : 40; x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(px, 150); x.lineTo(px + 270, 132); x.lineTo(px + 270, 250); x.lineTo(px, 250); x.fill();
    x.fillStyle = '#1f6fd6'; x.font = '900 64px Arial'; x.fillText('Vy', px + 22, 222);
    x.drawImage(logoCanvas(150, 90, null, '#e8622c', false), px + 110, 150);
    x.fillStyle = '#e8622c'; x.font = '700 22px Arial'; x.fillText('MÄLARDALENS UNIVERSITET', flip ? 330 : 380, 236);
    x.fillStyle = '#0f3e7d'; x.fillRect(0, 300, 1072, 28);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const front = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 400; const x = c.getContext('2d');
    x.fillStyle = '#1f6fd6'; x.fillRect(0, 0, 256, 400); x.fillStyle = '#121a22'; x.fillRect(10, 20, 236, 150); x.fillRect(10, 190, 236, 140);
    x.fillStyle = '#ff9a3c'; x.font = '700 26px Arial'; x.fillText('MDU Campus', 40, 60); x.fillStyle = '#fff'; x.fillRect(30, 350, 40, 16); x.fillRect(186, 350, 40, 16);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const roof = mat('#dfe3e7'), fm = mat('#ffffff', { map: front() });
  const body = new THREE.Mesh(new THREE.BoxGeometry(L, H - 0.5, W), [fm, mat('#1f6fd6'), roof, mat('#2a2f33'), mat('#ffffff', { map: side(false) }), mat('#ffffff', { map: side(true) })]);
  body.position.y = 0.5 + (H - 0.5) / 2;
  const g = new THREE.Group(); g.add(body);
  const tyre = mat('#1b1d1f'), hub = mat('#b8bcc0', { metalness: 0.6 });
  for (const dx of [-L / 2 + 2.6, L / 2 - 3.3, L / 2 - 4.7]) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 18), tyre); w.rotation.x = Math.PI / 2; w.position.set(dx, 0.5, s * (W / 2 - 0.12)); g.add(w);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.34, 12), hub); h.rotation.x = Math.PI / 2; h.position.copy(w.position); g.add(h);
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  return g;   // local x = length (front at +x), z = width
}
