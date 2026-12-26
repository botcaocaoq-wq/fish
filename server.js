import express from 'express';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ISLANDS, RARITIES, SHAPES, BASE_FISH, SHOP_RODS, BASE_WEATHER } from './gamedata.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const UPLOADS = path.join(DATA, 'uploads');
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ''; // để trống = chỉ cần tên đúng
fs.mkdirSync(UPLOADS, { recursive: true });

/* ---------- Quyền admin: đổi ở đây ---------- */
const isAdminName = (name) => {
  const n = name.toLowerCase();
  return n === 'botcaocao7' || n.includes('ti');
};

/* ---------- Lưu dữ liệu ---------- */
const DB_FILE = path.join(DATA, 'db.json');
let db = { players: {}, fish: [], weathers: [] };
if (fs.existsSync(DB_FILE)) db = { ...db, ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) };
let saveTimer = null;
const writeDb = () => {
  clearTimeout(saveTimer); saveTimer = null;
  fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db));
  fs.renameSync(DB_FILE + '.tmp', DB_FILE);
};
const save = () => { saveTimer ||= setTimeout(writeDb, 1000); };
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { writeDb(); process.exit(0); });

/* ---------- Làm sạch dữ liệu người chơi gửi lên ---------- */
const str = (v, max = 40) => String(v ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max);
const num = (v, min, max, def) => Number.isFinite(+v) ? Math.min(max, Math.max(min, +v)) : def;
const color = (v, def) => /^#[0-9a-f]{6}$/i.test(v) ? v : def;
const pick = (v, list, def) => list.includes(v) ? v : def;
const modelUrl = (v) => /^\/uploads\/[a-f0-9]{16}\.glb$/.test(v) ? v : null;
const blocks = (v) => Array.isArray(v) ? v.slice(0, 250).map(b => [
  num(b?.[0], -12, 12, 0), num(b?.[1], 0, 40, 0), num(b?.[2], -12, 12, 0),
  pick(b?.[3], ['cube', 'sphere', 'cylinder', 'cone'], 'cube'), color(b?.[4], '#ffffff'),
]) : [];

function cleanDesign(d = {}) {
  return {
    type: pick(d.type, ['classic', 'model', 'blocks'], 'classic'),
    handle: color(d.handle, '#8a5a32'), shaft: color(d.shaft, '#f4efe6'), accent: color(d.accent, '#e0b04a'),
    reel: color(d.reel, '#d8d8e0'), line: color(d.line, '#ffffff'), bobber: color(d.bobber, '#ff4444'), bar: color(d.bar, '#53e6d4'),
    length: num(d.length, 1.8, 5, 3), thick: num(d.thick, 0.5, 2.5, 1),
    bobberShape: pick(d.bobberShape, ['ball', 'star', 'cube', 'duck', 'heart'], 'ball'),
    aura: pick(d.aura, ['none', 'sparkle', 'fire', 'bubble', 'heart', 'rainbow'], 'none'),
    model: modelUrl(d.model), mscale: num(d.mscale, 0.2, 3, 1),
    rx: num(d.rx, -180, 180, 0), ry: num(d.ry, -180, 180, 0), rz: num(d.rz, -180, 180, 0),
    blocks: blocks(d.blocks),
  };
}

function cleanFish(f = {}, id) {
  const min = num(f.min, 0.01, 99999, 1);
  return {
    id, custom: true,
    name: str(f.name, 30) || 'Sinh vật lạ',
    rarity: pick(f.rarity, Object.keys(RARITIES), 'rare'),
    price: Math.round(num(f.price, 1, 1e7, 100)),
    min, max: Math.max(min, num(f.max, 0.01, 99999, 5)),
    island: pick(f.island, ['any', ...ISLANDS.map(i => i.id)], 'any'),
    weather: str(f.weather, 20) || 'any',
    time: pick(f.time, ['any', 'day', 'night'], 'any'),
    difficulty: num(f.difficulty, 1, 10, 4),
    chance: num(f.chance, 0.01, 1000, 1),
    shape: pick(f.shape, SHAPES, 'fish'),
    color: color(f.color, '#44aaff'), color2: color(f.color2, '#ffffff'),
    scale: num(f.scale, 0.2, 6, 1),
    glow: !!f.glow, sparkle: !!f.sparkle, spin: !!f.spin, fly: !!f.fly,
    model: modelUrl(f.model), blocks: blocks(f.blocks),
    spot: f.spot ? { x: num(f.spot.x, -400, 400, 0), z: num(f.spot.z, -400, 400, 0), r: num(f.spot.r, 3, 100, 15) } : null,
    desc: str(f.desc, 120),
  };
}

