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
  const g = new THREE.Group(), m = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
  const skin = m('#c99a78'), hoodie = m('#e8622c'), pants = m('#2b3036'), shoe = m('#f2f2f2'), hair = m('#2a211c'), bag = m('#24323f');
  const legL = new THREE.Group(), legR = new THREE.Group();
  for (const [leg, x] of [[legL, -0.11], [legR, 0.11]]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.18), pants); l.position.y = -0.39; leg.add(l);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.3), shoe); s.position.set(0, -0.8, 0.05); leg.add(s);
    leg.position.set(x, 0.86, 0); g.add(leg);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), hoodie); body.position.y = 1.18; g.add(body);
  // orange MDU hoodie with the wordmark across the chest
  { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#e8622c'; x.fillRect(0, 0, 128, 64);
    x.fillStyle = '#fff'; x.font = '900 44px Arial'; x.textAlign = 'center'; x.fillText('mdu', 64, 46);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardMaterial({ map: t })); badge.position.set(0, 1.27, 0.142); g.add(badge);
    const back = badge.clone(); back.rotation.y = Math.PI; back.position.set(0, 1.27, -0.142); g.add(back); }
  const lanyard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), new THREE.MeshStandardMaterial({ color: '#ffffff' })); lanyard.position.set(-0.08, 1.12, 0.15); g.add(lanyard);

  const armL = new THREE.Group(), armR = new THREE.Group();
  for (const [arm, x] of [[armL, -0.31], [armR, 0.31]]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.58, 0.15), hoodie); a.position.y = -0.27; arm.add(a);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.12), skin); h.position.y = -0.6; arm.add(h);
    arm.position.set(x, 1.46, 0); g.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), skin); head.position.y = 1.7; g.add(head);
  // the hood is up: an orange shell over the head and neck, open around the face, with a soft rim
  { const shell = new THREE.Mesh(new THREE.SphereGeometry(0.215, 20, 14, Math.PI * 0.18, Math.PI * 1.64, 0, Math.PI * 0.78), hoodie); shell.rotation.y = Math.PI; shell.position.set(0, 1.71, -0.015); shell.scale.set(1, 1.08, 1.05); g.add(shell);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.032, 8, 24, Math.PI * 1.35), hoodie); rim.rotation.z = -Math.PI * 0.175 + Math.PI / 2 - Math.PI * 0.675 + Math.PI / 2; rim.position.set(0, 1.71, 0.155); g.add(rim);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.16, 16), hoodie); neck.position.y = 1.52; g.add(neck);
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.04), hair); fringe.position.set(0, 1.83, 0.155); g.add(fringe); }
  for (const x of [-0.06, 0.06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), m('#1b1b1b')); e.position.set(x, 1.72, 0.155); g.add(e); }
  
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 28), new THREE.MeshBasicMaterial({ color: '#e8622c', transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
  { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#29abe2'; x.beginPath(); x.roundRect(4, 4, 248, 56, 28); x.fill(); x.fillStyle = '#fff'; x.font = '700 34px Arial'; x.textAlign = 'center'; x.fillText('Fedaa', 128, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); tag.scale.set(0.8, 0.2, 1); tag.position.y = 2.15; tag.renderOrder = 10; g.add(tag); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { legL, legR, armL, armR, armWave: armR };
  return g;
}

export function createGuide(scene) {
  const me = character(); scene.add(me);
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
      me.position.y = moving ? Math.abs(Math.sin(t * 9)) * 0.04 : 0;
    },
  };
}
