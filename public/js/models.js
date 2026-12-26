// Tạo model 3D: cần câu, cá / sinh vật, khối tự ráp, file .glb
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();
const loadGlb = (url) => {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then(g => g.scene));
  return cache.get(url).then(s => s.clone(true));
};

export const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, ...extra });
export function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, typeof material === 'string' ? mat(material) : material);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent?.add(m);
  return m;
}

const GEO = {
  cube: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.55, 12, 10),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cone: new THREE.ConeGeometry(0.6, 1, 12),
};
export const blockMesh = ([x, y, z, shape, color], material) => mesh(GEO[shape] || GEO.cube, material || mat(color), x, y, z);
export function blocksGroup(blocks) {
  const g = new THREE.Group();
  for (const b of blocks) g.add(blockMesh(b));
  return g;
}

/** Co model về đúng kích thước, canh giữa (hoặc đặt đáy ở y=0) */
function fit(obj, size, { upright = false, bottom = false } = {}) {
  const holder = new THREE.Group(), spin = new THREE.Group();
  spin.add(obj); holder.add(spin);
  let box = new THREE.Box3().setFromObject(spin);
  const s = box.getSize(new THREE.Vector3());
  if (upright) { // trục dài nhất dựng lên trời
    if (s.x > s.y && s.x >= s.z) spin.rotation.z = Math.PI / 2;
    else if (s.z > s.y && s.z > s.x) spin.rotation.x = -Math.PI / 2;
  }
  spin.scale.setScalar(size / (Math.max(s.x, s.y, s.z) || 1));
  box = new THREE.Box3().setFromObject(spin);
  const c = box.getCenter(new THREE.Vector3());
  spin.position.set(-c.x, bottom ? -box.min.y : -c.y, -c.z);
  return holder;
}

/** Cần câu. Gốc ở tay cầm, hướng lên +Y. group.userData.tip = đầu cần */
export function makeRod(d) {
  const g = new THREE.Group();
  const tip = new THREE.Object3D();
  tip.position.y = d.length;
  g.add(tip);
  g.userData.tip = tip;
  const L = d.length, T = d.thick * 1.35;

  const classic = () => {
    const body = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.055 * T, 0.065 * T, L * 0.2, 10), d.handle, 0, L * 0.1, 0, body);
    mesh(new THREE.CylinderGeometry(0.012 * T, 0.042 * T, L * 0.8, 8), d.shaft, 0, L * 0.6, 0, body);
    for (let i = 0; i < 5; i++) {
      const t = 0.22 + i * 0.17;
      mesh(new THREE.TorusGeometry((0.048 - i * 0.007) * T, 0.014 * T, 6, 12), d.accent, 0, L * t, 0, body).rotation.x = Math.PI / 2;
    }
    mesh(new THREE.SphereGeometry(0.075 * T, 10, 8), d.accent, 0, 0, 0, body);
    const reel = mesh(new THREE.CylinderGeometry(0.11 * T, 0.11 * T, 0.09, 16), d.reel, 0, L * 0.16, 0.12 * T, body);
    reel.rotation.z = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.16, 0.02, 0.02), d.accent, 0.1, L * 0.16, 0.12 * T, body);
    return body;
  };

  const custom = (obj) => {
    const f = fit(obj, L, { upright: true, bottom: true });
    const pivot = new THREE.Group();
    pivot.add(f);
    f.position.y = -L / 2; pivot.position.y = L / 2;
    pivot.rotation.set(THREE.MathUtils.degToRad(d.rx), THREE.MathUtils.degToRad(d.ry), THREE.MathUtils.degToRad(d.rz));
    pivot.scale.setScalar(d.mscale);
    g.add(pivot);
    tip.position.y = L / 2 + (L / 2) * d.mscale;
  };

  if (d.type === 'blocks' && d.blocks.length) custom(blocksGroup(d.blocks));
  else if (d.type === 'model' && d.model) {
    const temp = classic(); g.add(temp);
    loadGlb(d.model).then(o => { g.remove(temp); custom(o); }).catch(() => {});
  } else g.add(classic());
  return g;
}

