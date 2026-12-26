// Bảng quản trị: sinh vật, thời tiết, người chơi. Server kiểm tra quyền lại lần nữa.
import { state, send, summonSpot, myPos } from './main.js';
import { el, btn, field, filePicker, thumbnail, toast, toCode, fromCode, openPanel } from './ui.js';
import { openBuilder } from './builder.js';

let tab = 'list', draft = null, wdraft = null;
const cmd = (name, extra = {}) => send({ t: 'admin', cmd: name, ...extra });
const newFish = () => ({ name: '', rarity: 'rare', price: 500, min: 1, max: 10, island: 'any', weather: 'any', time: 'any', difficulty: 4, chance: 1, shape: 'fish', color: '#44aaff', color2: '#ffffff', scale: 1, glow: false, sparkle: false, spin: false, fly: false, model: null, blocks: [], spot: null, desc: '' });
const redraw = () => openPanel('admin');
const go = (t) => { tab = t; redraw(); };

export function adminPanel() {
  if (!state.admin) return [];
  const tabs = el('div', { class: 'row tabs' }, [['list', '🐠 Danh sách'], ['edit', '➕ Tạo / sửa'], ['weather', '⛈️ Thời tiết'], ['server', '⚙️ Server']].map(([k, t]) => btn(t, () => go(k), tab === k ? 'on' : '')));
  return [tabs, ...{ list, edit, weather, server }[tab]()];
}

function list() {
  const custom = state.fish.filter(f => f.custom), base = state.fish.filter(f => !f.custom);
  const card = (f) => el('div', { class: 'card', style: `--c:${state.rarities[f.rarity].color}` },
    thumbnail(f),
    el('div', { class: 'grow' }, el('b', {}, f.name), el('small', {}, `${state.rarities[f.rarity].name} · 💰${f.price}`)),
    el('div', { class: 'row' },
      btn('✨ Gọi', () => cmd('summon', { id: f.id, ...summonSpot() }), 'primary'),
      btn('✏️', () => { draft = structuredClone(f); go('edit'); }),
      btn('📋', () => { draft = structuredClone(f); delete draft.id; go('edit'); toast('Đã chép, đổi tên rồi lưu'); }),
      f.custom ? btn('🗑', () => confirm(`Xoá ${f.name}?`) && cmd('deleteFish', { id: f.id }), 'danger') : null));
  return [
    el('p', {}, '"Gọi" thả con vật xuống nước gần bạn trong 5 phút. Ai quăng cần gần nó sẽ dính nó.'),
    btn('Dọn hết sinh vật đang gọi', () => cmd('clearSpawns')),
    el('h3', {}, `Cá tự tạo (${custom.length})`), ...custom.map(card),
    el('h3', {}, `Cá có sẵn (${base.length})`), ...base.map(card),
  ];
}

function edit() {
  draft ||= newFish();
  const d = draft;
  const f = (label, key, type, opts) => field(label, d, key, type, opts);
  const preview = el('div', { style: 'text-align:center' });
  const drawPreview = () => preview.replaceChildren(thumbnail(d, 110));
  drawPreview();
  const code = el('textarea', { rows: 3, placeholder: 'Dán mã EVO: vào đây' });
  const spot = d.spot || { r: 15 };
  return [
    preview,
    d.id && !state.fish.find(x => x.id === d.id)?.custom ? el('p', {}, 'Cá có sẵn: khi lưu sẽ tạo thành một bản riêng.') : null,
    el('div', { class: 'grid' },
      f('Tên', 'name', 'text', { maxLength: 30 }),
      f('Độ hiếm', 'rarity', 'select', { options: Object.entries(state.rarities).map(([k, r]) => [k, r.name]) }),
      f('Giá bán', 'price', 'number'), f('Tỉ lệ ra (1 = thường)', 'chance', 'number', { step: 0.1 }),
      f('Kg nhỏ nhất', 'min', 'number', { step: 0.1 }), f('Kg lớn nhất', 'max', 'number', { step: 0.1 }),
      f('Độ khó (1-10)', 'difficulty', 'number', { min: 1, max: 10 }), f('Kích thước', 'scale', 'number', { min: 0.2, max: 6, step: 0.1 }),
    ),
    el('h3', {}, 'Đặt ở đâu'),
    el('div', { class: 'grid' },
      f('Đảo', 'island', 'select', { options: [['any', 'Mọi nơi'], ...state.islands.map(i => [i.id, i.name])] }),
      f('Thời tiết', 'weather', 'select', { options: [['any', 'Bất kỳ'], ...state.weathers.map(w => [w.id, w.name])] }),
      f('Giờ', 'time', 'select', { options: [['any', 'Bất kỳ'], ['day', 'Ban ngày'], ['night', 'Ban đêm']] }),
      el('label', {}, 'Bán kính điểm riêng', el('input', { type: 'number', value: spot.r, oninput: (e) => { spot.r = +e.target.value; } })),
    ),
    el('div', { class: 'row' },
      btn('📍 Đặt tại chỗ tôi đứng', () => { d.spot = { x: Math.round(myPos().x), z: Math.round(myPos().z), r: spot.r }; redraw(); }),
      d.spot ? btn(`Bỏ điểm (${d.spot.x}, ${d.spot.z})`, () => { d.spot = null; redraw(); }, 'danger') : null),
    el('h3', {}, 'Ngoại hình & đặc tính'),
    el('div', { class: 'grid' },
      f('Dáng', 'shape', 'select', { options: state.shapes.map(s => [s, ({ fish: 'Cá', long: 'Lươn', round: 'Cá nóc', shark: 'Cá mập', ray: 'Cá đuối', jelly: 'Sứa', squid: 'Mực', turtle: 'Rùa', whale: 'Cá voi', dragon: 'Rồng', crab: 'Cua' })[s]]), after: drawPreview }),
      el('span'),
      f('Màu chính', 'color', 'color', { after: drawPreview }), f('Màu phụ', 'color2', 'color', { after: drawPreview }),
      f('Phát sáng', 'glow', 'check', { after: drawPreview }), f('Nhảy tưng tưng', 'sparkle', 'check'),
      f('Xoay tròn', 'spin', 'check'), f('Bay trên mặt nước', 'fly', 'check'),
    ),
    filePicker(d.model ? '✅ Đang dùng model .glb (chọn file khác để đổi)' : 'Model .glb riêng', (url) => { d.model = url; redraw(); }),
    el('div', { class: 'row' },
      btn('🧱 Ráp bằng khối', () => openBuilder(d.blocks, 'Dùng cho sinh vật', (blocks) => { d.blocks = blocks; d.model = null; redraw(); })),
      d.model || d.blocks?.length ? btn('Về dáng có sẵn', () => { d.model = null; d.blocks = []; redraw(); }) : null),
    el('div', { class: 'row' },
      btn('💾 Lưu vào game', () => { if (!d.name.trim()) return toast('Nhập tên đã'); cmd('saveFish', { fish: d }); draft = null; go('list'); }, 'primary'),
      btn('Làm mới', () => { draft = null; redraw(); })),
    el('h3', {}, 'Mã EVO (chia sẻ sinh vật)'),
    code,
    el('div', { class: 'row' },
      btn('Xuất mã con này', () => { const { id, custom, ...rest } = d; code.value = toCode('EVO:', rest); code.select(); }),
      btn('Thêm từ mã', () => {
        try { const data = fromCode('EVO:', code.value); delete data.id; cmd('saveFish', { fish: data }); go('list'); } catch { toast('Mã EVO không hợp lệ'); }
      }, 'primary')),
  ];
}

