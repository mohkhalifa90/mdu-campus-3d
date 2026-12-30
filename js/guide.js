// The campus guide (Västerås, Walk mode): a small character who walks ahead of you,
// takes you from stop to stop and tells you what each building holds for students.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/libs/meshopt_decoder.module.js';

const STOPS = [
  { at: [-124, -98], look: [-90, -20], point: [-120.6, -106.3], title: 'The MDU bus',
    text: 'Hi! I’m Fedaa from the student union, and I’ll show you around Campus Västerås. The free MDU bus to Eskilstuna stops right here on Vasagatan. Follow me — the campus is a two-minute walk.' },
  { at: [-84, 19], look: [-62, -12], via: [[-125.5, -99.5], [-115.4, -68.2], [-104.4, -34.1], [-93.4, 0], [-88.5, 15]], title: 'University Library',
    text: 'This timber-and-glass building is the University Library: quiet reading rooms, group-study rooms, computers and printers. The library desk can help you find books and articles.' },
  { at: [-30, 6], look: [5, -15], point: [9, -18], via: [[-64, 13], [-45, 2]], title: 'The square and the bridge',
    text: 'The heart of the campus. The glass bridge links Hus U with Hus R, so you can cross between the buildings indoors. The benches round the pool are a favourite lunch spot.' },
  { at: [-25, -26], look: [-20, -44], via: [[-28, -12]], title: 'Restaurant terrace',
    text: 'Behind the glass is the restaurant in Hus U, with lunch every weekday. In summer the terrace fills up with tables.' },
  { at: [-32, -31], look: [-35.5, -42], via: [[-30, -28]], title: 'Hus T/U — main entrance',
    text: 'The main entrance. On the ground floor (U1) you find the Student Centre, Studentcentrum, for questions about studies, registration and your student card. Walk down the corridor past it to reach the Student Health Service, Studenthälsan.' },
  { at: [-10, 40], look: [4, 38], via: [[-30, -12], [-22, 10], [-14, 30]], title: 'Hus R',
    text: 'Hus R has the cafeteria, many lecture halls and the computer labs: R1-502, R1-506, R2-502 and R2-506. The entrance is under the big timber canopy.' },
  { at: [-12, 60], look: [4, 74], via: [[-12, 50]], title: 'Omega',
    text: 'The round building is Omega, one of the big lecture halls. In good weather students sit on the lawn and at the tables between R and Omega.' },
  { at: [-6, 104], look: [30, 125], via: [[-16, 80], [-10, 96]], title: 'Södra huset',
    text: 'Södra huset is the newest building on campus, joined to Hus R, with modern classrooms and study spaces.' },
  { at: [82, -42.5], look: [86, -36], via: [[-16, 80], [-14, 30], [-20, 4], [10, -26], [55, -34]], title: 'Kårhuset',
    text: 'Kårhuset is the home of Mälardalens Studentkår, the student union: membership, events, the pub and student activities. That’s the end of our tour — have a great time at MDU!' },
];

