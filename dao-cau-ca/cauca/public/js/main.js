// Kết nối server, nhân vật, điều khiển, vòng lặp game
import * as THREE from 'three';
import { createWorld, groundHeight, label } from './world.js';
import { makeRod, makeBobber, makeCreature, mesh, mat } from './models.js';
import { createMinigame } from './fishing.js';
import { $, el, toast, initUI, refreshPanel, addChat, showCatch } from './ui.js';

export const state = { me: null, fish: [], weathers: [], spawns: [], weather: null, auto: true, time: 0.4, admin: false };
let ws, world, mini, player;
const others = new Map();
const spawnMeshes = new Map();
export const send = (msg) => ws?.readyState === 1 && ws.send(JSON.stringify(msg));
export const myPos = () => player.group.position;
/** Điểm trên mặt nước trước mặt nhân vật */
export const aheadOfMe = (d = 10) => ({ x: myPos().x + Math.sin(player.group.rotation.y) * d, z: myPos().z + Math.cos(player.group.rotation.y) * d });
export function teleport(x, z) {
  stopFishing();
  player.group.position.set(x, Math.max(0, groundHeight(x, z)), z);
  player.group.rotation.y = Math.PI; // quay mặt vào đảo
}
/** Chỗ có nước gần nhân vật để thả sinh vật (không thả ngay sau lưng, nơi camera đứng) */
export function summonSpot() {
  const p = myPos(), face = player.group.rotation.y;
  for (const d of [14, 20, 28]) for (const turn of [0, 0.9, -0.9, 1.6, -1.6]) {
    const x = p.x + Math.sin(face + turn) * d, z = p.z + Math.cos(face + turn) * d;
    if (groundHeight(x, z) < -1) return { x, z };
  }
  return aheadOfMe(14);
}

/* ---------- Đăng nhập ---------- */
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let token = store.get('token');
if (!token) { token = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join(''); store.set('token', token); }
$('#name').value = store.get('name') || '';

$('#login').onsubmit = (e) => {
  e.preventDefault();
  $('#loginError').textContent = 'Đang kết nối...';
  ws?.close();
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => send({ t: 'join', name: $('#name').value, password: $('#pass').value, token });
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); on[m.t]?.(m); };
  ws.onclose = (ev) => {
    if (!state.me) return;
    toast(ev.code === 4000 ? 'Bạn đã bị admin mời ra' : 'Mất kết nối server, đang tải lại...');
    setTimeout(() => location.reload(), 4000);
  };
};

/* ---------- Nhân vật ---------- */
function makeAvatar(name, admin, design, hue) {
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const shirt = new THREE.Color().setHSL(hue % 1, 0.65, 0.5).getHexString();
  const legs = [-0.22, 0.22].map(x => { const l = new THREE.Group(); l.position.set(x, 0.8, 0); mesh(new THREE.BoxGeometry(0.34, 0.8, 0.36), '#2b3550', 0, -0.4, 0, l); body.add(l); return l; });
  mesh(new THREE.BoxGeometry(0.9, 0.95, 0.48), '#' + shirt, 0, 1.28, 0, body);
  mesh(new THREE.BoxGeometry(0.62, 0.58, 0.58), '#f2c49b', 0, 2.06, 0, body);
  for (const s of [-0.14, 0.14]) mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), '#222', s, 2.1, 0.3, body);
  mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 12), '#d8b463', 0, 2.38, 0, body);
  mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.3, 12), '#d8b463', 0, 2.55, 0, body);
  mesh(new THREE.BoxGeometry(0.28, 0.9, 0.3), '#' + shirt, -0.6, 1.3, 0, body);
  mesh(new THREE.BoxGeometry(0.28, 0.3, 0.85), '#' + shirt, 0.6, 1.5, 0.28, body);

  const hand = new THREE.Group(); hand.position.set(0.6, 1.45, 0.65); hand.rotation.set(0.7, 0, -0.35); body.add(hand);
  const tag = label((admin ? '👑 ' : '') + name, 30); tag.position.y = 3.2; group.add(tag);

  const boat = new THREE.Group();
  mesh(new THREE.BoxGeometry(2.2, 0.5, 3.4), '#8b5a2b', 0, 0, 0, boat);
  mesh(new THREE.ConeGeometry(1.55, 1.6, 4), '#8b5a2b', 0, 0, 2.45, boat).rotation.set(Math.PI / 2, Math.PI / 4, 0);
  for (const s of [-1.15, 1.15]) mesh(new THREE.BoxGeometry(0.2, 0.35, 3.4), '#c98a4b', s, 0.35, 0, boat);
  boat.visible = false; group.add(boat);

  const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3)), new THREE.LineBasicMaterial({ color: '#fff' }));
  line.frustumCulled = false; line.visible = false;
  const sparks = Array.from({ length: 14 }, () => mesh(new THREE.OctahedronGeometry(0.06), mat('#fff', { emissive: '#fff', emissiveIntensity: 1 }), 0, 0, 0, hand));
  world.scene.add(group, line);

  const a = { group, body, legs, hand, boat, line, sparks, rod: null, bobber: null, design: null, cast: null, walk: 0 };
  setDesign(a, design);
  return a;
}

