// Dữ liệu gốc của game. Muốn đổi đảo / cá / cần / thời tiết thì sửa ở đây.

export const ISLANDS = [
  { id: 'start',   name: 'Đảo Khởi Đầu',  icon: '🏝️', x: 0,    z: 0,    r: 42, theme: 'tropic' },
  { id: 'sakura',  name: 'Đảo Anh Đào',   icon: '🌸', x: 170,  z: -40,  r: 40, theme: 'sakura' },
  { id: 'snow',    name: 'Đảo Tuyết',     icon: '❄️', x: -60,  z: -185, r: 40, theme: 'snow' },
  { id: 'volcano', name: 'Đảo Núi Lửa',   icon: '🌋', x: -180, z: 30,   r: 44, theme: 'volcano' },
  { id: 'crystal', name: 'Đảo Pha Lê',    icon: '💎', x: 70,   z: 180,  r: 36, theme: 'crystal' },
  { id: 'mush',    name: 'Đảo Nấm Khổng Lồ', icon: '🍄', x: 185, z: 165, r: 38, theme: 'mushroom' },
];

export const RARITIES = {
  common:    { name: 'Thường',      color: '#b8c4ce', weight: 100 },
  uncommon:  { name: 'Không phổ biến', color: '#6fd67a', weight: 45 },
  rare:      { name: 'Hiếm',        color: '#4aa8ff', weight: 18 },
  epic:      { name: 'Sử thi',      color: '#b56bff', weight: 7 },
  legendary: { name: 'Huyền thoại', color: '#ffb32e', weight: 2 },
  mythic:    { name: 'Thần thoại',  color: '#ff4d6d', weight: 0.5 },
  secret:    { name: 'Bí mật',      color: '#2ff5d0', weight: 0.12 },
};

export const SHAPES = ['fish', 'long', 'round', 'shark', 'ray', 'jelly', 'squid', 'turtle', 'whale', 'dragon', 'crab'];

// [id, tên, độ hiếm, giá, kgMin, kgMax, đảo, thời tiết, giờ, độ khó 1-10, hình, màu1, màu2]
const RAW = [
  ['ca_ro', 'Cá Rô', 'common', 12, 0.2, 1, 'any', 'any', 'any', 1, 'fish', '#7a9a5a', '#d8d08a'],
  ['ca_chep', 'Cá Chép', 'common', 15, 0.5, 4, 'any', 'any', 'any', 1, 'fish', '#d98b3a', '#f5d58a'],
  ['ca_tre', 'Cá Trê', 'uncommon', 30, 0.5, 6, 'any', 'rain', 'any', 2, 'long', '#4b4a44', '#9a927a'],
  ['ca_hong', 'Cá Hồng', 'uncommon', 40, 1, 7, 'start', 'any', 'day', 3, 'fish', '#e8584c', '#ffc2a8'],
  ['ca_noc', 'Cá Nóc', 'rare', 90, 0.3, 3, 'start', 'any', 'any', 4, 'round', '#d9c24a', '#fff3c0'],
  ['rua_bien', 'Rùa Biển', 'epic', 280, 20, 120, 'start', 'any', 'any', 5, 'turtle', '#3f8a5c', '#b7d68a'],
  ['map_vang', 'Cá Mập Vàng', 'legendary', 900, 80, 300, 'start', 'storm', 'any', 7, 'shark', '#f0b429', '#fff0b0'],
  ['ca_koi', 'Cá Koi', 'common', 25, 1, 6, 'sakura', 'any', 'any', 2, 'fish', '#ff7a3c', '#ffffff'],
  ['ca_hoa', 'Cá Hoa Đào', 'uncommon', 60, 0.3, 2, 'sakura', 'any', 'day', 3, 'fish', '#ff9ec4', '#ffe3ef'],
  ['muc_hong', 'Mực Hồng', 'rare', 140, 1, 9, 'sakura', 'any', 'night', 4, 'squid', '#ff6fa5', '#ffd0e0'],
  ['koi_vang', 'Koi Hoàng Kim', 'legendary', 1100, 8, 30, 'sakura', 'any', 'any', 7, 'fish', '#ffcf33', '#ff5a36'],
  ['rong_dao', 'Rồng Anh Đào', 'mythic', 4200, 200, 600, 'sakura', 'fog', 'any', 9, 'dragon', '#ff7eb6', '#fff1a8'],
  ['ca_tuyet', 'Cá Tuyết', 'common', 28, 1, 12, 'snow', 'any', 'any', 2, 'fish', '#b9d6e8', '#ffffff'],
  ['ca_hoi', 'Cá Hồi Băng', 'uncommon', 75, 2, 14, 'snow', 'any', 'any', 3, 'fish', '#6fb7d9', '#ffc7b8'],
  ['cua_tuyet', 'Cua Tuyết', 'rare', 160, 1, 8, 'snow', 'any', 'any', 4, 'crab', '#e8eef5', '#ff8f70'],
  ['ky_lan', 'Kỳ Lân Biển', 'epic', 450, 90, 400, 'snow', 'snow', 'any', 6, 'shark', '#cfe4ff', '#8fb0ff'],
  ['ca_voi_bang', 'Cá Voi Băng', 'mythic', 5000, 2000, 9000, 'snow', 'aurora', 'night', 9, 'whale', '#7fd8ff', '#eaffff'],
  ['ca_than', 'Cá Than', 'common', 35, 0.5, 5, 'volcano', 'any', 'any', 3, 'fish', '#3a2f2d', '#ff6b2b'],
  ['luon_lua', 'Lươn Lửa', 'rare', 190, 1, 15, 'volcano', 'any', 'any', 5, 'long', '#ff4b1f', '#ffd23f'],
  ['duoi_dung_nham', 'Đuối Dung Nham', 'epic', 520, 30, 150, 'volcano', 'any', 'any', 6, 'ray', '#8c1c13', '#ff9f1c'],
  ['rong_lua', 'Hỏa Long', 'mythic', 6000, 300, 900, 'volcano', 'blood', 'night', 10, 'dragon', '#e5250f', '#ffb000'],
  ['ca_kinh', 'Cá Kính', 'common', 45, 0.2, 2, 'crystal', 'any', 'any', 3, 'fish', '#a8f0ff', '#ffffff'],
  ['sua_pha_le', 'Sứa Pha Lê', 'rare', 230, 0.5, 6, 'crystal', 'any', 'any', 4, 'jelly', '#b18cff', '#7ff6ff'],
  ['duoi_tinh_the', 'Đuối Tinh Thể', 'legendary', 1500, 40, 180, 'crystal', 'any', 'night', 8, 'ray', '#5ee7df', '#b490ca'],
  ['ca_nam', 'Cá Nấm', 'uncommon', 70, 0.5, 4, 'mush', 'any', 'any', 3, 'round', '#d94f4f', '#fff5e6'],
  ['muc_doc', 'Mực Độc', 'epic', 420, 3, 25, 'mush', 'fog', 'any', 6, 'squid', '#8e44ad', '#9dff57'],
  ['cua_vua', 'Cua Vua Rừng Nấm', 'legendary', 1300, 10, 60, 'mush', 'any', 'any', 7, 'crab', '#c0392b', '#f9e27d'],
  ['kraken', 'Kraken Con', 'secret', 15000, 500, 3000, 'any', 'storm', 'night', 10, 'squid', '#1f2a5a', '#2ff5d0'],
  ['leviathan', 'Leviathan', 'secret', 22000, 3000, 12000, 'any', 'blood', 'night', 10, 'dragon', '#0d1b2a', '#ff2e63'],
];