function cleanWeather(w = {}, id) {
  return {
    id, custom: true, name: str(w.name, 24) || 'Thời tiết mới', icon: str(w.icon, 4) || '✨',
    sun: num(w.sun, 0.1, 2, 1), clouds: num(w.clouds, 0, 1, 0.4), rain: num(w.rain, 0, 1, 0), snow: num(w.snow, 0, 1, 0),
    fog: num(w.fog, 0, 0.03, 0.002), waves: num(w.waves, 0, 4, 1), luck: num(w.luck, 0.1, 20, 1),
    lightning: !!w.lightning, aurora: !!w.aurora, tint: color(w.tint, '#ffffff'),
  };
}

/* ---------- Trạng thái thế giới ---------- */
const allFish = () => [...BASE_FISH, ...db.fish];
const allWeather = () => [...BASE_WEATHER, ...db.weathers];
let weather = BASE_WEATHER[0];
let weatherAuto = true;
let nextWeatherAt = Date.now() + 180_000;
const DAY_MS = 600_000; // 1 ngày trong game = 10 phút
let timeOffset = DAY_MS * 0.35;
const gameTime = () => ((Date.now() + timeOffset) % DAY_MS) / DAY_MS; // 0..1
const isNight = () => gameTime() < 0.22 || gameTime() > 0.8;
const clients = new Map(); // ws -> player
let spawns = [];

const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
const broadcast = (msg, except) => { for (const ws of clients.keys()) if (ws !== except) send(ws, msg); };
const notice = (text) => broadcast({ t: 'chat', from: '📢', text });
const worldState = () => ({ t: 'weather', weather, auto: weatherAuto, time: gameTime() });
const meState = (p) => ({ t: 'me', ...db.players[p.key], token: undefined });
const publicPlayer = (p) => ({ id: p.id, name: p.name, admin: p.admin, x: p.x, y: p.y, z: p.z, ry: p.ry, boat: p.boat, design: db.players[p.key].design });

setInterval(() => {
  if (weatherAuto && Date.now() > nextWeatherAt) {
    const pool = ['clear', 'clear', 'clear', 'rain', 'rain', 'storm', 'fog', 'snow', 'aurora', 'blood'];
    const id = pool[crypto.randomInt(pool.length)];
    weather = allWeather().find(w => w.id === id);
    nextWeatherAt = Date.now() + 180_000;
    notice(`Thời tiết đổi: ${weather.icon} ${weather.name}`);
  }
  const before = spawns.length;
  spawns = spawns.filter(s => s.expires > Date.now());
  if (spawns.length !== before) broadcast({ t: 'spawns', spawns });
  broadcast(worldState());
}, 5000);

setInterval(() => {
  if (clients.size > 1) broadcast({ t: 'pos', list: [...clients.values()].map(p => [p.id, p.x, p.y, p.z, p.ry, p.boat, p.casting]) });
}, 100);

/* ---------- Câu cá ---------- */
function rollFish(x, z, luck) {
  const near = ISLANDS.map(i => [i, Math.hypot(x - i.x, z - i.z) - i.r]).sort((a, b) => a[1] - b[1])[0];
  const island = near[1] < 45 ? near[0].id : 'sea';
  const night = isNight();
  const pool = allFish().filter(f =>
    (f.spot ? Math.hypot(x - f.spot.x, z - f.spot.z) <= f.spot.r : f.island === 'any' || f.island === island) &&
    (f.weather === 'any' || f.weather === weather.id) &&
    (f.time === 'any' || (f.time === 'night') === night));
  const weights = pool.map(f => {
    const base = RARITIES[f.rarity].weight;
    return base * f.chance * (base < 40 ? luck : 1);
  });
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= weights[i]) <= 0) return pool[i];
  return pool.at(-1) || BASE_FISH[0];
}

