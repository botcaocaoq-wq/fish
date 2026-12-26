// Giao diện: túi cá, cửa hàng, chỉnh cần, bản đồ, sổ cá, chat
import * as THREE from 'three';
import { state, send, teleport } from './main.js';
import { makeCreature } from './models.js';
import { adminPanel } from './admin.js';
import { openBuilder } from './builder.js';

export const $ = (s) => document.querySelector(s);
/** tạo phần tử: el('div', {class:'x', onclick}, con...) — luôn dùng textContent nên an toàn */
export function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v;
    else n[k] = v;
  }
  n.append(...children.flat().filter(c => c !== null && c !== false && c !== undefined));
  return n;
}
export const btn = (text, onclick, cls = '') => el('button', { onclick, class: cls, type: 'button' }, text);

let toastTimer;
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
export function addChat({ from, text, admin }) {
  const log = $('#log');
  log.append(el('div', {}, el('b', { class: admin ? 'adm' : '' }, (admin ? '👑 ' : '') + from + ': '), text));
  while (log.children.length > 8) log.firstChild.remove();
}

export async function uploadModel(file) {
  const r = await fetch('/api/upload', { method: 'POST', headers: { 'x-upload-key': state.uploadKey, 'content-type': 'application/octet-stream' }, body: file });
  const data = await r.json().catch(() => ({ error: 'Lỗi tải lên' }));
  if (!r.ok) throw new Error(data.error);
  return data.url;
}
export const filePicker = (label, onUrl) => el('label', { class: 'wide' }, label, el('input', {
  type: 'file', accept: '.glb',
  onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { onUrl(await uploadModel(f)); toast('✅ Đã tải model lên'); } catch (err) { toast('⚠️ ' + err.message); }
  },
}));

/* mã chia sẻ: chỉ là dữ liệu JSON, không chạy code */
export const toCode = (prefix, obj) => prefix + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(obj))));
export function fromCode(prefix, code) {
  code = code.trim();
  if (!code.startsWith(prefix)) throw new Error('Mã không đúng loại');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.slice(prefix.length)), c => c.charCodeAt(0))));
}

export function field(label, obj, key, type, opts = {}) {
  let input;
  if (type === 'select') {
    input = el('select', {}, opts.options.map(([v, t]) => el('option', { value: v }, t)));
    input.value = obj[key];
  } else if (type === 'check') {
    input = el('input', { type: 'checkbox', checked: !!obj[key] });
  } else {
    input = el('input', { type, ...opts });
    input.value = obj[key] ?? '';
  }
  input.oninput = () => {
    obj[key] = type === 'check' ? input.checked : ['number', 'range'].includes(type) ? +input.value : input.value;
    opts.after?.();
  };
  return type === 'check' ? el('label', { class: 'check' }, input, label) : el('label', {}, label, input);
}

/* ---------- Ảnh xem trước sinh vật ---------- */
let thumbR;
const thumbs = new Map();
export function thumbnail(f, size = 48) {
  const key = JSON.stringify([f.shape, f.color, f.color2, f.glow, f.blocks, size]);
  if (!thumbs.has(key)) {
    thumbR ||= new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    thumbR.setSize(size * 2, size * 2);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    scene.add(new THREE.HemisphereLight('#fff', '#668', 2.5));
    const c = makeCreature({ ...f, scale: 1, model: null });
    scene.add(c);
    const box = new THREE.Box3().setFromObject(c), ctr = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length();
    cam.position.set(ctr.x + r * 1.15, ctr.y + r * 0.5, ctr.z + r * 0.7); cam.lookAt(ctr);
    thumbR.render(scene, cam);
    thumbs.set(key, thumbR.domElement.toDataURL());
  }
  return el('img', { src: thumbs.get(key), width: size, height: size, alt: '' });
}