function setDesign(a, design) {
  if (a.rod) a.hand.remove(a.rod);
  if (a.bobber) world.scene.remove(a.bobber);
  a.design = design;
  a.rod = makeRod(design); a.hand.add(a.rod);
  a.bobber = makeBobber(design); a.bobber.visible = false; world.scene.add(a.bobber);
  a.line.material.color.set(design.line);
}

function removeAvatar(a) { world.scene.remove(a.group, a.line, a.bobber); }

const AURA = { sparkle: ['#fff6a8', 0.6], fire: ['#ff6a00', 1.6], bubble: ['#9fe8ff', 0.7], heart: ['#ff5c9a', 0.5], rainbow: [null, 0.8] };
const tipPos = new THREE.Vector3(), bobPos = new THREE.Vector3();
function animateAvatar(a, t, dt, moving, boat) {
  a.walk += moving && !boat ? dt * 10 : 0;
  const swing = moving && !boat ? Math.sin(a.walk) * 0.6 : 0;
  a.legs[0].rotation.x = swing; a.legs[1].rotation.x = -swing;
  a.boat.visible = boat;
  a.body.position.y = boat ? 0.15 : 0;

  const aura = AURA[a.design.aura];
  a.sparks.forEach((s, i) => {
    s.visible = !!aura;
    if (!aura) return;
    const k = (t * aura[1] * 0.5 + i / a.sparks.length) % 1;
    s.position.set(Math.sin(i * 2.4 + t * 2) * 0.25, k * a.design.length * 1.1, Math.cos(i * 2.4 + t * 2) * 0.25);
    s.scale.setScalar(1.4 - k);
    const c = aura[0] || `hsl(${(i * 25 + t * 90) % 360},100%,65%)`;
    s.material.color.set(c); s.material.emissive.set(c);
  });

  const c = a.cast;
  a.bobber.visible = a.line.visible = !!c;
  if (!c) return;
  c.t = Math.min(1, c.t + dt * 1.8);
  a.group.updateMatrixWorld(true);
  a.rod.userData.tip.getWorldPosition(tipPos);
  const water = c.biting ? -0.15 + Math.sin(t * 22) * 0.15 : 0.12 + Math.sin(t * 2.5) * 0.06;
  bobPos.set(c.x, water, c.z).lerpVectors(tipPos, bobPos.clone(), c.t);
  bobPos.y += Math.sin(c.t * Math.PI) * 3.5;
  a.bobber.position.copy(bobPos);
  const arr = a.line.geometry.attributes.position.array;
  for (let i = 0; i < 12; i++) {
    const k = i / 11;
    arr.set([tipPos.x + (bobPos.x - tipPos.x) * k, tipPos.y + (bobPos.y - tipPos.y) * k - Math.sin(k * Math.PI) * (c.biting ? 0 : 0.6), tipPos.z + (bobPos.z - tipPos.z) * k], i * 3);
  }
  a.line.geometry.attributes.position.needsUpdate = true;
}

