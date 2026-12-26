// Xưởng khối: tự ráp cần câu hoặc sinh vật
import * as THREE from 'three';
import { blockMesh } from './models.js';
import { el, btn, toast } from './ui.js';

export function openBuilder(initial, saveLabel, onSave) {
  const root = document.querySelector('#builder');
  root.hidden = false;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#14233a');
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  scene.add(new THREE.HemisphereLight('#fff', '#556', 2));
  const sun = new THREE.DirectionalLight('#fff', 1.2); sun.position.set(5, 10, 7); scene.add(sun);
  const grid = new THREE.GridHelper(24, 24, '#5a86b5', '#2c4668'); grid.position.set(0, -0.5, 0); scene.add(grid);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }));
  floor.position.y = -0.5; scene.add(floor);
  const group = new THREE.Group(); scene.add(group);

  let shape = 'cube', color = '#e0b04a', erase = false, mirror = false;
  const history = [];
  let blocks = structuredClone(initial || []);
  const count = el('div');
  const render = () => {
    group.clear();
    for (const b of blocks) { const m = blockMesh(b); m.userData.b = b; group.add(m); }
    count.textContent = `${blocks.length}/250 khối`;
  };
  const commit = (next) => { history.push(blocks); blocks = next; render(); };
  const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  const put = (x, y, z) => {
    if (Math.abs(x) > 12 || Math.abs(z) > 12 || y < 0 || y > 40) return;
    const add = [[x, y, z, shape, color]];
    if (mirror && x !== 0) add.push([-x, y, z, shape, color]);
    const next = [...blocks.filter(b => !add.some(a => same(a, b))), ...add];
    if (next.length > 250) return toast('Tối đa 250 khối');
    commit(next);
  };

  const template = (list) => () => commit(list);
  const rodTemplate = Array.from({ length: 18 }, (_, y) => [0, y, 0, 'cylinder', y < 4 ? '#8a5a32' : y % 4 ? '#f4efe6' : '#e0b04a']).concat([[1, 4, 0, 'sphere', '#888888']]);

  const seg = (items, get, set) => {
    const row = el('div', { class: 'row tabs' });
    const draw = () => row.replaceChildren(...items.map(([v, t]) => btn(t, () => { set(v); draw(); }, get() === v ? 'on' : '')));
    draw(); return row;
  };
  const close = () => {
    renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss();
    removeEventListener('resize', resize);
    root.hidden = true; root.replaceChildren();
  };
  const tools = el('div', { class: 'tools' },
    el('b', {}, '🧱 Xưởng khối'),
    el('small', {}, 'Click để đặt, kéo để xoay, lăn chuột để zoom. Chuột phải để xoá.'),
    seg([['cube', '⬛'], ['sphere', '⚪'], ['cylinder', '🛢'], ['cone', '🔺']], () => shape, v => { shape = v; }),
    el('input', { type: 'color', value: color, oninput: (e) => { color = e.target.value; } }),
    seg([[false, 'Đặt'], [true, 'Xoá']], () => erase, v => { erase = v; }),
    el('label', { class: 'check wide' }, el('input', { type: 'checkbox', onchange: (e) => { mirror = e.target.checked; } }), 'Đối xứng trái/phải'),
    el('div', { class: 'row' }, btn('↩ Hoàn tác', () => { if (history.length) { blocks = history.pop(); render(); } }), btn('Xoá hết', () => commit([]), 'danger')),
    btn('Mẫu cần câu', template(rodTemplate)),
    count,
    btn('✔ ' + saveLabel, () => { if (!blocks.length) return toast('Chưa có khối nào'); onSave(blocks); close(); }, 'primary'),
    btn('Đóng', close),
  );
  root.replaceChildren(renderer.domElement, tools);

  let yaw = 0.6, pitch = 0.35, dist = 24, drag = null;
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const c = renderer.domElement, ray = new THREE.Raycaster();
  c.oncontextmenu = (e) => e.preventDefault();
  c.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => {
    if (!drag) return;
    drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    yaw -= (e.clientX - drag.x) * 0.008; pitch = Math.min(1.45, Math.max(-0.1, pitch + (e.clientY - drag.y) * 0.006));
    drag.x = e.clientX; drag.y = e.clientY;
  };
  c.onpointerup = (e) => {
    const click = drag && drag.moved < 8; drag = null;
    if (!click) return;
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: -e.clientY / innerHeight * 2 + 1 }, camera);
    const hit = ray.intersectObjects([...group.children, floor])[0];
    if (!hit) return;
    const b = hit.object.userData.b;
    if (erase || e.button === 2) { if (b) commit(blocks.filter(x => x !== b)); return; }
    if (!b) return put(Math.round(hit.point.x), 0, Math.round(hit.point.z));
    // đặt khối mới sát mặt vừa click
    const d = hit.point.clone().sub(hit.object.position);
    const ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z);
    const step = ax > ay && ax > az ? [Math.sign(d.x), 0, 0] : ay > az ? [0, Math.sign(d.y), 0] : [0, 0, Math.sign(d.z)];
    put(b[0] + step[0], b[1] + step[1], b[2] + step[2]);
  };
  c.onwheel = (e) => { dist = Math.min(60, Math.max(8, dist + e.deltaY * 0.02)); };

  render();
  renderer.setAnimationLoop(() => {
    const top = Math.max(6, ...blocks.map(b => b[1])) / 2;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, top + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(0, top, 0);
    renderer.render(scene, camera);
  });
}
