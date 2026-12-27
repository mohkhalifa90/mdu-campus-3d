// The campus guide (Västerås, Walk mode): a small character who walks ahead of you,
// takes you from stop to stop and tells you what each building holds for students.
import * as THREE from 'three';

const STOPS = [
  { at: [-124, -98], look: [-90, -20], title: 'The MDU bus',
    text: 'Hi! I’m Fedaa from the student union, and I’ll show you around Campus Västerås. The free MDU bus to Eskilstuna stops right here on Vasagatan. Follow me — the campus is a two-minute walk.' },
  { at: [-82, 21], look: [-62, -12], via: [[-110, -62], [-94, 0], [-86, 18]], title: 'University Library',
    text: 'This timber-and-glass building is the University Library: quiet reading rooms, group-study rooms, computers and printers. The library desk can help you find books and articles.' },
  { at: [-30, 6], look: [5, -15], via: [[-64, 13], [-45, 2]], title: 'The square and the bridge',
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
  const skin = m('#e9b48f'), hoodie = m('#f25a0c'), hoodieD = m('#c94a0a'), pants = m('#2d3440'), shoe = m('#ffffff'), sole = m('#ff9a3c');
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
  // legs
  const legL = new THREE.Group(), legR = new THREE.Group();
  for (const [leg, x] of [[legL, -0.13], [legR, 0.13]]) {
    const l = add(new THREE.Mesh(cap(0.1, 0.36), pants), leg); l.position.y = -0.24;
    const sh = add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), shoe), leg); sh.scale.set(1, 0.65, 1.45); sh.position.set(0, -0.5, 0.05);
    const so = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16), sole); so.scale.z = 1.5; so.position.set(0, -0.56, 0.05); leg.add(so);
    leg.position.set(x, 0.62, 0); g.add(leg);
  }
  // body: a round hoodie with a front pocket and the wordmark
  const body = add(new THREE.Mesh(cap(0.3, 0.32), hoodie)); body.scale.set(1, 1, 0.82); body.position.y = 0.95;
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.02), hoodieD); pocket.position.set(0, 0.82, 0.245); g.add(pocket);
  { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '900 46px Arial'; x.textAlign = 'center'; x.fillText('mdu', 64, 48);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), new THREE.MeshBasicMaterial({ map: t, transparent: true })); w.position.set(0, 1.02, 0.252); g.add(w); }
  for (const x of [-0.05, 0.05]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), m('#ffffff')); st.position.set(x, 1.15, 0.24); g.add(st); }
  // arms with round hands
  const armL = new THREE.Group(), armR = new THREE.Group();
  for (const [arm, x] of [[armL, -0.36], [armR, 0.36]]) {
    const a = add(new THREE.Mesh(cap(0.085, 0.3), hoodie), arm); a.position.y = -0.2;
    const h = add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), skin), arm); h.position.y = -0.43;
    arm.position.set(x, 1.18, 0); arm.rotation.z = x < 0 ? -0.12 : 0.12; g.add(arm);
  }
  // big head inside the hood
  const head = new THREE.Group(); head.position.y = 1.58; g.add(head);
  const face = add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 20), skin), head); face.scale.set(1, 0.95, 0.95);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.35, 28, 20, Math.PI * 0.82, Math.PI * 1.36, 0, Math.PI * 0.66), new THREE.MeshToonMaterial({ color: '#f25a0c', gradientMap: ramp, side: THREE.DoubleSide })); hood.position.set(0, 0.03, -0.05); hood.rotation.x = -0.25; head.add(hood);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 10, 32, Math.PI * 0.9), hoodie); rim.rotation.set(-0.25, 0, Math.PI * 0.05); rim.position.set(0, 0.06, 0.07); head.add(rim);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.305, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.3), m('#3a2418')); hair.position.set(0, 0.03, 0.0); hair.rotation.x = 0.12; head.add(hair);
  for (const x of [-0.25, 0.25]) { const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 4, 8), m('#3a2418')); lock.position.set(x * 1.02, -0.08, 0.02); head.add(lock); }
  // eyes with highlights, brows, cheeks and a smile
  for (const x of [-0.105, 0.105]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' })); w.scale.set(0.85, 1, 0.5); w.position.set(x, 0.02, 0.255); head.add(w);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: '#2b1a12' })); p.scale.set(0.9, 1, 0.5); p.position.set(x, 0.01, 0.285); head.add(p);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); hl.position.set(x + 0.018, 0.035, 0.31); head.add(hl);
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.06, 4, 8), new THREE.MeshBasicMaterial({ color: '#3a2418' })); br.rotation.z = Math.PI / 2 + (x < 0 ? 0.15 : -0.15); br.position.set(x, 0.12, 0.27); head.add(br);
    const ck = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: '#f39a8a', transparent: true, opacity: 0.7 })); ck.scale.set(1.2, 0.7, 0.3); ck.position.set(x * 1.45, -0.08, 0.255); head.add(ck);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 16, Math.PI), new THREE.MeshBasicMaterial({ color: '#7a2a1a' })); smile.rotation.z = Math.PI; smile.scale.set(1, 0.55, 1); smile.position.set(0, -0.07, 0.282); head.add(smile);
  // backpack
  const pack = add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 0.16), m('#29abe2'))); pack.position.set(0, 1.0, -0.3);
  // dark outline on every main part (inverted hull)
  for (const p of parts) { const o = new THREE.Mesh(p.geometry, ink); o.scale.setScalar(1.06); p.add(o); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 28), new THREE.MeshBasicMaterial({ color: '#e8622c', transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
  { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#29abe2'; x.beginPath(); x.roundRect(4, 4, 248, 56, 28); x.fill(); x.fillStyle = '#fff'; x.font = '700 34px Arial'; x.textAlign = 'center'; x.fillText('Fedaa', 128, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); tag.scale.set(0.8, 0.2, 1); tag.position.y = 2.18; tag.renderOrder = 10; g.add(tag); }
  g.traverse(o => { if (o.isMesh && o.material !== ink) o.castShadow = true; });
  g.scale.setScalar(1.05);
  g.userData = { legL, legR, armL, armR, head };
  return g;
}

export function createGuide(scene) {
  const me = character(); me.name = 'fedaa'; scene.add(me);
  const ui = document.createElement('div'); ui.className = 'guide'; ui.hidden = true;
  ui.innerHTML = `<div class="gb"><i class="gw">Fedaa · Mälardalens Studentkår</i><b class="gt"></b><p class="gx"></p></div>
    <div class="gc"><button type="button" class="gp" aria-label="Previous stop">‹</button><span class="gn"></span><button type="button" class="gnx">Next stop ›</button></div>`;
  document.body.appendChild(ui);
  const $ = s => ui.querySelector(s);
  let idx = 0, path = [], touring = false, talking = 0;
  const pos = new THREE.Vector2(...STOPS[0].at); me.position.set(pos.x, 0, pos.y);

  function show(i) {
    const S = STOPS[i]; $('.gt').textContent = S.title; $('.gx').textContent = S.text;
    $('.gn').textContent = `${i + 1} / ${STOPS.length}`; $('.gp').disabled = i === 0;
    $('.gnx').textContent = i === STOPS.length - 1 ? 'Start again ↺' : 'Next stop ›'; talking = 2.5;
  }
  function go(i) {
    // queue the walk: whatever is left of the current walk, then the route to the next stop
    idx = (i + STOPS.length) % STOPS.length;
    const S = STOPS[idx];
    path = idx === 0 ? [...path, ...[...STOPS].reverse().flatMap(T => [T.at, ...((T.via || []).slice().reverse())]).slice(1), S.at] : [...path, ...(S.via || []), S.at];
    touring = true; $('.gt').textContent = 'Follow me!'; $('.gx').textContent = `On our way to ${S.title}.`; $('.gn').textContent = `${idx + 1} / ${STOPS.length}`;
  }
  $('.gnx').onclick = e => { e.stopPropagation(); go(idx === STOPS.length - 1 ? 0 : idx + 1); };
  $('.gp').onclick = e => { e.stopPropagation(); if (idx > 0) { idx--; const S = STOPS[idx]; path = [S.at]; touring = true; $('.gt').textContent = 'Follow me!'; $('.gx').textContent = `Back to ${S.title}.`; } };

  return {
    stops: STOPS,
    start(cam, setLook) {
      ui.hidden = false; idx = 0; path = []; touring = false;
      const S = STOPS[0]; pos.set(...S.at); me.position.set(pos.x, 0, pos.y);
      cam.position.set(S.at[0] - 5.5, 1.7, S.at[1] - 4.5); setLook(S.at[0], S.at[1]); show(0);
    },
    stop() { ui.hidden = true; touring = false; },
    get touring() { return touring; },
    cancel() { touring = false; path = []; show(idx); },
    update(dt, cam, setLook, t, free = () => true) {
      const U = me.userData; let moving = false;
      if (touring && path.length) {
        const tgt = path[0], dx = tgt[0] - pos.x, dz = tgt[1] - pos.y, d = Math.hypot(dx, dz), step = 4.6 * dt;
        if (d <= step) { pos.set(tgt[0], tgt[1]); path.shift(); if (!path.length) { touring = false; show(idx); } }
        else { pos.x += dx / d * step; pos.y += dz / d * step; me.rotation.y = Math.atan2(dx, dz); moving = true; }
        me.position.set(pos.x, 0, pos.y);
        // the camera follows a few metres behind, looking past the guide
        let back = 4.5, bx, bz; do { bx = pos.x - Math.sin(me.rotation.y) * back; bz = pos.y - Math.cos(me.rotation.y) * back; back -= 0.5; } while (back > 1.2 && !free(bx, bz));
        cam.position.x += (bx - cam.position.x) * Math.min(1, dt * 2.5); cam.position.z += (bz - cam.position.z) * Math.min(1, dt * 2.5); cam.position.y = 1.7;
        setLook(pos.x + Math.sin(me.rotation.y) * 6, pos.y + Math.cos(me.rotation.y) * 6, 0.25);
      } else {
        // at a stop: turn to face you, point at the building now and then
        const S = STOPS[idx], toCam = Math.atan2(cam.position.x - pos.x, cam.position.z - pos.y);
        let dr = toCam - me.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); me.rotation.y += dr * Math.min(1, dt * 3);
        if (!touring && talking > 0) talking -= dt;
        void S;
      }
      const sw = moving ? Math.sin(t * 9) * 0.55 : 0;
      U.legL.rotation.x = sw; U.legR.rotation.x = -sw; U.armL.rotation.x = -sw * 0.8;
      U.armR.rotation.x = moving ? sw * 0.8 : (talking > 0 ? -2.4 + Math.sin(t * 6) * 0.35 : 0);
      me.children.forEach(o => { if (o.type === 'Mesh' && o.geometry.type === 'RingGeometry') o.material.opacity = 0.35 + 0.3 * Math.sin(t * 3); });
      me.position.y = moving ? Math.abs(Math.sin(t * 9)) * 0.05 : 0; U.head.rotation.z = moving ? Math.sin(t * 4.5) * 0.05 : Math.sin(t * 1.5) * 0.04;
    },
  };
}