/* ---------- Sinh vật được triệu hồi ---------- */
function syncSpawns() {
  for (const [sid, o] of spawnMeshes) if (!state.spawns.some(s => s.sid === sid)) { world.scene.remove(o); spawnMeshes.delete(sid); }
  for (const s of state.spawns) {
    if (spawnMeshes.has(s.sid)) continue;
    const f = state.fish.find(x => x.id === s.fishId);
    if (!f) continue;
    const o = new THREE.Group(), c = makeCreature(f);
    c.scale.multiplyScalar(2); o.add(c);
    const tag = label(`✨ ${f.name}`, 30); tag.position.y = 2 + f.scale * 1.5; o.add(tag);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.9, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: state.rarities[f.rarity].color, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 15; o.add(beam);
    o.userData = { s, f, c };
    world.scene.add(o); spawnMeshes.set(s.sid, o);
  }
}

/* ---------- Tin nhắn từ server ---------- */
const on = {
  joinError: (m) => { $('#loginError').textContent = m.msg; },
  welcome(m) {
    store.set('name', m.name);
    Object.assign(state, { id: m.id, name: m.name, admin: m.admin, uploadKey: m.uploadKey, islands: m.islands, rarities: m.rarities, shapes: m.shapes, shop: m.shop, fish: m.fish, weathers: m.weathers, spawns: m.spawns, others: m.players });
    world = createWorld($('#game'), m.islands);
    mini = createMinigame((ok) => send({ t: 'reel', ok }));
  },
  me(m) {
    const first = !state.me;
    state.me = m;
    if (first) start();
    else if (JSON.stringify(player.design) !== JSON.stringify(m.design)) setDesign(player, m.design);
    $('#money').textContent = m.money.toLocaleString('vi-VN');
    refreshPanel('me');
  },
  join: (m) => addOther(m.player),
  leave: (m) => { const o = others.get(m.id); if (o) removeAvatar(o); others.delete(m.id); },
  design: (m) => { const o = others.get(m.id); if (o) setDesign(o, m.design); },
  cast: (m) => { const o = others.get(m.id); if (o) o.cast = { x: m.x, z: m.z, t: 0 }; },
  uncast: (m) => { const o = others.get(m.id); if (o) o.cast = null; },
  pos(m) {
    for (const [id, x, y, z, ry, boat] of m.list) { const o = others.get(id); if (o) o.target = { x, y, z, ry, boat }; }
  },
  weather(m) {
    state.weather = m.weather; state.auto = m.auto; state.time = m.time;
    world?.setWeather(m.weather);
    $('#weatherChip').textContent = `${m.weather.icon} ${m.weather.name}${m.weather.luck !== 1 ? ` · may mắn x${m.weather.luck}` : ''}`;
  },
  weathers: (m) => { state.weathers = m.weathers; refreshPanel('weathers'); },
  fish: (m) => { state.fish = m.fish; for (const [, o] of spawnMeshes) world.scene.remove(o); spawnMeshes.clear(); syncSpawns(); refreshPanel('fish'); },
  spawns: (m) => { state.spawns = m.spawns; syncSpawns(); },
  chat: (m) => addChat(m),
  err: (m) => toast('⚠️ ' + m.msg),
  info: (m) => toast('✅ ' + m.msg),
  bite(m) {
    if (!player.cast) return;
    player.cast.biting = true;
    $('#bite').hidden = false;
    setTimeout(() => { $('#bite').hidden = true; if (player.cast) mini.start(m, player.design.bar); }, 700);
  },
  result(m) {
    stopFishing(false);
    if (m.ok) showCatch(m.item, m.fish, m.first);
    else toast(m.msg || 'Cá sổng mất rồi 😢');
  },
};