const handlers = {
  move(p, m) {
    p.x = num(m.x, -400, 400, p.x); p.y = num(m.y, -5, 60, p.y); p.z = num(m.z, -400, 400, p.z);
    p.ry = num(m.ry, -10, 10, 0); p.boat = !!m.boat;
  },
  cast(p, m, ws) {
    if (p.fishing) return;
    const x = num(m.x, -420, 420, p.x), z = num(m.z, -420, 420, p.z);
    if (Math.hypot(x - p.x, z - p.z) > 40) return send(ws, { t: 'err', msg: 'Quăng xa quá!' });
    const me = db.players[p.key];
    const rod = SHOP_RODS.find(r => r.id === me.rod) || SHOP_RODS[0];
    const spawn = spawns.find(s => Math.hypot(x - s.x, z - s.z) < 9);
    const fish = (spawn && allFish().find(f => f.id === spawn.fishId)) || rollFish(x, z, rod.luck * weather.luck);
    const delay = spawn ? 800 : 1500 + Math.random() * 3500;
    const session = p.fishing = { fish, spawn: spawn?.sid, biteAt: Date.now() + delay };
    p.casting = [x, z];
    broadcast({ t: 'cast', id: p.id, x, z }, ws);
    setTimeout(() => {
      if (p.fishing !== session) return;
      send(ws, { t: 'bite', difficulty: fish.difficulty, rarity: fish.rarity, control: rod.control, speed: rod.speed });
    }, delay);
  },
  reel(p, m, ws) {
    const s = p.fishing;
    if (!s) return;
    p.fishing = null; p.casting = null;
    broadcast({ t: 'uncast', id: p.id });
    // cần ít nhất 2 giây kéo thì mới tính là câu được
    if (!m.ok || Date.now() < s.biteAt + 2000) return send(ws, { t: 'result', ok: false });
    if (s.spawn) {
      if (!spawns.some(x => x.sid === s.spawn)) return send(ws, { t: 'result', ok: false, msg: 'Người khác câu mất rồi!' });
      spawns = spawns.filter(x => x.sid !== s.spawn);
      broadcast({ t: 'spawns', spawns });
    }
    const f = s.fish, me = db.players[p.key];
    const kg = +(f.min + Math.random() ** 1.6 * (f.max - f.min)).toFixed(2);
    const price = Math.round(f.price * (0.7 + 0.6 * (kg - f.min) / (f.max - f.min || 1)));
    const item = { uid: crypto.randomUUID(), fishId: f.id, name: f.name, rarity: f.rarity, kg, price };
    me.inv.push(item);
    if (me.inv.length > 300) me.inv.shift();
    const first = !me.dex.includes(f.id);
    if (first) me.dex.push(f.id);
    save();
    send(ws, { t: 'result', ok: true, item, fish: f, first });
    send(ws, meState(p));
    if (['legendary', 'mythic', 'secret'].includes(f.rarity)) notice(`🎉 ${p.name} câu được ${f.name} (${kg} kg)!`);
  },
  cancel(p) {
    p.fishing = null; p.casting = null;
    broadcast({ t: 'uncast', id: p.id });
  },
  sell(p, m, ws) {
    const me = db.players[p.key];
    const sold = me.inv.filter(i => m.uid === 'all' || i.uid === m.uid);
    me.money += sold.reduce((a, i) => a + i.price, 0);
    me.inv = me.inv.filter(i => !sold.includes(i));
    save(); send(ws, meState(p));
  },
  rod(p, m, ws) {
    const me = db.players[p.key];
    const rod = SHOP_RODS.find(r => r.id === m.id);
    if (!rod) return;
    if (!me.rods.includes(rod.id)) {
      if (me.money < rod.price) return send(ws, { t: 'err', msg: 'Không đủ tiền!' });
      me.money -= rod.price; me.rods.push(rod.id);
    }
    me.rod = rod.id; save(); send(ws, meState(p));
  },
  design(p, m, ws) {
    db.players[p.key].design = cleanDesign(m.design);
    save(); send(ws, meState(p));
    broadcast({ t: 'design', id: p.id, design: db.players[p.key].design }, ws);
  },
  chat(p, m) {
    const text = str(m.text, 160);
    if (text) broadcast({ t: 'chat', from: p.name, admin: p.admin, text });
  },
  admin(p, m, ws) {
    if (!p.admin) return send(ws, { t: 'err', msg: 'Bạn không phải admin' });
    adminCommands[m.cmd]?.(p, m, ws);
  },
};