function weather() {
  wdraft ||= { name: 'Mưa Sao', icon: '🌠', sun: 0.6, clouds: 0.3, rain: 0, snow: 0.3, fog: 0.002, waves: 1, luck: 3, lightning: false, aurora: true, tint: '#c9a0ff' };
  const s = (label, key, min, max, step) => field(label, wdraft, key, 'range', { min, max, step });
  return [
    el('div', { class: 'row' }, btn('🔁 Tự động', () => cmd('weather', { id: 'auto' }), state.auto ? 'primary' : ''),
      state.weathers.map(w => el('span', { class: 'row' }, btn(`${w.icon} ${w.name}`, () => cmd('weather', { id: w.id })), w.custom ? btn('✕', () => cmd('deleteWeather', { id: w.id }), 'danger') : null))),
    el('h3', {}, 'Giờ trong ngày'),
    el('div', { class: 'row' }, [['Sáng', 0.27], ['Trưa', 0.5], ['Chiều', 0.74], ['Đêm', 0.95]].map(([t, v]) => btn(t, () => cmd('time', { value: v })))),
    el('h3', {}, 'Tự tạo thời tiết'),
    el('div', { class: 'grid' },
      field('Tên', wdraft, 'name', 'text'), field('Biểu tượng', wdraft, 'icon', 'text'),
      field('Màu trời', wdraft, 'tint', 'color'), field('Hệ số may mắn', wdraft, 'luck', 'number', { step: 0.1 }),
      s('Nắng', 'sun', 0.1, 2, 0.05), s('Mây', 'clouds', 0, 1, 0.05), s('Mưa', 'rain', 0, 1, 0.05), s('Tuyết', 'snow', 0, 1, 0.05),
      s('Sương', 'fog', 0, 0.03, 0.001), s('Sóng', 'waves', 0, 4, 0.1),
      field('Sấm chớp', wdraft, 'lightning', 'check'), field('Cực quang', wdraft, 'aurora', 'check')),
    btn('💾 Lưu và bật ngay', () => cmd('saveWeather', { weather: wdraft }), 'primary'),
  ];
}

function server() {
  const data = { name: state.name, amount: 10000, text: '' };
  return [
    el('h3', {}, 'Tiền'),
    el('div', { class: 'grid' }, field('Tên người chơi', data, 'name', 'text'), field('Số tiền', data, 'amount', 'number')),
    btn('💰 Cộng tiền', () => cmd('money', { name: data.name, amount: data.amount })),
    el('h3', {}, 'Thông báo toàn server'),
    field('Nội dung', data, 'text', 'text'),
    el('div', { class: 'row' }, btn('📢 Gửi', () => cmd('announce', { text: data.text })), btn('🚪 Mời người ở ô tên ra', () => cmd('kick', { name: data.name }), 'danger')),
  ];
}