function addOther(p) {
  const a = makeAvatar(p.name, p.admin, p.design, p.id * 0.37);
  a.group.position.set(p.x, p.y, p.z);
  a.target = p;
  others.set(p.id, a);
}

/* ---------- Câu ---------- */
function stopFishing(tell = true) {
  if (!player?.cast) return;
  player.cast = null;
  mini.stop();
  $('#bite').hidden = true;
  if (tell) send({ t: 'cancel' });
}

function castAt(x, z) {
  if (player.cast) return;
  const p = myPos();
  let dx = x - p.x, dz = z - p.z;
  const d = Math.hypot(dx, dz) || 1, len = Math.min(28, Math.max(4, d));
  x = p.x + dx / d * len; z = p.z + dz / d * len;
  if (groundHeight(x, z) > -0.1) return toast('Phải quăng xuống nước!');
  player.group.rotation.y = Math.atan2(dx, dz);
  player.cast = { x, z, t: 0 };
  $('#catch').hidden = true;
  send({ t: 'move', x: p.x, y: p.y, z: p.z, ry: player.group.rotation.y, boat: player.isBoat });
  send({ t: 'cast', x, z });
}
function castAhead() {
  if (player.cast) return stopFishing();
  for (const d of [10, 15, 20, 26]) { const a = aheadOfMe(d); if (groundHeight(a.x, a.z) < -0.1) return castAt(a.x, a.z); }
  toast('Quay mặt ra biển rồi quăng nhé');
}

