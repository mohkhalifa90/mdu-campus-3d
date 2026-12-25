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

// the University Library: wooden frame, three storeys of glass, a wide slatted roof (corner of T, by Vasagatan)
function library(scene) {
  const g = new THREE.Group(), W = 30, D = 28, H = 14;
  const wood = mat('#6b3f27', { roughness: 0.7 }), stone = mat('#a9a8a3');
  const glass = new THREE.MeshStandardMaterial({ color: '#f3c98a', emissive: '#7a4a15', emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W, 1.2, D), stone); plinth.position.y = 0.6; g.add(plinth);
  const core = new THREE.Mesh(new THREE.BoxGeometry(W - 2, H - 1.2, D - 2), glass); core.position.y = 1.2 + (H - 1.2) / 2; g.add(core);
  // columns all round
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) {
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, H, 0.9), wood); c1.position.set(-W / 2 + i * W / 6, H / 2, s * D / 2); g.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, H, 0.9), wood); c2.position.set(s * W / 2, H / 2, -D / 2 + i * D / 6); g.add(c2);
  }
  // sun-shade ledges at each floor
  for (const y of [5, 9.5]) for (const [w, d] of [[W + 3, D + 3]]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), wood); l.position.y = y; g.add(l);
  }
  // wide roof with timber slats underneath
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 9, 0.9, D + 9), wood); roof.position.y = H + 0.5; g.add(roof);
  for (let i = -8; i <= 8; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.4, D + 8.5), mat('#8a5634')); s.position.set(i * (W + 8) / 17, H, 0); g.add(s); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
  scene.add(placeOnGrid(g, -62, -11));
  return g;
}

// glass footbridge from U across Gustavsborgsgatan to R, at first-floor level
function bridge(scene) {
  const a = new THREE.Vector3(-20, 0, -30), b = new THREE.Vector3(4, 0, -4);
  const L = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#9fb8c8', roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.55 });
  const frame = mat('#3c4448', { metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.3, L), glass); body.position.y = 6.6; g.add(body);
  for (const y of [4.9, 8.3]) { const s = new THREE.Mesh(new THREE.BoxGeometry(4, 0.35, L), frame); s.position.y = y; g.add(s); }
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.3, 0.15), frame); p.position.set(s * 1.9, 6.6, -L / 2 + i * L / 6); g.add(p);
  }
  g.position.copy(mid); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  scene.add(g);
}

// four flagpoles with Swedish flags on the square in front of U
function flags(scene) {
  const c = document.createElement('canvas'); c.width = 80; c.height = 50; const x = c.getContext('2d');
  x.fillStyle = '#006aa7'; x.fillRect(0, 0, 80, 50); x.fillStyle = '#fecc02'; x.fillRect(25, 0, 10, 50); x.fillRect(0, 20, 80, 10);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const fm = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 });
  const pole = mat('#f4f4f4', { metalness: 0.3 });
  const dir = new THREE.Vector2(Math.cos(-0.39), Math.sin(-0.39));            // along Gustavsborgsgatan
  for (let i = 0; i < 4; i++) {
    const px = -38 + dir.x * i * 6, pz = -9 + dir.y * i * 6;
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
  library(scene); bridge(scene); flags(scene); omega(scene);
  const R = DATA.buildings.find(b => b.id === '1091932415');
  if (R) lanterns(scene, R.pts, inPoly, R.h);
  parking(scene, DATA.areas, rnd, inPoly);
  return [
    { text: 'Library', pos: new THREE.Vector3(-62, 18, -11) },
    { text: 'Omega', pos: new THREE.Vector3(7.3, 11, 71.8) },
    { text: 'Södra huset', pos: new THREE.Vector3(48, 16, 140) },
  ];
}