export function showCatch(item, fish, first) {
  const r = state.rarities[item.rarity], box = $('#catch');
  box.style.setProperty('--c', r.color);
  box.replaceChildren(
    thumbnail(fish, 110),
    el('h2', { style: `color:${r.color}` }, item.name),
    el('div', {}, `${r.name} · ${item.kg} kg · 💰 ${item.price}`),
    first ? el('div', {}, '🆕 Lần đầu bắt được!') : null,
  );
  box.hidden = false;
  clearTimeout(box.t); box.t = setTimeout(() => (box.hidden = true), 4500);
}

/* ---------- Bảng bên phải ---------- */
let current = null;
export function openPanel(name) {
  current = name;
  $('#panel').hidden = !name;
  if (!name) return;
  const [title, render] = PANELS[name];
  $('#panelTitle').textContent = title;
  const body = $('#panelBody'), scroll = body.scrollTop;
  body.replaceChildren(...render().flat().filter(Boolean));
  body.scrollTop = scroll;
}
/** vẽ lại khi dữ liệu đổi (không phá form đang nhập) */
export function refreshPanel(what) {
  if (!current) return;
  const needs = { bag: ['me'], shop: ['me'], dex: ['me', 'fish'], admin: ['fish', 'weathers'] }[current];
  if (needs?.includes(what)) openPanel(current);
}

const rarityCard = (rarity, ...kids) => el('div', { class: 'card', style: `--c:${state.rarities[rarity].color}` }, ...kids);
const info = (title, sub) => el('div', { class: 'grow' }, el('b', {}, title), el('small', {}, sub));