/* ---------- Điều khiển + vòng lặp ---------- */
function start() {
  $('#login').hidden = true; $('#hud').hidden = false; $('#adminBtn').hidden = !state.admin;
  player = makeAvatar(state.name, state.admin, state.me.design, state.id * 0.37);
  player.group.position.set((Math.random() - 0.5) * 6, 2, 10);
  for (const p of state.others) addOther(p);
  initUI();
  syncSpawns();

  const keys = new Set(), stick = { x: 0, y: 0 };
  let yaw = 0, pitch = 0.38, dist = 12, drag = null;
  const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  const busy = () => !$('#builder').hidden;
  addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && !typing() && !busy()) { e.preventDefault(); $('#chatInput').focus(); return; }
    if (typing() || busy()) return;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyF' && !e.repeat) castAhead();
    if (e.code === 'Escape') stopFishing();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  const canvas = $('#game');
  canvas.addEventListener('pointerdown', (e) => { document.activeElement?.blur(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX; drag.y = e.clientY;
    if (mini.active) return;
    yaw -= dx * 0.006; pitch = Math.min(1.3, Math.max(0.05, pitch + dy * 0.004));
  });
  const ray = new THREE.Raycaster(), water = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  canvas.addEventListener('pointerup', (e) => {
    const click = drag && drag.moved < 8;
    drag = null;
    if (!click || mini.active) return;
    if (player.cast) return stopFishing();
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: -e.clientY / innerHeight * 2 + 1 }, world.camera);
    if (ray.ray.intersectPlane(water, hit)) castAt(hit.x, hit.z);
  });
  canvas.addEventListener('wheel', (e) => { dist = Math.min(35, Math.max(5, dist + e.deltaY * 0.01)); }, { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const pad = $('#stick'), knob = pad.firstElementChild;
  const moveStick = (e) => {
    const r = pad.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / 45, y = (e.clientY - r.top - r.height / 2) / 45;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 35}px,${y * 35}px)`;
  };
  pad.onpointerdown = (e) => { pad.setPointerCapture(e.pointerId); moveStick(e); };
  pad.onpointermove = (e) => pad.hasPointerCapture(e.pointerId) && moveStick(e);
  pad.onpointerup = pad.onpointercancel = () => { stick.x = stick.y = 0; knob.style.transform = ''; };
  $('#castBtn').onclick = castAhead;

  const clock = new THREE.Clock(), camTarget = new THREE.Vector3(), camPos = new THREE.Vector3();
  let sendAt = 0, t = 0;
  world.camera.position.set(0, 8, 24);

  world.renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05); t += dt;
    if (busy()) return;
    state.time = (state.time + dt / 600) % 1;
    const pos = player.group.position;

    let ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x;
    let iz = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + stick.y;
    const moving = Math.hypot(ix, iz) > 0.15 && !mini.active;
    if (moving) {
      stopFishing();
      const l = Math.max(1, Math.hypot(ix, iz)); ix /= l; iz /= l;
      const speed = player.isBoat ? (keys.has('ShiftLeft') ? 34 : 18) : (keys.has('ShiftLeft') ? 13 : 8);
      const dx = ix * Math.cos(yaw) + iz * Math.sin(yaw), dz = -ix * Math.sin(yaw) + iz * Math.cos(yaw);
      const nx = Math.min(390, Math.max(-390, pos.x + dx * speed * dt)), nz = Math.min(390, Math.max(-390, pos.z + dz * speed * dt));
      if (groundHeight(nx, nz) - Math.max(0, pos.y) < 2.2) { pos.x = nx; pos.z = nz; } // vách quá cao thì chặn
      player.group.rotation.y = Math.atan2(dx, dz);
    }
    const gh = groundHeight(pos.x, pos.z);
    player.isBoat = gh < 0.1;
    pos.y += ((player.isBoat ? 0.15 + Math.sin(t * 2) * 0.08 : gh) - pos.y) * Math.min(1, dt * 12);
    animateAvatar(player, t, dt, moving, player.isBoat);

    for (const o of others.values()) {
      const g = o.target; if (!g) continue;
      const far = Math.hypot(g.x - o.group.position.x, g.z - o.group.position.z);
      o.group.position.lerp(camPos.set(g.x, g.y, g.z), far > 30 ? 1 : Math.min(1, dt * 10));
      o.group.rotation.y = g.ry;
      animateAvatar(o, t, dt, far > 0.2, g.boat);
    }
    for (const o of spawnMeshes.values()) {
      const { s, f, c } = o.userData;
      o.position.set(s.x + Math.cos(t * 0.5) * 3, (f.fly ? 4 : 0.2) + Math.sin(t * 2) * 0.3, s.z + Math.sin(t * 0.5) * 3);
      c.rotation.y = f.spin ? t * 3 : -t * 0.5;
      if (f.sparkle) c.position.y = Math.abs(Math.sin(t * 3)) * 0.5;
    }

    camTarget.set(pos.x, pos.y + 2.2, pos.z);
    camPos.set(camTarget.x + Math.sin(yaw) * Math.cos(pitch) * dist, camTarget.y + Math.sin(pitch) * dist, camTarget.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camPos.y = Math.max(camPos.y, groundHeight(camPos.x, camPos.z) + 0.6, 0.8);
    world.camera.position.lerp(camPos, Math.min(1, dt * 10));
    world.camera.lookAt(camTarget);

    const flash = world.update(dt, t, state.time, pos);
    $('#flash').style.opacity = flash * 0.5;
    mini.update(dt, keys.has('Space'));
    world.renderer.render(world.scene, world.camera);

    if (t > sendAt) {
      sendAt = t + 0.1;
      send({ t: 'move', x: pos.x, y: pos.y, z: pos.z, ry: player.group.rotation.y, boat: player.isBoat });
      const h = Math.floor(state.time * 24);
      $('#timeChip').textContent = `${h >= 6 && h < 19 ? '🌞' : '🌙'} ${String(h).padStart(2, '0')}:00`;
      const near = state.islands.find(i => Math.hypot(pos.x - i.x, pos.z - i.z) < i.r + 45);
      $('#placeChip').textContent = near ? `${near.icon} ${near.name}` : '🌊 Biển khơi';
    }
  });
}
