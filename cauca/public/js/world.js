// Bầu trời, biển, các đảo, thời tiết
import * as THREE from 'three';
import { mesh, mat } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7;
const rand = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const THEMES = {
  tropic:   { sand: '#f1dca0', ground: '#63b85a', peak: '#4a9a48', hill: 5 },
  sakura:   { sand: '#e9d7b8', ground: '#8fcf72', peak: '#79b868', hill: 6 },
  snow:     { sand: '#cfdcea', ground: '#f4f8ff', peak: '#ffffff', hill: 14 },
  volcano:  { sand: '#4a3c38', ground: '#3b302f', peak: '#241c1c', hill: 24 },
  crystal:  { sand: '#cbbcf0', ground: '#6d77c9', peak: '#8f9cf0', hill: 6 },
  mushroom: { sand: '#b9a184', ground: '#5d7a4a', peak: '#6e5a8a', hill: 7 },
};

let islands = [];
/** Độ cao mặt đất tại (x,z). <= 0 nghĩa là biển */
export function groundHeight(x, z) {
  let h = -3;
  for (const i of islands) {
    const dx = x - i.x, dz = z - i.z, d = Math.hypot(dx, dz) / i.r;
    if (d < 1.25) {
      const t = THEMES[i.theme];
      // núi nằm lệch về phía bắc, phía nam bằng phẳng để làm cầu cảng
      const m = Math.hypot(dx, dz + i.r * 0.38) / (i.r * 0.48);
      h = Math.max(h, -3 + 4.6 * (1 - smooth(0.68, 1.12, d)) + t.hill * Math.pow(Math.max(0, 1 - m), 1.4));
    }
    if (Math.abs(dx) < 2.2 && dz > i.r * 0.7 && dz < i.r * 1.3) h = Math.max(h, 1.4); // cầu cảng
  }
  return h;
}