function character() {
  // cartoon style: big round head, big eyes, soft rounded body, flat toon shading with a dark outline
  const ramp = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const m = c => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp });
  const ink = new THREE.MeshBasicMaterial({ color: '#2a1a14', side: THREE.BackSide });
  const g = new THREE.Group(), parts = [];
  const add = (mesh, parent = g, outline = true) => { parent.add(mesh); if (outline) parts.push(mesh); return mesh; };
  const skin = m('#e2ae86'), jacket = m('#f25a0c'), shirt = m('#f6f7f9'), pants = m('#16181c'), shoe = m('#1d1f22'), sole = m('#55595e'), hairM = m('#221813');
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
  // legs: black trousers, dark shoes
  const legL = new THREE.Group(), legR = new THREE.Group();
  for (const [leg, x] of [[legL, -0.13], [legR, 0.13]]) {
    const l = add(new THREE.Mesh(cap(0.1, 0.36), pants), leg); l.position.y = -0.24;
    const sh = add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10), shoe), leg); sh.scale.set(1, 0.6, 1.5); sh.position.set(0, -0.5, 0.05);
    const so = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 16), sole); so.scale.z = 1.5; so.position.set(0, -0.555, 0.05); leg.add(so);
    leg.position.set(x, 0.62, 0); g.add(leg);
  }
  // body: white shirt with a collar, an open dark jacket over it, a black belt
  const body = add(new THREE.Mesh(cap(0.29, 0.32), jacket)); body.scale.set(1, 1, 0.8); body.position.y = 0.96;
  const front = new THREE.Mesh(cap(0.15, 0.34), shirt); front.scale.set(1, 1, 0.5); front.position.set(0, 0.98, 0.17); g.add(front);
  for (let i = 0; i < 4; i++) { const bt = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), m('#c9ccd2')); bt.position.set(0, 0.84 + i * 0.09, 0.245); g.add(bt); }
  for (const sx of [-1, 1]) { const col = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.02), shirt); col.position.set(sx * 0.07, 1.25, 0.2); col.rotation.set(-0.4, 0, sx * 0.5); g.add(col);
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.04), jacket); lap.position.set(sx * 0.15, 1.02, 0.215); lap.rotation.z = sx * -0.12; g.add(lap); }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 24), m('#0e0f11')); belt.scale.z = 0.8; belt.position.y = 0.72; g.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.02), m('#b9bec4')); buckle.position.set(0, 0.72, 0.215); g.add(buckle);
  // lanyard: a blue strap round the neck and a student card on the chest
  { const strap = m('#1f3f8f');
    for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.3, 0.01), strap); st.position.set(sx * 0.055, 1.1, 0.235); st.rotation.z = sx * -0.2; g.add(st); }
    const c = document.createElement('canvas'); c.width = 96; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 96, 128); x.fillStyle = '#e8622c'; x.fillRect(0, 0, 96, 30); x.fillStyle = '#fff'; x.font = '900 24px Arial'; x.textAlign = 'center'; x.fillText('mdu', 48, 23);
    x.fillStyle = '#222'; x.font = '700 22px Arial'; x.fillText('Fedaa', 48, 80); x.fillStyle = '#29abe2'; x.fillRect(14, 96, 68, 8);
    const ct = new THREE.CanvasTexture(c); ct.colorSpace = THREE.SRGBColorSpace;
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.01), [m('#fff'), m('#fff'), m('#fff'), m('#fff'), new THREE.MeshBasicMaterial({ map: ct }), m('#fff')]); card.position.set(0, 0.87, 0.252); g.add(card); }
  // arms in jacket sleeves, round hands with a thumb
  const armL = new THREE.Group(), armR = new THREE.Group(), thumbs = [];
  for (const [arm, x] of [[armL, -0.35], [armR, 0.35]]) {
    const a = add(new THREE.Mesh(cap(0.085, 0.3), jacket), arm); a.position.y = -0.2;
    const h = add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), skin), arm); h.position.y = -0.43;
    const th = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.06, 4, 8), skin), arm); th.position.set(x < 0 ? 0.03 : -0.03, -0.37, 0.06); th.visible = false; thumbs.push(th);
    arm.position.set(x, 1.18, 0); arm.rotation.z = x < 0 ? -0.12 : 0.12; g.add(arm);
  }
  // big head with short dark hair
  const head = new THREE.Group(); head.position.y = 1.56; g.add(head);
  const face = add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 20), skin), head); face.scale.set(1, 0.95, 0.95);
  const hair = add(new THREE.Mesh(new THREE.SphereGeometry(0.31, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM), head); hair.position.set(0, 0.03, -0.02); hair.rotation.x = -0.25;
  const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), hairM); quiff.scale.set(1.6, 0.6, 1); quiff.position.set(0.03, 0.24, 0.12); head.add(quiff);
  for (const x of [-0.27, 0.27]) { const ear = add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skin), head); ear.scale.set(0.6, 1, 0.8); ear.position.set(x, 0, 0); }
  // eyes with highlights, brows, cheeks and a smile
  for (const x of [-0.105, 0.105]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' })); w.scale.set(0.85, 1, 0.5); w.position.set(x, 0.02, 0.255); head.add(w);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: '#2b1a12' })); p.scale.set(0.9, 1, 0.5); p.position.set(x, 0.01, 0.285); head.add(p);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); hl.position.set(x + 0.018, 0.035, 0.31); head.add(hl);
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.06, 4, 8), new THREE.MeshBasicMaterial({ color: '#3a2418' })); br.rotation.z = Math.PI / 2 + (x < 0 ? 0.15 : -0.15); br.position.set(x, 0.12, 0.27); head.add(br);
    const ck = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: '#f39a8a', transparent: true, opacity: 0.7 })); ck.scale.set(1.2, 0.7, 0.3); ck.position.set(x * 1.45, -0.08, 0.255); head.add(ck);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 16, Math.PI), new THREE.MeshBasicMaterial({ color: '#7a2a1a' })); smile.rotation.z = Math.PI; smile.scale.set(1, 0.55, 1); smile.position.set(0, -0.07, 0.282); head.add(smile);
  // dark outline on every main part (inverted hull)
  for (const p of parts) { const o = new THREE.Mesh(p.geometry, ink); o.scale.setScalar(1.06); p.add(o); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 28), new THREE.MeshBasicMaterial({ color: '#e8622c', transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
  { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#29abe2'; x.beginPath(); x.roundRect(4, 4, 248, 56, 28); x.fill(); x.fillStyle = '#fff'; x.font = '700 34px Arial'; x.textAlign = 'center'; x.fillText('Fedaa', 128, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); tag.scale.set(0.8, 0.2, 1); tag.position.y = 2.05; tag.renderOrder = 10; tag.name = 'tag'; tag.material.transparent = true; g.add(tag); }
  g.traverse(o => { if (o.isMesh && o.material !== ink) o.castShadow = true; });
  g.scale.setScalar(1.05);
  g.userData = { legL, legR, armL, armR, head, thumbs };
  return g;
}

// grid A* on 1 m cells through free space, then straightened where the way is clear
function findPath(free, a, b) {
  const near = p => { if (free(p[0], p[1])) return p; for (let r = 1; r <= 8; r++) for (let k = 0; k < 16; k++) { const x = p[0] + Math.cos(k / 16 * 6.283) * r, z = p[1] + Math.sin(k / 16 * 6.283) * r; if (free(x, z)) return [x, z]; } return p; };
  a = near(a); b = near(b);
  const clear = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / 0.35); for (let i = 1; i < n; i++) if (!free(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)) return false; return true; };
  if (clear(a, b)) return [b];
  const C = 1, pad = 30, x0 = Math.min(a[0], b[0]) - pad, z0 = Math.min(a[1], b[1]) - pad;
  const W = Math.ceil((Math.max(a[0], b[0]) + pad - x0) / C), H = Math.ceil((Math.max(a[1], b[1]) + pad - z0) / C);
  const id = (i, j) => j * W + i, cx = i => x0 + (i + 0.5) * C, cz = j => z0 + (j + 0.5) * C;
  const ok = new Int8Array(W * H).fill(-1), okAt = (i, j) => { const k = id(i, j); if (ok[k] < 0) ok[k] = free(cx(i), cz(j)) ? 1 : 0; return ok[k] === 1; };
  const si = Math.floor((a[0] - x0) / C), sj = Math.floor((a[1] - z0) / C), gi = Math.floor((b[0] - x0) / C), gj = Math.floor((b[1] - z0) / C);
  ok[id(si, sj)] = 1; ok[id(gi, gj)] = 1;   // start and goal cells always count as open
  const gs = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), open = [[0, si, sj]]; gs[id(si, sj)] = 0;
  const h = (i, j) => Math.hypot(i - gi, j - gj);
  let found = false, guard = 0; let gi2 = gi, gj2 = gj;
  while (open.length && guard++ < 60000) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, i, j] = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (Math.abs(i - gi) <= 1 && Math.abs(j - gj) <= 1) { found = true; gi2 = i; gj2 = j; break; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H || !okAt(ni, nj)) continue;
      if (di && dj && (!okAt(i + di, j) || !okAt(i, j + dj))) continue;
      const g2 = gs[id(i, j)] + (di && dj ? 1.414 : 1); if (g2 >= gs[id(ni, nj)]) continue;
      gs[id(ni, nj)] = g2; from[id(ni, nj)] = id(i, j); open.push([g2 + h(ni, nj), ni, nj]);
    }
  }
  if (!found) return [b];
  const cells = []; for (let k = id(gi2, gj2); k >= 0 && k !== id(si, sj); k = from[k]) cells.push([cx(k % W), cz(Math.floor(k / W))]);
  cells.reverse(); cells.push(b);
  const out = []; let cur = a, k = 0;                       // keep only the corners
  while (k < cells.length) { let far = k; for (let m = cells.length - 1; m > k; m--) if (clear(cur, cells[m])) { far = m; break; } out.push(cells[far]); cur = cells[far]; k = far + 1; }
  return out;
}