export function makeBobber(d) {
  const g = new THREE.Group(), c = d.bobber;
  if (d.bobberShape === 'cube') mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), c, 0, 0, 0, g);
  else if (d.bobberShape === 'star') mesh(new THREE.OctahedronGeometry(0.25), mat(c, { emissive: c, emissiveIntensity: 0.5 }), 0, 0, 0, g);
  else if (d.bobberShape === 'duck') {
    mesh(new THREE.SphereGeometry(0.2, 10, 8), c, 0, 0, 0, g);
    mesh(new THREE.SphereGeometry(0.12, 10, 8), c, 0, 0.2, 0.12, g);
    mesh(new THREE.ConeGeometry(0.05, 0.12, 6), '#ff9a1f', 0, 0.19, 0.27, g).rotation.x = Math.PI / 2;
  } else if (d.bobberShape === 'heart') {
    mesh(new THREE.SphereGeometry(0.13, 10, 8), c, -0.09, 0.08, 0, g);
    mesh(new THREE.SphereGeometry(0.13, 10, 8), c, 0.09, 0.08, 0, g);
    mesh(new THREE.ConeGeometry(0.2, 0.26, 10), c, 0, -0.08, 0, g).rotation.x = Math.PI;
  } else {
    mesh(new THREE.SphereGeometry(0.19, 12, 10), c, 0, 0, 0, g);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 6), '#ffffff', 0, 0.22, 0, g);
  }
  return g;
}