export const BASE_FISH = RAW.map(([id, name, rarity, price, min, max, island, weather, time, difficulty, shape, color, color2]) => ({
  id, name, rarity, price, min, max, island, weather, time, difficulty, shape, color, color2,
  scale: 1, chance: 1, glow: ['legendary', 'mythic', 'secret'].includes(rarity),
}));

// luck: tăng tỉ lệ cá hiếm | control: thanh giữ cá dài hơn | speed: kéo nhanh hơn
export const SHOP_RODS = [
  { id: 'tre',    name: 'Cần Tre',          price: 0,     luck: 1.0, control: 1.0,  speed: 1.0 },
  { id: 'carbon', name: 'Cần Carbon',       price: 500,   luck: 1.3, control: 1.15, speed: 1.1 },
  { id: 'vang',   name: 'Cần Hoàng Kim',    price: 3000,  luck: 1.8, control: 1.25, speed: 1.2 },
  { id: 'bang',   name: 'Cần Băng Giá',     price: 9000,  luck: 2.4, control: 1.45, speed: 1.3 },
  { id: 'than',   name: 'Cần Hải Thần',     price: 30000, luck: 3.5, control: 1.7,  speed: 1.5 },
];

export const BASE_WEATHER = [
  { id: 'clear',  name: 'Trời Quang', icon: '☀️', sun: 1.2,  clouds: 0.3,  rain: 0,   snow: 0,   fog: 0.0016, waves: 1,   luck: 1,   lightning: false, aurora: false, tint: '#ffffff' },
  { id: 'rain',   name: 'Mưa',        icon: '🌧️', sun: 0.6,  clouds: 0.85, rain: 0.6, snow: 0,   fog: 0.004,  waves: 1.6, luck: 1.2, lightning: false, aurora: false, tint: '#8fa3b8' },
  { id: 'storm',  name: 'Bão Sấm',    icon: '⛈️', sun: 0.35, clouds: 1,    rain: 1,   snow: 0,   fog: 0.006,  waves: 3,   luck: 1.6, lightning: true,  aurora: false, tint: '#5d6b80' },
  { id: 'fog',    name: 'Sương Mù',   icon: '🌫️', sun: 0.8,  clouds: 0.6,  rain: 0,   snow: 0,   fog: 0.014,  waves: 0.5, luck: 1.3, lightning: false, aurora: false, tint: '#d5dde0' },
  { id: 'snow',   name: 'Tuyết Rơi',  icon: '🌨️', sun: 0.9,  clouds: 0.7,  rain: 0,   snow: 0.8, fog: 0.005,  waves: 0.8, luck: 1.3, lightning: false, aurora: false, tint: '#dbe9ff' },
  { id: 'aurora', name: 'Cực Quang',  icon: '🌌', sun: 0.4,  clouds: 0.15, rain: 0,   snow: 0,   fog: 0.002,  waves: 0.7, luck: 2,   lightning: false, aurora: true,  tint: '#8affd6' },
  { id: 'blood',  name: 'Trăng Máu',  icon: '🩸', sun: 0.45, clouds: 0.5,  rain: 0,   snow: 0,   fog: 0.005,  waves: 1.4, luck: 2.2, lightning: false, aurora: false, tint: '#ff4a4a' },
];