export function createWorld(canvas, islandList) {
  islands = islandList;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#bfe3f5', 0.002);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const hemi = new THREE.HemisphereLight('#cfeaff', '#54614a', 1.2);
  const sun = new THREE.DirectionalLight('#fff2d8', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 300 });
  scene.add(hemi, sun, sun.target);

  /* ----- Bầu trời: mây, mặt trời, sao, cực quang ----- */
  const U = {
    time: { value: 0 }, top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
    sunDir: { value: V(0, 1, 0) }, clouds: { value: 0.3 }, night: { value: 0 }, aurora: { value: 0 }, cloudColor: { value: new THREE.Color('#fff') },
  };
  const noise = `
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}`;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: `varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform float time,clouds,night,aurora; uniform vec3 top,horizon,sunDir,cloudColor; varying vec3 d; ${noise}
      void main(){
        vec3 v=normalize(d); float h=max(v.y,0.);
        vec3 c=mix(horizon,top,pow(h,.55));
        float s=max(dot(v,sunDir),0.);
        c+=mix(vec3(1.,.85,.55),vec3(.7,.8,1.),night)*(smoothstep(.9993,.9996,s)*1.2+pow(s,60.)*.35);
        vec2 g=v.xz/(v.y+.25);
        c+=vec3(step(.9965,hash(floor(g*240.))))*night*h*(1.-clouds*.8);
        float a=aurora*smoothstep(.05,.3,v.y)*smoothstep(.85,.35,v.y);
        float band=pow(fbm(vec2(v.x*5.+time*.06,v.z*5.)+fbm(g*2.+time*.04)),3.)*3.;
        c+=mix(vec3(.1,1.,.6),vec3(.6,.3,1.),smoothstep(.2,.6,v.y))*band*a;
        float f=fbm(g*1.6+vec2(time*.012,time*.005));
        float cl=smoothstep(1.-clouds*.85,1.25-clouds*.7,f+.18)*smoothstep(0.,.18,v.y);
        c=mix(c,cloudColor*(.75+.35*fbm(g*4.)),cl);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);

  /* ----- Biển có sóng ----- */
  const seaU = { time: { value: 0 }, amp: { value: 1 } };
  const seaMat = new THREE.MeshStandardMaterial({ color: '#1e8fb8', roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.86 });
  seaMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, seaU);
    s.vertexShader = 'uniform float time,amp;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', `
        vec2 q=position.xy;
        float dx=cos(q.x*.21+time*1.3)*.21*.14+cos((q.x+q.y)*.55+time*2.1)*.55*.05;
        float dy=cos(q.y*.27+time)*.27*.12+cos((q.x+q.y)*.55+time*2.1)*.55*.05;
        vec3 objectNormal=normalize(vec3(-dx*amp,-dy*amp,1.));`)
      .replace('#include <begin_vertex>', `
        vec3 transformed=vec3(position);
        transformed.z+=amp*(sin(q.x*.21+time*1.3)*.14+sin(q.y*.27+time)*.12+sin((q.x+q.y)*.55+time*2.1)*.05);`);
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 300, 300), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true;
  scene.add(sea);

  /* ----- Đảo ----- */
  const animated = [];
  for (const isl of islands) scene.add(buildIsland(isl, animated));

  /* ----- Mưa / tuyết ----- */
  const particles = (count, color, size, opacity) => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) pos.set([rand(-35, 35), rand(0, 30), rand(-35, 35)], i * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity }));
    p.frustumCulled = false; scene.add(p); return p;
  };
  const rainPos = new Float32Array(2500 * 6);
  for (let i = 0; i < 2500; i++) { const x = rand(-35, 35), y = rand(0, 30), z = rand(-35, 35); rainPos.set([x, y, z, x + 0.08, y + 0.9, z], i * 6); }
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#b9d4ff', transparent: true, opacity: 0.5 }));
  rain.frustumCulled = false; scene.add(rain);
  const snow = particles(2000, '#ffffff', 0.18, 0.95);

  const cur = { sun: 1, clouds: 0.3, rain: 0, snow: 0, fog: 0.002, waves: 1, aurora: 0, blood: 0, tint: new THREE.Color('#fff') };
  let weather = null, flash = 0;
  const col = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

  return {
    renderer, scene, camera,
    setWeather(w) { weather = w; },
    /** day: 0..1 (0 = nửa đêm, 0.5 = giữa trưa) */
    update(dt, t, day, focus) {
      const w = weather || { sun: 1, clouds: 0.3, rain: 0, snow: 0, fog: 0.002, waves: 1, tint: '#ffffff' };
      const k = Math.min(1, dt * 0.8);
      for (const key of ['sun', 'clouds', 'rain', 'snow', 'fog', 'waves']) cur[key] += (w[key] - cur[key]) * k;
      cur.aurora += ((w.aurora ? 1 : 0) - cur.aurora) * k;
      cur.blood += ((w.id === 'blood' ? 1 : 0) - cur.blood) * k;
      cur.tint.lerp(new THREE.Color(w.tint), k);

      const ang = (day - 0.25) * Math.PI * 2;
      const el = Math.sin(ang);
      const dayness = smooth(-0.15, 0.3, el) * (1 - cur.blood * 0.85) * (1 - cur.aurora * 0.8);
      const dusk = Math.max(0, 1 - Math.abs(el) * 3.2) * (1 - cur.clouds * 0.7);
      const dir = V(Math.cos(ang) * 0.8, el, -0.5).normalize();
      if (dayness < 0.3) dir.set(-0.35, 0.45, -0.8).normalize(); // trăng

      const mix = 1 - Math.min(1, cur.sun);
      const top = col('#14234f', '#2f86e0', dayness).lerp(col('#1a2030', '#6d7f96', dayness), mix);
      const hor = col('#3a5590', '#bfe6fb', dayness).lerp(col('#ff9d6b', '#ffb37a', 0), dusk * 0.8);
      hor.multiply(cur.tint); top.multiply(cur.tint.clone().lerp(new THREE.Color('#fff'), 0.4));
      top.lerp(new THREE.Color('#2a0208'), cur.blood * 0.8);
      U.time.value = t; U.top.value.copy(top); U.horizon.value.copy(hor); U.sunDir.value.copy(dir);
      U.clouds.value = cur.clouds; U.night.value = 1 - dayness; U.aurora.value = cur.aurora;
      U.cloudColor.value.copy(col('#39435c', '#ffffff', dayness)).multiply(cur.tint).multiplyScalar(0.55 + 0.45 * Math.min(1, cur.sun));

      scene.fog.color.copy(hor); scene.fog.density = cur.fog;
      hemi.intensity = 1.25 + dayness * 0.3 * cur.sun + flash * 3;
      hemi.color.copy(col('#a9bcf5', '#d8efff', dayness)).multiply(cur.tint.clone().lerp(new THREE.Color('#fff'), 0.5));
      sun.intensity = (0.8 + dayness * 1.25) * Math.max(0.55, cur.sun);
      sun.color.copy(col('#9db4ff', '#fff0d0', dayness)).lerp(new THREE.Color('#ff3030'), cur.blood);
      sun.position.copy(focus).addScaledVector(dir, 100); sun.target.position.copy(focus);
      sky.position.copy(camera.position);
      seaU.time.value = t; seaU.amp.value = cur.waves;
      seaMat.color.copy(col('#1a5c8c', '#1e9fc4', dayness)).multiply(cur.tint);

      rain.visible = cur.rain > 0.03; snow.visible = cur.snow > 0.03;
      const fall = (obj, speed, n, step) => {
        const a = obj.geometry.attributes.position.array;
        for (let i = 0; i < n; i++) {
          a[i * step + 1] -= speed * dt;
          if (step === 6) a[i * step + 4] -= speed * dt;
          else a[i * 3] += Math.sin(t + i) * dt * 0.6;
          if (a[i * step + 1] < 0) { a[i * step + 1] += 30; if (step === 6) a[i * step + 4] += 30; }
        }
        obj.geometry.attributes.position.needsUpdate = true;
        obj.position.set(focus.x, 0, focus.z);
      };
      if (rain.visible) { rain.geometry.setDrawRange(0, Math.floor(2500 * cur.rain) * 2); fall(rain, 32, 2500, 6); }
      if (snow.visible) { snow.geometry.setDrawRange(0, Math.floor(2000 * cur.snow)); fall(snow, 3, 2000, 3); }

      if (w.lightning && Math.random() < dt * 0.18) flash = 1;
      flash = Math.max(0, flash - dt * 4);
      for (const a of animated) a(t, dt);
      return flash;
    },
  };
}

/* ---------------------------------------------------------------- */
function buildIsland(isl, animated) {
  const g = new THREE.Group();
  const t = THEMES[isl.theme];
  seed = 100 + Math.abs(isl.x * 31 + isl.z * 17) + isl.r;

  // địa hình
  const size = isl.r * 2.5;
  const geo = new THREE.PlaneGeometry(size, size, 90, 90);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, colors = [];
  const sand = new THREE.Color(t.sand), grass = new THREE.Color(t.ground), peak = new THREE.Color(t.peak);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + isl.x, z = p.getZ(i) + isl.z;
    const onDock = Math.abs(p.getX(i)) < 3.5 && p.getZ(i) > isl.r * 0.65;
    let h = groundHeight(x, z);
    if (onDock) { const d = Math.hypot(p.getX(i), p.getZ(i)) / isl.r; h = -3 + 4.6 * (1 - smooth(0.68, 1.12, d)); }
    p.setY(i, h);
    const c = h < 1.25 ? sand : h < 4 ? grass : peak;
    const j = 0.93 + rand() * 0.12;
    colors.push(c.r * j, c.g * j, c.b * j);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  land.position.set(isl.x, 0, isl.z); land.receiveShadow = true;
  g.add(land);

  // cầu cảng
  for (let z = isl.r * 0.7; z < isl.r * 1.3; z += 1) mesh(new THREE.BoxGeometry(4.4, 0.25, 0.9), rand() > 0.5 ? '#9a6b42' : '#86592f', isl.x, 1.28, isl.z + z, g);
  for (const s of [-2.1, 2.1]) for (let z = isl.r * 0.75; z <= isl.r * 1.3; z += 4) mesh(new THREE.CylinderGeometry(0.2, 0.2, 5, 8), '#5f3f22', isl.x + s, -0.5, isl.z + z, g);

  const place = (count, fn, min = 0.18, max = 0.68) => {
    for (let n = 0, tries = 0; n < count && tries < count * 20; tries++) {
      const a = rand(0, Math.PI * 2), d = rand(min, max) * isl.r;
      const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
      const h = groundHeight(x, z);
      if (h < 1.1 || h > 8 || (Math.abs(x - isl.x) < 7 && z - isl.z > 0)) continue;
      const o = new THREE.Group(); o.position.set(x, h - 0.15, z); o.rotation.y = rand(0, 6.3); o.scale.setScalar(rand(0.8, 1.3));
      fn(o, n); g.add(o); n++;
    }
  };
  const cyl = (o, rt, rb, h, color, x, y, z) => mesh(new THREE.CylinderGeometry(rt, rb, h, 7), color, x, y, z, o);
  const blob = (o, r, color, x, y, z, extra) => mesh(new THREE.IcosahedronGeometry(r, 0), extra ? mat(color, extra) : color, x, y, z, o);
  const cone = (o, r, h, color, x, y, z) => mesh(new THREE.ConeGeometry(r, h, 7), color, x, y, z, o);
  const tree = (o, trunk, leaves) => {
    cyl(o, 0.2, 0.35, 2.6, trunk, 0, 1.3, 0);
    for (const [x, y, z, r] of [[0, 3.3, 0, 1.5], [1, 2.9, 0.3, 1], [-0.9, 3, -0.4, 1.1]]) blob(o, r, leaves[Math.floor(rand(0, leaves.length))], x, y, z);
  };
  place(18, (o) => blob(o, rand(0.3, 1), isl.theme === 'snow' ? '#aab8c8' : isl.theme === 'volcano' ? '#2c2322' : '#8d8f8a', 0, 0.3, 0), 0.2, 0.85);

  if (isl.theme === 'tropic') {
    place(22, (o) => {
      let x = 0;
      for (let i = 0; i < 5; i++) { cyl(o, 0.2, 0.25, 0.95, '#a8763f', x, 0.45 + i * 0.85, 0).rotation.z = -0.1; x += 0.1; }
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const l = cone(o, 0.45, 2.8, '#3fae4a', x + Math.cos(a) * 1.2, 4.35, Math.sin(a) * 1.2); l.rotation.set(Math.sin(a) * 1.85, 0, -Math.cos(a) * 1.85); l.scale.z = 0.3; }
      blob(o, 0.25, '#7a4a1e', x + 0.2, 4.3, 0.2);
    }, 0.3, 0.72);
    place(30, (o) => blob(o, 0.45, '#2f8f45', 0, 0.3, 0));
    house(g, isl.x - 13, isl.z + 9, '#f2e3c2', '#d1533d');
    house(g, isl.x + 14, isl.z + 6, '#dbeaf2', '#3d79d1');
  } else if (isl.theme === 'sakura') {
    place(28, (o) => tree(o, '#6b4230', ['#ffb7d5', '#ff9cc6', '#ffd1e3']));
    torii(g, isl.x, isl.z + isl.r * 0.55);
    house(g, isl.x - 14, isl.z + 5, '#f5efe0', '#3b3b4a');
    place(10, (o) => { cyl(o, 0.08, 0.1, 1.6, '#555', 0, 0.8, 0); mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), mat('#ffcf6b', { emissive: '#ffb030', emissiveIntensity: 1 }), 0, 1.8, 0, o); });
  } else if (isl.theme === 'snow') {
    place(32, (o) => { cyl(o, 0.2, 0.3, 1, '#5a3d28', 0, 0.5, 0); for (let i = 0; i < 3; i++) { cone(o, 1.5 - i * 0.35, 1.5, '#2f6b55', 0, 1.6 + i * 0.85, 0); cone(o, 0.7 - i * 0.15, 0.55, '#ffffff', 0, 2.15 + i * 0.85, 0); } });
    place(4, (o) => { blob(o, 0.8, '#ffffff', 0, 0.6, 0); blob(o, 0.55, '#ffffff', 0, 1.7, 0); cone(o, 0.1, 0.5, '#ff8a2b', 0, 1.7, 0.7).rotation.x = Math.PI / 2; });
  } else if (isl.theme === 'volcano') {
    place(16, (o) => { cyl(o, 0.1, 0.3, 2.8, '#1d1412', 0, 1.4, 0); cyl(o, 0.04, 0.1, 1.3, '#1d1412', 0.45, 2.2, 0).rotation.z = -0.8; });
    place(14, (o) => mesh(new THREE.CircleGeometry(rand(0.7, 1.8), 9), mat('#ff5a14', { emissive: '#ff4a00', emissiveIntensity: 1.3 }), 0, 0.28, 0, o).rotation.x = -Math.PI / 2);
    const cz = isl.z - isl.r * 0.38, top = groundHeight(isl.x, cz);
    mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.6, 16), mat('#ff7a1a', { emissive: '#ff5500', emissiveIntensity: 1.6 }), isl.x, top - 0.9, cz, g);
    const smoke = Array.from({ length: 14 }, (_, i) => mesh(new THREE.IcosahedronGeometry(1.4, 0), mat('#6a5d5d', { transparent: true, opacity: 0.55 }), isl.x, top, cz, g));
    animated.push((time) => smoke.forEach((s, i) => { const k = (time * 0.08 + i / 14) % 1; s.position.set(isl.x + Math.sin(i * 3) * k * 6 + k * 8, top + k * 22, cz + Math.cos(i * 2) * k * 5); s.scale.setScalar(0.5 + k * 2.5); s.material.opacity = 0.55 * (1 - k); }));
  } else if (isl.theme === 'crystal') {
    place(34, (o) => {
      const c = ['#7ff6ff', '#c58cff', '#ff9ee5'][Math.floor(rand(0, 3))];
      for (let i = 0; i < 3; i++) { const h = rand(1, 3.5); const m = mesh(new THREE.OctahedronGeometry(0.5), mat(c, { emissive: c, emissiveIntensity: 0.55, transparent: true, opacity: 0.88 }), rand(-0.7, 0.7), h * 0.4, rand(-0.7, 0.7), o); m.scale.y = h; m.rotation.z = rand(-0.4, 0.4); }
    });
    const gem = mesh(new THREE.OctahedronGeometry(2.5), mat('#9ffcff', { emissive: '#4fd8ff', emissiveIntensity: 0.9 }), isl.x, 14, isl.z - isl.r * 0.38, g);
    animated.push((time) => { gem.rotation.y = time * 0.5; gem.position.y = 14 + Math.sin(time) * 0.8; });
  } else {
    place(26, (o, n) => {
      const h = n < 6 ? rand(4, 8) : rand(0.8, 2.5), c = ['#e14b4b', '#9b59d0', '#ff9f43', '#35c9b0'][n % 4];
      cyl(o, h * 0.1, h * 0.15, h, '#f1e7d0', 0, h / 2, 0);
      mesh(new THREE.SphereGeometry(h * 0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(c, { emissive: c, emissiveIntensity: 0.25 }), 0, h * 0.95, 0, o).scale.y = 0.7;
      for (let i = 0; i < 5; i++) blob(o, h * 0.06, '#fff6e0', Math.cos(i * 1.26) * h * 0.3, h * 1.23, Math.sin(i * 1.26) * h * 0.3);
    });
  }
  // bảng tên đảo
  const sign = label(`${isl.icon} ${isl.name}`, 40);
  sign.position.set(isl.x, THEMES[isl.theme].hill + 11, isl.z - 6); sign.scale.multiplyScalar(3);
  g.add(sign);
  return g;
}

function house(g, x, z, wall, roof) {
  const h = new THREE.Group(); h.position.set(x, groundHeight(x, z) - 0.1, z);
  mesh(new THREE.BoxGeometry(5, 3, 4), wall, 0, 1.5, 0, h);
  const r = mesh(new THREE.ConeGeometry(4.1, 2.2, 4), roof, 0, 4.1, 0, h); r.rotation.y = Math.PI / 4;
  mesh(new THREE.BoxGeometry(1.1, 1.9, 0.1), '#6b4327', 0, 0.95, 2.03, h);
  for (const s of [-1.6, 1.6]) mesh(new THREE.BoxGeometry(0.9, 0.8, 0.1), mat('#ffe9a0', { emissive: '#ffcc55', emissiveIntensity: 0.6 }), s, 1.7, 2.03, h);
  g.add(h);
}

function torii(g, x, z) {
  const t = new THREE.Group(); t.position.set(x, groundHeight(x, z) - 0.1, z);
  for (const s of [-3, 3]) mesh(new THREE.CylinderGeometry(0.35, 0.4, 6, 10), '#d63a2f', s, 3, 0, t);
  mesh(new THREE.BoxGeometry(9, 0.6, 0.9), '#2a2a2a', 0, 6.3, 0, t);
  mesh(new THREE.BoxGeometry(8, 0.5, 0.7), '#d63a2f', 0, 5.7, 0, t);
  mesh(new THREE.BoxGeometry(7, 0.4, 0.5), '#d63a2f', 0, 4.6, 0, t);
  g.add(t);
}

export function label(text, size = 32) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  const font = `bold ${size}px system-ui, sans-serif`;
  x.font = font; c.width = x.measureText(text).width + 24; c.height = size * 1.5;
  x.font = font; x.textBaseline = 'middle'; x.textAlign = 'center';
  x.lineWidth = 6; x.strokeStyle = '#000b'; x.fillStyle = '#fff';
  x.strokeText(text, c.width / 2, c.height / 2); x.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  s.scale.set(c.width / 90, c.height / 90, 1);
  return s;
}