const fishChanged = () => { save(); broadcast({ t: 'fish', fish: allFish() }); };
const weathersChanged = () => { save(); broadcast({ t: 'weathers', weathers: allWeather() }); };

const adminCommands = {
  saveFish(p, m, ws) {
    const old = db.fish.findIndex(f => f.id === m.fish?.id);
    if (old < 0 && db.fish.length >= 300) return send(ws, { t: 'err', msg: 'Tối đa 300 sinh vật' });
    const fish = cleanFish(m.fish, old >= 0 ? db.fish[old].id : 'c_' + crypto.randomBytes(5).toString('hex'));
    if (old >= 0) db.fish[old] = fish; else db.fish.push(fish);
    fishChanged();
    send(ws, { t: 'info', msg: `Đã lưu ${fish.name}` });
  },
  deleteFish(p, m) {
    db.fish = db.fish.filter(f => f.id !== m.id);
    spawns = spawns.filter(s => s.fishId !== m.id);
    fishChanged(); broadcast({ t: 'spawns', spawns });
  },
  summon(p, m, ws) {
    const fish = allFish().find(f => f.id === m.id);
    if (!fish) return;
    if (spawns.length >= 30) return send(ws, { t: 'err', msg: 'Đang có quá nhiều sinh vật' });
    const x = num(m.x, -420, 420, p.x), z = num(m.z, -420, 420, p.z);
    spawns.push({ sid: crypto.randomUUID(), fishId: fish.id, x, z, expires: Date.now() + 300_000 });
    broadcast({ t: 'spawns', spawns });
    notice(`✨ ${p.name} đã triệu hồi ${fish.name}! Quăng cần gần nó để bắt.`);
  },
  clearSpawns() { spawns = []; broadcast({ t: 'spawns', spawns }); },
  weather(p, m) {
    if (m.id === 'auto') { weatherAuto = true; nextWeatherAt = Date.now() + 180_000; }
    else {
      const w = allWeather().find(x => x.id === m.id);
      if (!w) return;
      weather = w; weatherAuto = false;
      notice(`${p.name} đổi thời tiết: ${w.icon} ${w.name}`);
    }
    broadcast(worldState());
  },
  saveWeather(p, m, ws) {
    if (db.weathers.length >= 50) return send(ws, { t: 'err', msg: 'Tối đa 50 thời tiết' });
    const w = cleanWeather(m.weather, 'w_' + crypto.randomBytes(4).toString('hex'));
    db.weathers.push(w); weathersChanged();
    weather = w; weatherAuto = false; broadcast(worldState());
  },
  deleteWeather(p, m) {
    db.weathers = db.weathers.filter(w => w.id !== m.id);
    if (weather.id === m.id) { weather = BASE_WEATHER[0]; broadcast(worldState()); }
    weathersChanged();
  },
  time(p, m) {
    timeOffset = (num(m.value, 0, 1, 0.5) * DAY_MS - (Date.now() % DAY_MS) + DAY_MS) % DAY_MS;
    broadcast(worldState());
  },
  money(p, m, ws) {
    const target = [...clients].find(([, q]) => q.name.toLowerCase() === str(m.name, 16).toLowerCase());
    if (!target) return send(ws, { t: 'err', msg: 'Người đó không online' });
    db.players[target[1].key].money = Math.max(0, db.players[target[1].key].money + num(m.amount, -1e9, 1e9, 0));
    save(); send(target[0], meState(target[1]));
    send(ws, { t: 'info', msg: 'Đã cộng tiền' });
  },
  announce(p, m) { const text = str(m.text, 160); if (text) notice(text); },
  kick(p, m) {
    for (const [ws, q] of clients) if (q.name.toLowerCase() === str(m.name, 16).toLowerCase() && !q.admin) ws.close(4000, 'kick');
  },
};

/* ---------- HTTP ---------- */
const app = express();
app.use(express.static(path.join(ROOT, 'public')));
app.use('/vendor/three', express.static(path.join(ROOT, 'node_modules/three')));
app.use('/uploads', express.static(UPLOADS, { setHeaders: r => r.setHeader('X-Content-Type-Options', 'nosniff') }));