let design; // bản nháp đang chỉnh
const PANELS = {
  bag: ['🎒 Túi cá', () => {
    const inv = state.me.inv, total = inv.reduce((a, i) => a + i.price, 0);
    if (!inv.length) return [el('p', {}, 'Chưa có con cá nào. Ra biển quăng cần thôi!')];
    return [
      btn(`💰 Bán tất cả (${total})`, () => send({ t: 'sell', uid: 'all' }), 'primary'),
      ...[...inv].reverse().map(i => rarityCard(i.rarity, info(i.name, `${state.rarities[i.rarity].name} · ${i.kg} kg`), btn(`Bán ${i.price}`, () => send({ t: 'sell', uid: i.uid })))),
    ];
  }],
  shop: ['🛒 Cửa hàng cần', () => state.shop.map(r => {
    const owned = state.me.rods.includes(r.id), on = state.me.rod === r.id;
    return el('div', { class: 'card' }, info(r.name, `May mắn x${r.luck} · Thanh x${r.control} · Tốc độ x${r.speed}`),
      on ? el('b', {}, 'Đang dùng') : btn(owned ? 'Dùng' : `Mua ${r.price}`, () => send({ t: 'rod', id: r.id }), owned ? '' : 'primary'));
  })],
  custom: ['🎨 Chỉnh cần của bạn', () => {
    design ||= structuredClone(state.me.design);
    const apply = () => send({ t: 'design', design });
    let timer;
    const after = () => { clearTimeout(timer); timer = setTimeout(apply, 250); };
    const c = (label, key) => field(label, design, key, 'color', { after });
    const s = (label, key, min, max, step) => field(label, design, key, 'range', { min, max, step, after });
    const code = el('textarea', { rows: 3, placeholder: 'Dán mã ROD: vào đây rồi bấm Nhập' });
    return [
      el('p', {}, 'Phần này chỉ đổi ngoại hình. Chỉ số câu lấy theo cần trong cửa hàng.'),
      el('div', { class: 'grid' },
        field('Kiểu thân cần', design, 'type', 'select', { options: [['classic', 'Cổ điển'], ['model', 'Model .glb của tôi'], ['blocks', 'Tự ráp khối']], after }),
        field('Hiệu ứng', design, 'aura', 'select', { options: [['none', 'Không'], ['sparkle', 'Lấp lánh'], ['fire', 'Lửa'], ['bubble', 'Bong bóng'], ['heart', 'Hồng'], ['rainbow', 'Cầu vồng']], after }),
        field('Phao', design, 'bobberShape', 'select', { options: [['ball', 'Tròn'], ['star', 'Sao'], ['cube', 'Vuông'], ['duck', 'Vịt'], ['heart', 'Tim']], after }),
        c('Màu phao', 'bobber'), c('Tay cầm', 'handle'), c('Thân', 'shaft'), c('Khoen', 'accent'), c('Máy câu', 'reel'), c('Dây câu', 'line'), c('Thanh minigame', 'bar'),
        s('Độ dài', 'length', 1.8, 5, 0.1), s('Độ dày', 'thick', 0.5, 2.5, 0.1),
      ),
      el('h3', {}, 'Cần từ model 3D'),
      el('a', { href: '/models/rod.glb', download: 'rod.glb', style: 'color:#8fe9db' }, '⬇ Tải model mẫu rod.glb'),
      filePicker('Chọn file .glb (tối đa 6MB)', (url) => { design.model = url; design.type = 'model'; apply(); openPanel('custom'); }),
      el('div', { class: 'grid' }, s('Cỡ model', 'mscale', 0.2, 3, 0.05), s('Xoay X', 'rx', -180, 180, 15), s('Xoay Y', 'ry', -180, 180, 15), s('Xoay Z', 'rz', -180, 180, 15)),
      el('h3', {}, 'Chia sẻ cần'),
      code,
      el('div', { class: 'row' },
        btn('Xuất mã', () => { code.value = toCode('ROD:', design); code.select(); }),
        btn('Nhập mã', () => { try { design = { ...design, ...fromCode('ROD:', code.value) }; apply(); openPanel('custom'); } catch { toast('Mã không hợp lệ'); } }),
      ),
    ];
  }],
  map: ['🗺️ Dịch chuyển', () => state.islands.map(i => el('div', { class: 'card' },
    info(`${i.icon} ${i.name}`, state.fish.filter(f => f.island === i.id).length + ' loài riêng'),
    btn('Đi', () => { teleport(i.x, i.z + i.r * 1.15); openPanel(null); }, 'primary')))],
  dex: ['📖 Sổ cá', () => {
    const got = new Set(state.me.dex);
    return [el('p', {}, `Đã bắt ${state.fish.filter(f => got.has(f.id)).length}/${state.fish.length} loài`),
      ...state.fish.map(f => {
        const where = state.islands.find(i => i.id === f.island)?.name || 'Mọi vùng biển';
        const when = [f.spot ? 'điểm bí mật' : where, f.weather !== 'any' ? state.weathers.find(w => w.id === f.weather)?.name : null, f.time === 'night' ? 'ban đêm' : f.time === 'day' ? 'ban ngày' : null].filter(Boolean).join(' · ');
        return rarityCard(f.rarity, got.has(f.id) ? thumbnail(f) : el('div', { style: 'width:48px;text-align:center;font-size:24px' }, '❓'), info(got.has(f.id) ? f.name : '???', `${state.rarities[f.rarity].name} · ${when}`));
      })];
  }],
  admin: ['👑 Quản trị viên', () => adminPanel()],
};

export function initUI() {
  for (const b of document.querySelectorAll('#menu button[data-panel]'))
    b.onclick = () => { b.blur(); design = null; openPanel(current === b.dataset.panel ? null : b.dataset.panel); };
  $('#panelClose').onclick = () => openPanel(null);
  $('#openBuilder').onclick = () => {
    openPanel(null);
    openBuilder(state.me.design.blocks, 'Dùng làm cần câu', (blocks) => {
      send({ t: 'design', design: { ...state.me.design, type: 'blocks', blocks } });
      toast('Đã đổi sang cần tự ráp');
    });
  };
  $('#chatForm').onsubmit = (e) => {
    e.preventDefault();
    const i = $('#chatInput');
    if (i.value.trim()) send({ t: 'chat', text: i.value });
    i.value = ''; i.blur();
  };
}