export function createGuide(scene, free = () => true) {
  const me = character(); me.name = 'fedaa'; scene.add(me);
  const ui = document.createElement('div'); ui.className = 'guide'; ui.hidden = true;
  ui.innerHTML = `<div class="gb"><i class="gw">Fedaa · Mälardalens Studentkår</i><b class="gt"></b><p class="gx"></p></div>
    <div class="gc"><button type="button" class="gp" aria-label="Previous stop">‹</button><span class="gn"></span><button type="button" class="gend">End tour ✕</button><button type="button" class="gnx">Next stop ›</button></div>`;
  document.body.appendChild(ui);
  // the tour is optional: in Walk mode a small button offers it, and "End tour" hands the walk back to you
  const startBtn = document.createElement('button'); startBtn.type = 'button'; startBtn.className = 'gstart'; startBtn.hidden = true;
  startBtn.innerHTML = '<span>👋</span> Tour with Fedaa'; document.body.appendChild(startBtn);
  const $ = s => ui.querySelector(s);
  let idx = 0, path = [], touring = false, talking = 0, active = false, camRef = null, lookRef = null, snap = false, lastClick = 0;
  me.visible = false;
  const pos = new THREE.Vector2(...STOPS[0].at); me.position.set(pos.x, 0, pos.y);
  // the real Fedaa: the rigged model (Idle and Explain_Point clips); the simple stand-in shows until it has loaded
  let model = null, mixer = null, acts = {}, cur = null, bones = {}, base = null, wasMoving = false, arriveT = 0, phase = 'free', spot = null, headTurn = 0;
  { const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
    ld.load(new URL('../models/fedaa.glb?v=2', import.meta.url).href, gl => {
      model = gl.scene; model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; }
        // a lighter beard: the same black, but see-through enough that it reads as short and soft
        if (o.isMesh && o.name === 'Beard') { const m = o.material.clone(); m.transparent = true; m.opacity = 0.7; m.depthWrite = false; o.material = m; o.renderOrder = 2; } });
      me.children.forEach(o => { if (!(o.isSprite || (o.isMesh && o.geometry.type === 'RingGeometry'))) o.visible = false; });
      model.scale.setScalar(1 / me.scale.x); me.add(model);
      mixer = new THREE.AnimationMixer(model);
      for (const c of gl.animations) acts[c.name] = mixer.clipAction(c);
      for (const n of ['thighL', 'thighR', 'shinL', 'shinR', 'upper_armL', 'upper_armR', 'forearmL', 'forearmR', 'spine', 'hips', 'neck', 'head']) bones[n] = model.getObjectByName(n);
      cur = acts.Idle; cur?.play();
    }, undefined, () => {});
  }
  const playClip = name => { const a = acts[name]; if (!a || a === cur) return; a.reset().fadeIn(0.35).play(); cur?.fadeOut(0.35); cur = a; };

  function show(i) {
    const S = STOPS[i]; $('.gt').textContent = S.title; $('.gx').textContent = S.text;
    $('.gn').textContent = `${i + 1} / ${STOPS.length}`; $('.gp').disabled = i === 0;
    $('.gnx').textContent = i === STOPS.length - 1 ? 'Start again ↺' : 'Next stop ›'; talking = 3.6;
  }
  const walkingUI = () => { $('.gnx').textContent = 'Skip walk ›'; $('.gp').disabled = true; };
  function plan(points) {
    const out = []; let cur = [pos.x, pos.y];
    for (const p of points) { const seg = findPath(free, cur, p); out.push(...seg); cur = out[out.length - 1]; }
    return out;
  }
  function go(i) {
    idx = (i + STOPS.length) % STOPS.length;
    const S = STOPS[idx];
    path = plan(idx === 0 ? [S.at] : [...(S.via || []), S.at]);
    phase = 'free'; spot = null; arriveT = 0;
    touring = true; $('.gt').textContent = 'Follow me!'; $('.gx').textContent = `On our way to ${S.title}.`; $('.gn').textContent = `${idx + 1} / ${STOPS.length}`; walkingUI();
  }
  // one press = one action: quick double taps are ignored, and while he is walking the button only skips to where he is going
  const once = () => { const n = performance.now(); if (n - lastClick < 600) return false; lastClick = n; return true; };
  function arrive() { const S = STOPS[idx]; pos.set(...S.at); me.position.set(pos.x, 0, pos.y); path = []; touring = false; show(idx); arriveT = 3; snap = true; phase = 'wide'; spot = null; }
  $('.gnx').onclick = e => { e.stopPropagation(); if (!once()) return; if (touring) arrive(); else go(idx === STOPS.length - 1 ? 0 : idx + 1); };
  $('.gp').onclick = e => { e.stopPropagation(); if (!once() || touring || idx === 0) return; idx--; const S = STOPS[idx]; phase = 'free'; spot = null; arriveT = 0; path = plan([S.at]); touring = true; $('.gt').textContent = 'Follow me!'; $('.gx').textContent = `Back to ${S.title}.`; $('.gn').textContent = `${idx + 1} / ${STOPS.length}`; walkingUI(); };
  function begin() {
    active = true; document.body.classList.add('tour'); ui.hidden = false; startBtn.hidden = true; me.visible = true; idx = 0; path = []; touring = false;
    const S = STOPS[0]; pos.set(...S.at); me.position.set(pos.x, 0, pos.y);
    if (camRef) { camRef.position.set(S.at[0] - 5.5, 1.7, S.at[1] - 4.5); lookRef(S.at[0], S.at[1]); }
    show(0); arriveT = 3; snap = true; phase = 'wide'; spot = null;
  }
  function end() { active = false; document.body.classList.remove('tour'); touring = false; path = []; ui.hidden = true; me.visible = false; startBtn.hidden = false; if (camRef) { camRef.position.y = 1.7; camRef.fov = 55; camRef.updateProjectionMatrix(); } }
  startBtn.onclick = e => { e.stopPropagation(); begin(); };
  $('.gend').onclick = e => { e.stopPropagation(); end(); };

  return {
    stops: STOPS,
    start(cam, setLook) { camRef = cam; lookRef = setLook; end(); },
    begin, end,
    stop() { end(); startBtn.hidden = true; },
    get touring() { return active && touring; },
    get active() { return active; },
    cancel() { touring = false; path = []; show(idx); },
    userMoved() { if (!active) return; if (touring) { touring = false; path = []; show(idx); } arriveT = 0; phase = 'free'; spot = null; if (camRef && (camRef.fov !== 55 || camRef.position.y !== 1.7)) { camRef.fov = 55; camRef.updateProjectionMatrix(); camRef.position.y = 1.7; } },
    update(dt, cam, setLook, t, free = () => true) {
      if (!active) return;
      const U = me.userData; let moving = false;
      if (touring && path.length) {
        const tgt = path[0], dx = tgt[0] - pos.x, dz = tgt[1] - pos.y, d = Math.hypot(dx, dz), step = 4.6 * dt;
        if (d <= step) { pos.set(tgt[0], tgt[1]); path.shift(); if (!path.length) { touring = false; show(idx); arriveT = 3; phase = 'wide'; spot = null; } }
        else { pos.x += dx / d * step; pos.y += dz / d * step; me.rotation.y = Math.atan2(dx, dz); moving = true; }
        me.position.set(pos.x, 0, pos.y);
        // the camera follows a few metres behind, looking past the guide
        let back = 4.5, bx, bz; do { bx = pos.x - Math.sin(me.rotation.y) * back; bz = pos.y - Math.cos(me.rotation.y) * back; back -= 0.5; } while (back > 1.2 && !free(bx, bz));
        if (!free(bx, bz)) { bx = cam.position.x; bz = cam.position.z; }
        cam.position.x += (bx - cam.position.x) * Math.min(1, dt * 2.5); cam.position.z += (bz - cam.position.z) * Math.min(1, dt * 2.5); cam.position.y += (1.7 - cam.position.y) * Math.min(1, dt * 2);
        if (cam.fov !== 55) { cam.fov += (55 - cam.fov) * Math.min(1, dt * 2); if (Math.abs(cam.fov - 55) < 0.2) cam.fov = 55; cam.updateProjectionMatrix(); }
        setLook(pos.x + Math.sin(me.rotation.y) * 6, pos.y + Math.cos(me.rotation.y) * 6, 0.25);
      } else {
        // at a stop: turn to face you, point at the building now and then
        // while explaining he turns so his left arm (about 46° off his facing in the clip) points straight at the building
        const S = STOPS[idx], toCam = Math.atan2(cam.position.x - pos.x, cam.position.z - pos.y);
        const P = S.point || S.look, want = model && talking > 0 && P ? Math.atan2(P[0] - pos.x, P[1] - pos.y) - 0.81 : (phase === 'close' && spot ? Math.atan2(spot[0] - pos.x, spot[1] - pos.y) : toCam);
        const tall = cam.aspect < 1;
        const sees = (x, z) => { for (let i = 1; i < 12; i++) if (!free(x + (pos.x - x) * i / 12, z + (pos.y - z) * i / 12)) return false; return true; };
        if (arriveT > 0 && P && talking <= 0) { phase = 'close'; spot = null; arriveT = 0; }
        if (arriveT > 0 && P) {
          // 1) while he explains: a wide three-quarter shot from his front-left, so you see his face, his arm and the
          //    whole building he points at; the spot is picked once on arrival so the camera does not wander
          const dx = P[0] - pos.x, dz = P[1] - pos.y, d = Math.hypot(dx, dz) || 1, tb = Math.atan2(dx, dz);
          if (!spot) {
            const tries = tall ? [[-2.3, 9], [-2.5, 8], [-2.1, 8], [-2.7, 7], [-2.3, 6], [-1.9, 6], [-2.6, 5], [-2.2, 4]] : [[-2.0, 7], [-2.2, 7], [-1.8, 6.5], [-2.4, 6], [-2.0, 5], [-2.6, 5], [-1.7, 4.5], [-2.2, 4]];
            const mx = pos.x + dx / d * Math.min(d, 18) * 0.35, mz = pos.y + dz / d * Math.min(d, 18) * 0.35;
            const line = (x, z, X, Z) => { const n = Math.ceil(Math.hypot(X - x, Z - z) / 0.5); for (let i = 1; i < n; i++) if (!free(x + (X - x) * i / n, z + (Z - z) * i / n)) return false; return true; };
            for (const [ang, D] of tries) { const x = pos.x + Math.sin(tb + ang) * D, z = pos.y + Math.cos(tb + ang) * D; if (free(x, z) && sees(x, z) && line(x, z, mx, mz)) { spot = [x, z]; break; } }
            if (!spot) for (const [bk, sdw] of [[9, -2.5], [7, -2], [5, -1.5], [4, 0]]) { const x = pos.x - dx / d * bk - dz / d * sdw, z = pos.y - dz / d * bk + dx / d * sdw; if (free(x, z) && sees(x, z)) { spot = [x, z]; break; } }
            if (!spot) spot = [cam.position.x, cam.position.z];
          }
          const k = snap ? 1 : Math.min(1, dt * 1.6); snap = false;
          cam.position.x += (spot[0] - cam.position.x) * k; cam.position.z += (spot[1] - cam.position.z) * k;
          cam.position.y += (2.4 - cam.position.y) * k; cam.fov += ((tall ? 84 : 68) - cam.fov) * k; cam.updateProjectionMatrix();
          // look between him and the building
          const m = Math.min(d, 18) * 0.35; setLook(pos.x + dx / d * m, pos.y + dz / d * m, k, tall ? -0.13 : -0.07);
        } else if (phase === 'close') {
          // 2) when he has finished: the camera moves in on him, at face height, so you can see his features
          if (!spot) {
            const cb = Math.atan2(cam.position.x - pos.x, cam.position.z - pos.y);
            for (const [db, D] of [[0, tall ? 3.0 : 2.6], [0.4, 2.6], [-0.4, 2.6], [0.8, 2.3], [-0.8, 2.3], [0, 1.9]]) { const x = pos.x + Math.sin(cb + db) * D, z = pos.y + Math.cos(cb + db) * D; if (free(x, z, 0.3) && sees(x, z)) { spot = [x, z]; break; } }
            if (!spot) spot = [cam.position.x, cam.position.z];
          }
          const k = Math.min(1, dt * 1.4);
          cam.position.x += (spot[0] - cam.position.x) * k; cam.position.z += (spot[1] - cam.position.z) * k;
          cam.position.y += (1.5 - cam.position.y) * k; cam.fov += ((tall ? 58 : 42) - cam.fov) * k; cam.updateProjectionMatrix();
          setLook(pos.x, pos.y, k, tall ? -0.12 : -0.04);
        }
        let dr = want - me.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); me.rotation.y += dr * Math.min(1, dt * 3);
        if (!touring && talking > 0) talking -= dt * 0.6;
        void S;
      }
      const sw = moving ? Math.sin(t * 9) * 0.55 : 0;
      U.legL.rotation.x = sw; U.legR.rotation.x = -sw; U.armL.rotation.x = -sw * 0.8;
      const talk = !moving && talking > 0;
      U.armR.rotation.x = moving ? sw * 0.8 : (talk ? -0.5 + Math.sin(t * 3) * 0.12 : 0);
      U.armR.rotation.z = 0.12; U.armL.rotation.z = -0.12;
      if (mixer) {
        playClip(talk ? 'Explain_Point' : 'Idle');
        mixer.update(dt);
        // the clips have no walk, so the legs and arms swing on top of the standing pose; every frame starts from
        // the saved standing pose (the mixer does not rewrite bones whose keys never change, so offsets would pile up)
        const B = bones; if (!base) { base = {}; for (const n in B) if (B[n]) base[n] = B[n].quaternion.clone(); }
        const legs = ['thighL', 'thighR', 'shinL', 'shinR'], arms = ['upper_armL', 'upper_armR'];
        if (moving || wasMoving) for (const n of [...legs, ...arms]) if (B[n]) B[n].quaternion.copy(base[n]);
        if (moving) {
          const w = Math.sin(t * 9);
          B.thighL?.rotateX(-w * 0.45); B.thighR?.rotateX(w * 0.45);
          B.shinL?.rotateX(Math.max(0, w) * 0.6 + 0.05); B.shinR?.rotateX(Math.max(0, -w) * 0.6 + 0.05);
          B.upper_armL?.rotateX(w * 0.35); B.upper_armR?.rotateX(-w * 0.35);
        }
        wasMoving = moving;
        // he turns his head towards the camera (as far as a neck goes) while he points at the building
        if (B.head && B.neck) {
          B.head.quaternion.copy(base.head); B.neck.quaternion.copy(base.neck);
          if (!moving) { let ha = Math.atan2(cam.position.x - pos.x, cam.position.z - pos.y) - me.rotation.y; ha = Math.atan2(Math.sin(ha), Math.cos(ha)); ha = Math.max(-1.0, Math.min(1.0, ha));
            headTurn += (ha - headTurn) * Math.min(1, dt * 4); } else headTurn *= Math.max(0, 1 - dt * 4);
          B.neck.rotateY(headTurn * 0.4); B.head.rotateY(headTurn * 0.6);
        }
      }
      { const tg = me.getObjectByName('tag'); if (tg) tg.material.opacity += ((phase === 'close' ? 0 : 1) - tg.material.opacity) * Math.min(1, dt * 4); }
      me.children.forEach(o => { if (o.type === 'Mesh' && o.geometry.type === 'RingGeometry') o.material.opacity = 0.35 + 0.3 * Math.sin(t * 3); });
      me.position.y = moving ? Math.abs(Math.sin(t * 9)) * 0.025 : 0; U.head.rotation.z = moving ? Math.sin(t * 4.5) * 0.05 : Math.sin(t * 1.5) * 0.04;
    },
  };
}