// Nhận model .glb (tối đa 6MB). Chỉ người đang online mới tải lên được.
app.post('/api/upload', express.raw({ type: '*/*', limit: '6mb' }), (req, res) => {
  const online = [...clients.values()].some(p => p.upload === req.get('x-upload-key'));
  if (!online) return res.status(403).json({ error: 'Chưa đăng nhập' });
  const b = req.body;
  try {
    if (b.toString('ascii', 0, 4) !== 'glTF') throw 0;
    const json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
    // không cho model trỏ tới đường link bên ngoài
    if ([...(json.buffers || []), ...(json.images || [])].some(x => x.uri && !x.uri.startsWith('data:'))) throw 0;
  } catch { return res.status(400).json({ error: 'Chỉ nhận file .glb hợp lệ (ảnh nhúng sẵn bên trong)' }); }
  const name = crypto.createHash('sha1').update(b).digest('hex').slice(0, 16) + '.glb';
  const used = fs.readdirSync(UPLOADS).reduce((a, f) => a + fs.statSync(path.join(UPLOADS, f)).size, 0);
  if (used + b.length > 300 * 1024 * 1024) return res.status(507).json({ error: 'Server hết chỗ chứa model' });
  fs.writeFileSync(path.join(UPLOADS, name), b);
  res.json({ url: '/uploads/' + name });
});
app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.status === 413 ? 'File quá 6MB' : 'Lỗi server' }));

/* ---------- WebSocket ---------- */
const server = createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 128 * 1024 });
let nextId = 1;

wss.on('connection', (ws) => {
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const p = clients.get(ws);
    if (!p) return m.t === 'join' && join(ws, m);
    if (Object.hasOwn(handlers, m.t)) {
      try { handlers[m.t](p, m, ws); } catch (e) { console.error(e); }
    }
  });
  ws.on('close', () => {
    const p = clients.get(ws);
    if (!p) return;
    p.fishing = null;
    clients.delete(ws);
    broadcast({ t: 'leave', id: p.id });
    notice(`${p.name} đã rời game`);
  });
});

function join(ws, m) {
  const fail = (msg) => send(ws, { t: 'joinError', msg });
  const name = str(m.name, 16);
  if (!/^[\p{L}\p{N}_ ]{2,16}$/u.test(name)) return fail('Tên 2-16 ký tự, chỉ chữ, số, _');
  const key = 'u:' + name.toLowerCase();
  const token = str(m.token, 64);
  if (token.length < 16) return fail('Lỗi đăng nhập, tải lại trang');
  const admin = isAdminName(name);
  if (admin && ADMIN_PASSWORD && m.password !== ADMIN_PASSWORD) return fail('Tên này là admin, cần đúng mật khẩu admin');
  const existing = db.players[key];
  // tên đã có chủ thì chỉ đúng trình duyệt đó (hoặc admin biết mật khẩu) mới vào được
  if (existing && existing.token !== token && !(admin && ADMIN_PASSWORD)) return fail('Tên này đã có người dùng, chọn tên khác');
  if ([...clients.values()].some(p => p.key === key)) return fail('Tên này đang online');
  db.players[key] ||= { token, money: 100, inv: [], dex: [], rods: ['tre'], rod: 'tre', design: cleanDesign() };
  db.players[key].token = token;
  save();
  const p = { id: nextId++, key, name, admin, x: 0, y: 2, z: 10, ry: 0, boat: false, casting: null, upload: crypto.randomUUID() };
  clients.set(ws, p);
  send(ws, {
    t: 'welcome', id: p.id, name, admin, uploadKey: p.upload,
    islands: ISLANDS, rarities: RARITIES, shapes: SHAPES, shop: SHOP_RODS,
    fish: allFish(), weathers: allWeather(), spawns,
    players: [...clients.values()].filter(q => q !== p).map(publicPlayer),
  });
  send(ws, meState(p));
  send(ws, worldState());
  broadcast({ t: 'join', player: publicPlayer(p) }, ws);
  notice(`${admin ? '👑 ' : ''}${name} đã vào game`);
}

server.listen(PORT, () => console.log(`Game chạy tại http://localhost:${PORT}`));
