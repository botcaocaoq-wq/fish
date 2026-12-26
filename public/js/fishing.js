// Minigame giữ cá trong thanh (kiểu Fisch)
export function createMinigame(done) {
  const $ = (s) => document.querySelector(s);
  const box = $('#mini'), bar = $('#miniBar'), fish = $('#miniFish'), prog = $('#miniProg');
  let g = null, hold = false;
  addEventListener('pointerdown', (e) => { if (g && !e.target.closest('button,#panel')) hold = true; });
  addEventListener('pointerup', () => { hold = false; });
  addEventListener('pointercancel', () => { hold = false; });

  return {
    get active() { return !!g; },
    start({ difficulty, control, speed }, color) {
      g = {
        size: Math.min(0.55, Math.max(0.14, (0.34 - difficulty * 0.018) * control)),
        y: 0, v: 0, fy: 0.3, target: 0.5, wait: 0, p: 0.3, difficulty, speed, age: 0,
      };
      box.style.setProperty('--bar', color);
      box.hidden = false;
    },
    stop() { g = null; hold = false; box.hidden = true; },
    update(dt, space) {
      if (!g) return;
      g.age += dt;
      // thanh: giữ thì bay lên, thả thì rơi, chạm đáy nảy nhẹ
      g.v += (hold || space ? 2.6 : -2.2) * dt;
      g.v *= 1 - dt * 1.2;
      g.y += g.v * dt;
      if (g.y < 0) { g.y = 0; g.v = Math.abs(g.v) > 0.25 ? -g.v * 0.35 : 0; }
      if (g.y > 1 - g.size) { g.y = 1 - g.size; g.v = 0; }
      // cá bơi
      g.wait -= dt;
      if (g.wait <= 0) {
        g.target = Math.random() * 0.92;
        g.wait = Math.max(0.35, 2 - g.difficulty * 0.16) * (0.6 + Math.random() * 0.8);
      }
      g.fy += (g.target - g.fy) * Math.min(1, dt * (0.9 + g.difficulty * 0.32));
      const fishCenter = g.fy + 0.04;
      const inside = fishCenter >= g.y && fishCenter <= g.y + g.size;
      // 1.5 giây đầu không tụt để người chơi kịp phản ứng
      g.p += dt * (inside ? 0.17 * g.speed : g.age < 1.5 ? 0 : -(0.1 + g.difficulty * 0.008));
      bar.style.height = g.size * 100 + '%';
      bar.style.bottom = g.y * 100 + '%';
      fish.style.bottom = g.fy * 92 + '%';
      prog.style.height = Math.min(1, Math.max(0, g.p)) * 100 + '%';
      bar.style.opacity = inside ? 1 : 0.55;
      if (g.p >= 1 || g.p <= 0) { const ok = g.p >= 1; this.stop(); done(ok); }
    },
  };
}