/** Cá và sinh vật: đầu quay về +Z, dài khoảng 1.6 đơn vị x scale */
export function makeCreature(f) {
  const root = new THREE.Group();
  const glow = f.glow ? { emissive: f.color, emissiveIntensity: 0.55 } : {};
  const a = mat(f.color, glow), b = mat(f.color2, f.glow ? { emissive: f.color2, emissiveIntensity: 0.35 } : {});
  const g = new THREE.Group();
  root.add(g);
  const ball = (m, sx, sy, sz, x = 0, y = 0, z = 0) => { const o = mesh(new THREE.SphereGeometry(0.5, 12, 9), m, x, y, z, g); o.scale.set(sx, sy, sz); return o; };
  const cone = (m, r, h, x, y, z, rx = 0, rz = 0) => { const o = mesh(new THREE.ConeGeometry(r, h, 8), m, x, y, z, g); o.rotation.set(rx, 0, rz); return o; };
  const eyes = (x, y, z) => { for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(0.07, 8, 6), '#ffffff', s * x, y, z, g); mesh(new THREE.SphereGeometry(0.04, 8, 6), '#101010', s * (x + 0.04), y, z + 0.03, g); } };
  const tail = (z, size = 1) => { const t = cone(b, 0.35 * size, 0.45 * size, 0, 0, z, Math.PI / 2); t.scale.x = 0.2; return t; };
  const tentacles = (n, y, len) => { for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2; cone(i % 2 ? a : b, 0.09, len, Math.cos(an) * 0.25, y - len / 2, Math.sin(an) * 0.25, Math.PI); } };

  switch (f.shape) {
    case 'long':
      for (let i = 0; i < 9; i++) ball(i % 2 ? a : b, 0.34 - i * 0.022, 0.34 - i * 0.022, 0.36, Math.sin(i * 0.9) * 0.14, 0, 0.7 - i * 0.2);
      eyes(0.14, 0.08, 0.82); break;
    case 'round':
      ball(a, 1.1, 1.1, 1.15); ball(b, 0.95, 0.7, 1, 0, -0.22, 0.05); tail(-0.75, 0.8);
      for (let i = 0; i < 14; i++) { const v = new THREE.Vector3().setFromSphericalCoords(0.58, 0.4 + (i % 3) * 0.55, i * 1.7); cone(b, 0.05, 0.16, v.x, v.y, v.z).lookAt(v.clone().multiplyScalar(3)); }
      eyes(0.3, 0.2, 0.48); break;
    case 'shark':
      ball(a, 0.55, 0.6, 1.7); ball(b, 0.48, 0.4, 1.5, 0, -0.13, 0.03); cone(a, 0.25, 0.5, 0, 0.45, 0, -0.35).scale.x = 0.25;
      for (const s of [-1, 1]) cone(a, 0.2, 0.55, s * 0.4, -0.15, 0.15, 0, -s * 1.9).scale.z = 0.25;
      tail(-1, 1.3); eyes(0.2, 0.08, 0.6); break;
    case 'ray': {
      ball(a, 1, 0.22, 1); for (const s of [-1, 1]) { const w = cone(a, 0.45, 0.9, s * 0.7, 0, 0, 0, -s * Math.PI / 2); w.scale.x = 0.15; }
      cone(b, 0.08, 1.1, 0, 0, -0.95, -Math.PI / 2); ball(b, 0.6, 0.1, 0.6, 0, -0.08, 0); eyes(0.18, 0.13, 0.3); break;
    }
    case 'jelly':
      mesh(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.8), mat(f.color, { transparent: true, opacity: 0.8, emissive: f.color, emissiveIntensity: 0.4 }), 0, 0.15, 0, g);
      tentacles(10, 0.1, 0.9); eyes(0.2, 0.25, 0.47); break;
    case 'squid':
      cone(a, 0.45, 1.1, 0, 0.45, 0); ball(a, 0.75, 0.6, 0.75, 0, -0.1, 0); tentacles(8, -0.3, 0.85); eyes(0.25, -0.05, 0.33); break;
    case 'turtle':
      ball(a, 1.1, 0.55, 1.3, 0, 0.08, 0); ball(b, 1.15, 0.25, 1.35, 0, -0.04, 0); ball(b, 0.4, 0.35, 0.5, 0, 0, 0.8);
      for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) ball(b, 0.55, 0.1, 0.25, x * 0.6, -0.08, z * 0.4).rotation.y = -x * z * 0.5;
      eyes(0.14, 0.08, 0.95); break;
    case 'whale':
      ball(a, 1, 0.9, 1.8); ball(b, 0.9, 0.55, 1.6, 0, -0.22, 0.08); cone(a, 0.2, 0.7, 0, 0, -1.05, -Math.PI / 2);
      for (const s of [-1, 1]) { ball(a, 0.55, 0.08, 0.3, s * 0.25, 0, -1.4).rotation.y = s * 0.6; ball(a, 0.55, 0.1, 0.25, s * 0.55, -0.2, 0.2).rotation.z = -s * 0.5; }
      eyes(0.42, 0, 0.6); break;
    case 'dragon':
      for (let i = 0; i < 12; i++) { const y = Math.sin(i * 0.7) * 0.22, z = 0.7 - i * 0.22, s = 0.42 - i * 0.022; ball(a, s, s, 0.4, 0, y, z); if (i % 2) cone(b, 0.07, 0.25, 0, y + s / 2 + 0.05, z, -0.4); }
      ball(a, 0.55, 0.45, 0.6, 0, 0.05, 0.95); for (const s of [-1, 1]) { cone(b, 0.07, 0.45, s * 0.18, 0.4, 0.8, -0.7, -s * 0.3); cone(b, 0.03, 0.6, s * 0.3, -0.05, 1.25, 1.9, -s * 0.8); }
      eyes(0.2, 0.15, 1.18); break;
    case 'crab':
      ball(a, 1.1, 0.5, 0.8);
      for (const s of [-1, 1]) { ball(b, 0.38, 0.3, 0.42, s * 0.6, 0.15, 0.55); for (let i = 0; i < 3; i++) cone(a, 0.07, 0.6, s * 0.65, -0.22, -0.2 + i * 0.2, 0, s * 2.3); }
      eyes(0.16, 0.3, 0.32); break;
    default:
      ball(a, 0.5, 0.75, 1.3); ball(b, 0.44, 0.45, 1.15, 0, -0.16, 0.03); tail(-0.82); cone(b, 0.2, 0.35, 0, 0.42, -0.05, -0.5).scale.x = 0.2;
      for (const s of [-1, 1]) ball(b, 0.08, 0.2, 0.35, s * 0.27, -0.08, 0.1).rotation.y = s * 0.4;
      eyes(0.19, 0.1, 0.42);
  }

  const replace = (obj) => { root.remove(g); root.add(fit(obj, 1.8)); };
  if (f.blocks?.length) replace(blocksGroup(f.blocks));
  if (f.model) loadGlb(f.model).then(o => { root.clear(); root.add(fit(o, 1.8)); }).catch(() => {});
  root.scale.setScalar(f.scale || 1);
  return root;
}
