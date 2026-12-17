/* ==========================================================================
   THE DOCK — scene, light, fish behaviour and a physically-simulated line.
   ========================================================================== */
(function () {
  'use strict';
  const SITE = window.SITE, FISH = window.Fish, UI = window.UI;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeIO = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const hyp = Math.hypot;
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const css = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);

  // ------------------------------------------------------------- palettes
  // Two moods only. Desaturated, with the light low on the horizon.
  const PALS = {
    dusk: { skyTop: '#161a24', skyMid: '#3b3b4c', skyLow: '#8d7479', horizon: '#d6ab96', sun: '#f2d8c4', hills2: '#6b6170', hills: '#3d3945', waterTop: '#5c5462', waterMid: '#22232d', waterDeep: '#0a0b10', ink: '#0c0d11', rim: '#e4b9a1', fish: '#121318', line: '#e9ddd0', mist: '#cfa898', stars: 0.5, mistA: 0.06, sunX: 0.72, sunY: -0.006, sunR: 1, glow: 0.45 },
    dawn: { skyTop: '#1f283a', skyMid: '#5c6679', skyLow: '#a9a6a8', horizon: '#e9dac6', sun: '#fbf1e2', hills2: '#868a97', hills: '#4b505d', waterTop: '#7a8190', waterMid: '#283040', waterDeep: '#0b0f16', ink: '#0e1117', rim: '#efe2cd', fish: '#141821', line: '#eef0ee', mist: '#e6e2db', stars: 0.12, mistA: 0.3, sunX: 0.78, sunY: -0.05, sunR: 0.85, glow: 0.32 }
  };
  const CK = ['skyTop', 'skyMid', 'skyLow', 'horizon', 'sun', 'hills2', 'hills', 'waterTop', 'waterMid', 'waterDeep', 'ink', 'rim', 'fish', 'line', 'mist'];
  const NK = ['stars', 'mistA', 'sunX', 'sunY', 'sunR', 'glow'];
  for (const k in PALS) for (const c of CK) PALS[k][c] = hex(PALS[k][c]);
  function palette(m) { const a = PALS.dusk, b = PALS.dawn, o = {}; for (const c of CK) o[c] = mix(a[c], b[c], m); for (const n of NK) o[n] = lerp(a[n], b[n], m); return o; }
  const PORTRAIT = { fill: '#d8d1c5', fin: 'rgba(216,209,197,0.55)', rim: '#fff8ee', eye: '#15171d', pattern: 'rgba(20,22,28,0.22)' };

  // --------------------------------------------------------------- canvas
  const cv = document.getElementById('scene');
  const ctx = cv.getContext('2d');
  const inkC = document.createElement('canvas'), inkX = inkC.getContext('2d');
  const rimC = document.createElement('canvas'), rimX = rimC.getContext('2d');
  let W = 0, H = 0, DPR = 1, U = 1, WL = 0, DOCK_END = 0, DECK = 0, FX = 0, IDLE_X = 0;

  const S = { t: 0, m: 0, mT: 0, pal: null, sun: { x: 0, y: 0, r: 10 } };
  const hour = new Date().getHours();
  S.m = S.mT = hour >= 3 && hour < 12 ? 1 : 0;

  // ---------------------------------------------------------------- world
  let hills = [], hills2 = [], stars = [], reeds = [], weeds = [], motes = [], clouds = [], posts = [];
  const drops = [], ripples = [], bubbles = [];
  let birds = null, nextBirds = 8;
  const cat = { flick: 0 };
  const fish = [];

  // ------------------------------------------------------------- the line
  // A verlet rope pinned to the rod tip. Segments only resist stretching,
  // so the line goes slack, sags, pays out and snaps taut like the real thing.
  const N = 34;
  const R = Array.from({ length: N }, () => ({ x: 0, y: 0, ox: 0, oy: 0 }));
  const PHI_REST = -0.72, PHI_BACK = -2.5, PHI_FWD = -0.5;
  const G = { state: 'idle', st: 0, f: null, phi: PHI_REST, lag: 0, bend: 0.05, lineLen: 100, hookDepth: 46, dip: 0,
    endPinned: false, endFish: false, proj: null, castX: 0, targetDepth: 0, stamina: 1, tension: 0, run: null, runT: 0,
    nextTick: 0, queued: null, panelShown: false, recast: false, released: false, phi0: 0, len0: 0, hd0: 0, floatIdx: N - 1, fresh: false, wasUnder: true };

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    for (const c of [cv, inkC, rimC]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const portrait = W < H;
    U = portrait ? clamp(W / 700, 0.5, 0.75) : clamp(Math.min(W / 1400, H / 860), 0.5, 1.2);
    WL = Math.round(H * (portrait ? 0.4 : 0.5));
    DOCK_END = Math.round(portrait ? W * 0.5 : clamp(W * 0.3, 260, 520));
    DECK = WL - 16 * U;
    FX = DOCK_END - 70 * U;
    IDLE_X = Math.min(W - 60 * U, DOCK_END + (portrait ? 90 : 180) * U);
    genScenery();
    for (const f of fish) { f.L = f.sp.len * U * (portrait ? 0.78 : 0.86); f.x = clamp(f.x, 30, W - 30); f.y = clamp(f.y, WL + 30 * U, H - 30 * U); }
    if (G.state === 'idle') ropeReset(rodGeom().tip, { x: IDLE_X, y: WL }, 1.1);
  }

  function genScenery() {
    const r = mulberry(11);
    hills = []; hills2 = [];
    const n = 90;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = u * W;
      const env = 1 - 0.9 * smooth(0.42, 0.8, u);
      const h = (0.018 + 0.016 * (1 - Math.abs(Math.sin(u * 5.3 + 1.3))) + 0.004 * Math.sin(u * 31)) * H * env;
      hills.push([x, WL - h]);
      const env2 = 1 - 0.95 * smooth(0.3, 0.72, u);
      const h2 = (0.035 + 0.03 * (1 - Math.abs(Math.sin(u * 3.1 + 0.5))) + 0.004 * Math.sin(u * 19)) * H * env2;
      hills2.push([x, WL - h2]);
    }
    stars = Array.from({ length: 70 }, () => ({ x: r() * W, y: Math.pow(r(), 1.7) * WL * 0.62, a: 0.3 + r() * 0.7, ph: r() * TAU }));
    clouds = Array.from({ length: 3 }, (_, i) => ({ x: r() * W, y: WL * (0.16 + i * 0.09 + r() * 0.05), w: (160 + r() * 260) * U, h: (2.5 + r() * 3) * U, sp: (2 + r() * 3) * U }));
    reeds = [];
    for (let i = 0; i < 16; i++) reeds.push({ x: W - (8 + r() * 110) * U, h: (22 + r() * 54) * U, lean: (r() - 0.3) * 0.35, ph: r() * TAU, head: r() < 0.35 });
    weeds = Array.from({ length: 9 }, () => ({ x: r() * W, h: (40 + r() * 120) * U, ph: r() * TAU }));
    motes = Array.from({ length: 40 }, () => ({ x: r() * W, y: WL + r() * (H - WL), ph: r() * TAU, s: 0.6 + r() }));
    posts = [];
    for (let x = DOCK_END - 9 * U; x > -10; x -= 66 * U) posts.push(x);
  }

  // ------------------------------------------------------------------ fish
  function buildFish() {
    const order = [['koi', 'about'], ['salmon', 'experience'], ['pike', 'projects'], ['catfish', 'readings'], ['perch', 'contact']];
    for (const [key, sec] of order) {
      if (!SITE[sec]) continue;
      const sp = FISH.SPECIES[key];
      fish.push({ key, sp, L: sp.len, x: 0, y: 0, vx: 0, vy: 0, facing: 1, s: 1, phase: rand(0, TAU), amp: 1, rot: 0, curl: 0,
        state: 'swim', target: null, retarget: 0, hover: false, flee: 0, flopT: 1, flopE: 0, side: 1, spin: 0, wob: rand(0, TAU) });
    }
  }
  const zoneY = (z) => WL + 44 * U + z * (H - WL - 100 * U);
  function placeFish() {
    const n = fish.length;
    fish.forEach((f, i) => {
      f.x = (W * 0.12) + (W * 0.76) * ((i + 0.5) / n) + rand(-30, 30);
      f.y = zoneY(rand(f.sp.zone[0], f.sp.zone[1]));
      f.facing = f.s = Math.random() < 0.5 ? -1 : 1;
      f.vx = f.facing * f.sp.speed * U * 0.5;
    });
  }
  const mouth = (f) => { const sx = Math.sign(f.s || 1) * Math.max(0.06, Math.abs(f.s)); return { x: f.x + Math.cos(f.rot) * sx * f.L / 2, y: f.y + Math.sin(f.rot) * sx * f.L / 2 }; };

  function steer(f, tx, ty, spd, dt, k) {
    const dx = tx - f.x, dy = ty - f.y, d = hyp(dx, dy) || 1;
    const s = Math.min(spd, d * 1.6);
    f.vx += (dx / d * s - f.vx) * dt * (k || 0.9);
    f.vy += (dy / d * s * 0.55 - f.vy) * dt * (k || 0.9);
    return d;
  }

  function orient(f, dt, lockFacing) {
    if (!lockFacing) { if (f.vx > 3 * U) f.facing = 1; else if (f.vx < -3 * U) f.facing = -1; }
    f.s += clamp(f.facing - f.s, -dt * 2.4, dt * 2.4);
    const sp = hyp(f.vx, f.vy);
    f.phase += dt * (2.2 + sp / f.L * 10);
    f.amp = lerp(f.amp, 0.45 + clamp(sp / (f.sp.speed * U), 0, 3) * 0.55, dt * 3);
    const pitch = clamp(Math.atan2(f.vy, Math.abs(f.vx) + 12 * U), -0.42, 0.42);
    f.rot = lerp(f.rot, pitch * Math.sign(f.s || 1), dt * 4);
  }

  function updateFish(f, dt) {
    if (f.state === 'swim') {
      f.retarget -= dt;
      if (!f.target || f.retarget < 0 || hyp(f.target.x - f.x, f.target.y - f.y) < 24 * U) {
        f.target = { x: rand(f.L, W - f.L), y: zoneY(rand(f.sp.zone[0], f.sp.zone[1])) };
        f.retarget = rand(6, 14);
      }
      const spd = f.sp.speed * U * (f.hover ? 0.1 : 1) * (f.flee > 0 ? 3 : 1);
      f.flee = Math.max(0, f.flee - dt);
      steer(f, f.target.x, f.target.y, spd, dt, f.hover ? 3 : 0.8);
      f.x += f.vx * dt; f.y += f.vy * dt + Math.sin(S.t * 0.8 + f.wob) * 2 * U * dt;
      f.y = clamp(f.y, WL + 26 * U, H - 26 * U);
      f.curl = lerp(f.curl, 0, dt * 4);
      orient(f, dt);
      if (Math.random() < dt * (f.hover ? 1.5 : 0.05)) { const m = mouth(f); bubble(m.x, m.y - 2); }
    } else if (f.state === 'lured') {
      const hx = G.castX, hy = WL + G.hookDepth;
      const tx = hx - f.side * f.L / 2;
      const d = steer(f, tx, hy, f.sp.speed * U * (G.state === 'wait' ? 0.85 : 0.45), dt, 1.4);
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.facing = f.side;
      orient(f, dt, true);
      if (G.state === 'wait' && d < 5 * U) setState('nibble');
    } else if (f.state === 'nibble') {
      const hx = G.castX, hy = WL + G.hookDepth;
      const surge = Math.sin(G.st * 11) > 0.55 ? 3 * U : -2 * U;
      const tx = hx - f.side * (f.L / 2 - surge);
      f.vx = (tx - f.x) * 6; f.vy = (hy - f.y) * 6;
      f.x += f.vx * dt; f.y += f.vy * dt;
      orient(f, dt, true);
    } else if (f.state === 'drop') {
      f.vy += 900 * U * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.spin * dt;
      f.curl = Math.sin(S.t * 12) * 0.4;
      f.phase += dt * 10;
      if (f.y > WL) {
        splash(f.x, 16, 0.8); ripple(f.x, 60 * U); ripple(f.x + 10 * U, 40 * U);
        f.state = 'swim'; f.flee = 2.2; f.curl = 0;
        f.vy = 60 * U; f.vx = (f.vx >= 0 ? 1 : -1) * f.sp.speed * U * 2;
        f.facing = f.vx > 0 ? 1 : -1; f.s = f.facing * 0.3;
        let a = ((f.rot % TAU) + TAU) % TAU; if (a > Math.PI) a -= TAU;
        f.rot = clamp(a, -0.5, 0.5);
        f.target = { x: clamp(f.x + f.facing * 300 * U, f.L, W - f.L), y: zoneY(f.sp.zone[1]) };
        f.retarget = 4;
        for (let i = 0; i < 8; i++) bubble(f.x + rand(-10, 10) * U, f.y + rand(0, 20) * U);
      }
    }
    // 'hooked' and 'air' are driven by the fishing state machine
  }

  function drawFish(g, f, pal, inAir) {
    const depth = clamp((f.y - WL) / (H - WL), 0, 1);
    const fill = inAir ? pal.fish : mix(pal.fish, pal.waterMid, 0.08 + depth * 0.3);
    const sx = Math.sign(f.s || 1) * Math.max(0.06, Math.abs(f.s));
    g.save();
    g.translate(f.x, f.y);
    g.rotate(f.rot);
    g.scale(sx, 1);
    FISH.draw(g, f.sp, f.L, {
      phase: f.phase, amp: f.amp, curl: f.curl,
      fill: css(fill), finFill: css(fill, 0.78),
      rim: css(pal.rim), rimA: inAir ? 0.85 : (0.22 + 0.45 * (1 - depth)) * (f.hover ? 1.8 : 1),
      eye: css(pal.rim, inAir ? 0.9 : 0.55), patternCol: css(pal.rim, inAir ? 0.07 : 0.025)
    });
    g.restore();
  }

  function hitFish(f, p) {
    const dx = p.x - f.x, dy = p.y - f.y, c = Math.cos(-f.rot), s = Math.sin(-f.rot);
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    return Math.abs(lx) < f.L * 0.62 + 10 && Math.abs(ly) < f.L * 0.17 + 12;
  }

  // ------------------------------------------------------------- rope
  function ropeReset(a, b, slack) {
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t) + Math.sin(t * Math.PI) * 10 * U;
      R[i].x = R[i].ox = x; R[i].y = R[i].oy = y;
    }
    G.lineLen = hyp(b.x - a.x, b.y - a.y) * (slack || 1.1);
  }
  const ropeLength = () => { let s = 0; for (let i = 1; i < N; i++) s += hyp(R[i].x - R[i - 1].x, R[i].y - R[i - 1].y); return s; };

  function ropeStep(dt, tip) {
    const sub = 3, h = dt / sub, seg = G.lineLen / (N - 1);
    const endW = G.endFish ? 0.08 : 0.35;
    for (let s = 0; s < sub; s++) {
      R[0].x = R[0].ox = tip.x; R[0].y = R[0].oy = tip.y;
      for (let i = 1; i < N; i++) {
        const p = R[i];
        if (i === N - 1 && G.endPinned) continue;
        const under = p.y > WL;
        const damp = under ? 0.9 : 0.988;
        const gr = (under ? 90 : 900) * U * (i === N - 1 && G.endFish ? 1.4 : 1);
        const vx = (p.x - p.ox) * damp, vy = (p.y - p.oy) * damp;
        p.ox = p.x; p.oy = p.y;
        p.x += vx; p.y += vy + gr * h * h;
      }
      const e = R[N - 1];
      if (!G.endPinned && !G.endFish && e.y > WL - 1.5 * U) {
        e.y += (WL - 1.5 * U + G.dip - e.y) * 0.4;
        e.ox = lerp(e.ox, e.x, 0.2);
        e.oy = e.y;
      }
      for (let it = 0; it < 12; it++) {
        for (let i = 0; i < N - 1; i++) {
          const a = R[i], b = R[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy);
          if (d <= seg || d === 0) continue;
          const wa = i === 0 ? 0 : 1;
          const wb = i + 1 === N - 1 ? (G.endPinned ? 0 : endW) : 1;
          const sum = wa + wb; if (!sum) continue;
          const diff = (d - seg) / d;
          a.x += dx * diff * (wa / sum); a.y += dy * diff * (wa / sum);
          b.x -= dx * diff * (wb / sum); b.y -= dy * diff * (wb / sum);
        }
      }
    }
  }

  // -------------------------------------------------------------- rod
  function rodGeom() {
    const lift = 16 * U * clamp((-G.phi - 0.9) / 1.4, 0, 1);
    const B = { x: FX + 10 * U, y: DECK - 54 * U - lift };
    const dx = Math.cos(G.phi), dy = Math.sin(G.phi), RL = 150 * U;
    let tx = B.x + dx * RL, ty = B.y + dy * RL;
    if (G.bend > 0.01) {
      const q = R[3];
      const px = q.x - tx, py = q.y - ty, m = hyp(px, py) || 1;
      tx += px / m * G.bend * RL * 0.32; ty += py / m * G.bend * RL * 0.32;
    }
    tx += -dy * G.lag * RL * 0.25; ty += dx * G.lag * RL * 0.25;
    const vx = tx - B.x, vy = ty - B.y, m = hyp(vx, vy) || 1, L2 = RL * (1 - 0.07 * G.bend);
    const tip = { x: B.x + vx / m * L2, y: B.y + vy / m * L2 };
    return { B, tip, ctrl: { x: B.x + dx * RL * 0.5, y: B.y + dy * RL * 0.5 }, dir: { x: dx, y: dy }, hand: { x: B.x + dx * 22 * U, y: B.y + dy * 22 * U } };
  }

  // ---------------------------------------------------------- fishing
  function setState(s) { G.state = s; G.st = 0; enter(s); }
  function enter(s) {
    const f = G.f;
    switch (s) {
      case 'reelin': G.len0 = G.lineLen; G.phi0 = G.phi; G.hd0 = G.hookDepth; UI.hint(''); break;
      case 'back': G.phi0 = G.phi; break;
      case 'forward': G.released = false; break;
      case 'sink': f.state = 'lured'; f.side = f.x < G.castX ? 1 : -1; break;
      case 'nibble': f.state = 'nibble'; break;
      case 'take': f.state = 'hooked'; f.facing = 1; f.vx = 30 * U; break;
      case 'strike':
        G.phi0 = G.phi;
        G.floatIdx = Math.max(2, N - 1 - Math.round(G.hookDepth / (G.lineLen / (N - 1))));
        G.endPinned = true; G.dip = 0;
        G.lineLen = hyp(R[0].x - mouth(f).x, R[0].y - mouth(f).y) * 1.02;
        G.stamina = 1; G.tension = 0.6; G.runT = 0;
        break;
      case 'lift': G.phi0 = G.phi; G.len0 = G.lineLen; G.endPinned = false; G.endFish = true; G.wasUnder = true; f.state = 'air'; break;
      case 'show': G.panelShown = false; G.fresh = UI.markCaught(f.key); break;
      case 'unhook':
        f.state = 'drop'; f.spin = rand(-3, 3); f.vx = rand(-40, 60) * U; f.vy = -rand(30, 90) * U;
        G.endFish = false; G.phi0 = G.phi; G.recast = true;
        break;
      case 'idle': G.f = null; G.recast = false; G.endPinned = false; G.endFish = false; afterHint(); break;
    }
  }

  function startCatch(f) {
    if (G.state !== 'idle') { UI.say('One at a time.', 1600); return; }
    if (f.state !== 'swim') return;
   
    G.f = f; f.hover = false; UI.tip(null);
    G.castX = clamp(f.x + f.facing * f.L * 0.9, DOCK_END + 110 * U, W - 60 * U);
    G.targetDepth = clamp(f.y - WL, 40 * U, H - WL - 60 * U);
    setState('reelin');
  }

  function launch(tx, T) {
    const e = R[N - 1], g = 900 * U;
    G.proj = { x: e.x, y: e.y, vx: (tx - e.x) / T, vy: (WL - e.y - 0.5 * g * T * T) / T };
    G.endPinned = true;
   
  }

  function land() {
    const e = R[N - 1];
    e.x = G.proj.x; e.y = WL; e.ox = e.x - G.proj.vx * 0.004; e.oy = e.y;
    G.proj = null; G.endPinned = false;
    G.lineLen = ropeLength() * 1.02;
    splash(e.x, 7, 0.45); ripple(e.x, 34 * U);
    if (G.recast) setState('idle'); else setState('sink');
  }

  function updateGame(dt) {
    G.st += dt;
    const st = G.st, f = G.f;
    const phiPrev = G.phi;
    switch (G.state) {
      case 'idle':
        G.phi = lerp(G.phi, PHI_REST + Math.sin(S.t * 0.55) * 0.015, dt * 2.5);
        G.bend = lerp(G.bend, 0.05, dt * 3);
        G.hookDepth = lerp(G.hookDepth, 46 * U, dt);
        G.dip = lerp(G.dip, 0, dt * 6);
        if (Math.random() < dt * 0.15) ripple(R[N - 1].x, 22 * U);
        if (G.queued) {
          const q = fish.find((k) => k.key === G.queued);
          G.queued = null;
          if (q && q.state === 'swim') startCatch(q);
        }
        break;
      case 'reelin': {
        const k = clamp(st / 0.8, 0, 1);
        G.lineLen = lerp(G.len0, 36 * U, easeIO(k));
        G.phi = lerp(G.phi0, PHI_REST - 0.3, easeIO(k));
        G.hookDepth = lerp(G.hd0, 12 * U, k);
        if (k >= 1) setState('back');
        break;
      }
      case 'back': {
        const k = clamp(st / 0.55, 0, 1);
        G.phi = lerp(G.phi0, PHI_BACK, easeIO(k));
        if (k >= 1) setState('forward');
        break;
      }
      case 'forward': {
        const k = clamp(st / 0.24, 0, 1);
        G.phi = lerp(PHI_BACK, PHI_FWD, 1 - Math.pow(1 - k, 2));
        if (!G.released && k > 0.45) { G.released = true; launch(G.castX, clamp(0.7 + (G.castX - FX) / W * 0.6, 0.75, 1.15)); }
        if (k >= 1) setState('flight');
        break;
      }
      case 'flight':
        G.phi = lerp(G.phi, PHI_FWD - 0.18, dt * 3);
        if (!G.proj && st > 0.1) setState(G.recast ? 'idle' : 'sink');
        break;
      case 'sink': {
        const k = clamp(st / 1.1, 0, 1);
        G.hookDepth = lerp(12 * U, G.targetDepth, easeOut(k));
        G.phi = lerp(G.phi, PHI_REST - 0.05, dt * 2);
        if (k >= 1) setState('wait');
        break;
      }
      case 'wait':
        G.phi = lerp(G.phi, PHI_REST, dt * 2);
        if (st > 5) { f.x = lerp(f.x, G.castX - f.side * f.L / 2, dt * 2); f.y = lerp(f.y, WL + G.hookDepth, dt * 2); }
        break;
      case 'nibble':
        G.dip = ((st > 0.3 && st < 0.42) || (st > 0.85 && st < 0.95) || (st > 1.25 && st < 1.32)) ? 4 * U : 0;
        if (G.dip && Math.random() < 0.3) ripple(R[N - 1].x, 16 * U);
        if (st > 1.35) setState('take');
        break;
      case 'take': {
        const k = clamp(st / 0.35, 0, 1);
        G.dip = 16 * U * k;
        f.vx = lerp(f.vx, 70 * U, dt * 4); f.x += f.vx * dt; f.y += 10 * U * dt;
        orient(f, dt);
        if (k >= 1) { ripple(R[N - 1].x, 40 * U); setState('strike'); }
        break;
      }
      case 'strike': {
        const k = clamp(st / 0.2, 0, 1);
        G.phi = lerp(G.phi0, -1.4, easeOut(k));
        G.bend = lerp(G.bend, 0.8, k);
        fightMove(dt, 0.6);
        if (k >= 1) setState('fight');
        break;
      }
      case 'fight': {
        G.stamina = Math.max(0, G.stamina - dt / 3.2);
        fightMove(dt, G.stamina);
        const reel = (26 + 150 * (1 - G.stamina)) * U * (1 - G.tension * 0.65);
        G.lineLen = Math.max(G.lineLen - reel * dt, (WL - rodGeom().tip.y) + 26 * U);
        G.phi = -1.36 - G.tension * 0.12 + Math.sin(st * 14) * 0.015 * G.tension;
        G.bend = lerp(G.bend, 0.22 + G.tension * 0.75, dt * 8);
        const m = mouth(f), tip = rodGeom().tip;
        if ((G.stamina < 0.15 && hyp(m.x - tip.x, m.y - tip.y) < (WL - tip.y) + 70 * U) || st > 5.5) setState('lift');
        break;
      }
      case 'lift': {
        const k = clamp(st / 1.15, 0, 1);
        G.phi = lerp(G.phi0, -1.12, easeOut(k));
        G.lineLen = lerp(G.len0, 34 * U, easeIO(k));
        G.bend = lerp(G.bend, 0.45, dt * 4);
        hangFish(dt);
        const under = f.y > WL;
        if (G.wasUnder && !under) { splash(f.x, 26, 1); ripple(f.x, 70 * U); ripple(f.x - 12 * U, 46 * U); }
        G.wasUnder = under;
        if ((k >= 1 && !under) || st > 3) setState('show');
        break;
      }
      case 'show':
        G.phi = -1.12 + Math.sin(S.t * 0.8) * 0.02;
        G.bend = lerp(G.bend, 0.32, dt * 3);
        hangFish(dt);
        if (!G.panelShown && st > 0.6) {
          G.panelShown = true;
         
          UI.openPanel(f.key, { fresh: G.fresh, when: S.mT > 0.5 ? 'dawn' : 'dusk', colors: PORTRAIT });
          UI.say(pick(['There she is.', 'A good one.', 'Well, look at that.', 'Worth the wait.', 'Steady… there.']), 2600);
        }
        break;
      case 'unhook': {
        const k = clamp(st / 0.6, 0, 1);
        G.phi = lerp(G.phi0, -1.15, easeIO(k));
        G.bend = lerp(G.bend, 0.05, dt * 4);
        if (k >= 1) setState('recastBack');
        break;
      }
      case 'recastBack': {
        const k = clamp(st / 0.35, 0, 1);
        G.phi = lerp(-1.15, -1.9, easeIO(k));
        if (k >= 1) setState('recastFwd');
        break;
      }
      case 'recastFwd': {
        const k = clamp(st / 0.28, 0, 1);
        G.phi = lerp(-1.9, PHI_REST, easeOut(k));
        if (!G.proj && k > 0.4) launch(IDLE_X, 0.8);
        if (k >= 1) setState('flight');
        break;
      }
    }
    G.lag = lerp(G.lag, clamp(-(G.phi - phiPrev) / Math.max(dt, 0.001) * 0.045, -0.5, 0.5), dt * 14);

    if (G.proj) {
      const p = G.proj;
      p.vy += 900 * U * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const e = R[N - 1]; e.x = e.ox = p.x; e.y = e.oy = p.y;
      const tip = rodGeom().tip;
      G.lineLen = Math.max(G.lineLen, hyp(p.x - tip.x, p.y - tip.y) * 1.04 + 6 * U);
      if (p.vy > 0 && p.y >= WL) land();
    }
    if (G.endPinned && f && f.state === 'hooked' && (G.state === 'strike' || G.state === 'fight')) {
      const m = mouth(f), e = R[N - 1];
      e.x = e.ox = m.x; e.y = e.oy = m.y;
    }
    ropeStep(dt, rodGeom().tip);
  }

  function fightMove(dt, stamina) {
    const f = G.f;
    G.runT -= dt;
    if (G.runT <= 0 || !G.run) {
      G.runT = rand(0.45, 1.0);
      const away = Math.random() < 0.75 ? 0 : Math.PI;
      G.run = { ang: away + rand(-0.8, 0.8) + 0.25, power: rand(0.6, 1) };
      if (Math.random() < 0.6) bubble(f.x, f.y);
    }
    const spd = (70 + 150 * G.run.power) * U * (0.3 + 0.7 * stamina);
    const dvx = Math.cos(G.run.ang) * spd;
    const dvy = Math.sin(G.run.ang) * spd * 0.6 - (1 - stamina) * 50 * U; // a tiring fish comes up
    f.vx += (dvx - f.vx) * dt * 4; f.vy += (dvy - f.vy) * dt * 4;
    f.x += f.vx * dt; f.y += f.vy * dt;
    f.y = clamp(f.y, WL + 10 * U + f.L * 0.08, H - 26 * U);
    f.x = clamp(f.x, 20, W - 20);
    orient(f, dt);
    f.amp = 1.8; f.phase += dt * 8;
    const tip = rodGeom().tip;
    const m = mouth(f), dx = m.x - tip.x, dy = m.y - tip.y, d = hyp(dx, dy);
    let raw = 0.3;
    if (d > G.lineLen) {
      const over = d - G.lineLen;
      raw = clamp(0.45 + over / (10 * U), 0, 1);
      f.x -= dx / d * over; f.y -= dy / d * over;
      const along = (f.vx * dx + f.vy * dy) / d;
      if (along > 0) { f.vx -= dx / d * along * 0.85; f.vy -= dy / d * along * 0.85; }
    }
    G.tension = lerp(G.tension, raw * (0.5 + 0.5 * stamina) + 0.15, dt * 6);
    if (f.y < WL + 40 * U && Math.random() < dt * 5) { splash(f.x, 3, 0.35); ripple(f.x, 26 * U); }
    if (Math.random() < dt * 4) { const c = lineCrossing(); if (c != null) ripple(c, 14 * U); }
  }

  function hangFish(dt) {
    const f = G.f, e = R[N - 1], q = R[N - 2];
    let dx = q.x - e.x, dy = q.y - e.y; const m = hyp(dx, dy) || 1; dx /= m; dy /= m;
    f.rot = Math.atan2(dy, dx); f.s = 1; f.facing = 1;
    f.x = e.x - dx * f.L / 2; f.y = e.y - dy * f.L / 2;
    f.flopT -= dt;
    if (f.flopT < 0) { f.flopT = rand(0.7, 2.2); f.flopE = 1; e.ox += rand(-3, 3) * U; }
    f.flopE = Math.max(0, f.flopE - dt * 1.4);
    f.curl = Math.sin(S.t * 15) * 0.5 * f.flopE + Math.sin(S.t * 1.7) * 0.06;
    f.phase += dt * (3 + 14 * f.flopE); f.amp = 0.6 + f.flopE;
    if (f.y < WL && Math.random() < dt * (G.state === 'lift' ? 14 : 2.5)) {
      const k = rand(0.5, 1);
      drops.push({ x: e.x - dx * f.L * k, y: e.y - dy * f.L * k, vx: rand(-8, 8) * U, vy: 0, r: rand(0.8, 1.6) * U, life: 2 });
    }
  }

    function lineCrossing() { for (let i = 1; i < N; i++) if (R[i - 1].y <= WL && R[i].y > WL) return R[i].x; return null; }

  // ----------------------------------------------------------- effects
  function splash(x, n, p) { for (let i = 0; i < n; i++) drops.push({ x: x + rand(-6, 6) * U, y: WL - 1, vx: rand(-60, 60) * U * p, vy: -rand(120, 300) * U * p, r: rand(0.8, 2) * U, life: 2 }); }
  function ripple(x, max) { ripples.push({ x, r: 2 * U, max: max || 30 * U }); }
  function bubble(x, y) { if (bubbles.length < 40) bubbles.push({ x, y, r: rand(0.8, 2.2) * U, ph: rand(0, TAU) }); }
  function updateEffects(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.vy += 900 * U * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
      if (d.vy > 0 && d.y > WL) { if (Math.random() < 0.25) ripple(d.x, rand(6, 14) * U); drops.splice(i, 1); }
      else if (d.life <= 0) drops.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += dt * 26 * U; if (r.r > r.max) ripples.splice(i, 1); }
    for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.y -= (14 + b.r * 6) * U * dt; b.ph += dt * 3; if (b.y < WL + 2) { bubbles.splice(i, 1); if (Math.random() < 0.4) ripple(b.x, 10 * U); } }
    for (const c of clouds) { c.x += c.sp * dt; if (c.x - c.w > W) c.x = -c.w; }
    for (const m of motes) { m.y -= 3 * U * dt * m.s; m.x += Math.sin(S.t * 0.3 + m.ph) * 2 * U * dt; if (m.y < WL + 4) { m.y = H; m.x = rand(0, W); } }
    nextBirds -= dt;
    if (!birds && nextBirds < 0) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      birds = { x: dir > 0 ? -40 : W + 40, y: rand(0.15, 0.4) * WL, dir, list: Array.from({ length: 2 + (Math.random() * 2 | 0) }, (_, i) => ({ dx: -i * 18 * U * dir, dy: (i % 2 ? 1 : -1) * i * 6 * U, ph: rand(0, TAU) })) };
      nextBirds = rand(25, 45);
    }
    if (birds) { birds.x += birds.dir * 26 * U * dt; if (birds.x < -120 || birds.x > W + 120) birds = null; }
    cat.flick = Math.max(0, cat.flick - dt);
  }

  // ------------------------------------------------------------ drawing
  function drawSky(g, p, t) {
    const sky = g.createLinearGradient(0, 0, 0, WL);
    sky.addColorStop(0, css(p.skyTop)); sky.addColorStop(0.5, css(p.skyMid)); sky.addColorStop(0.84, css(p.skyLow)); sky.addColorStop(1, css(p.horizon));
    g.fillStyle = sky; g.fillRect(0, 0, W, WL + 1);
    for (const s of stars) {
      const a = p.stars * s.a * (0.6 + 0.4 * Math.sin(t * 1.3 + s.ph)) * (1 - s.y / (WL * 0.62));
      if (a < 0.02) continue;
      g.fillStyle = `rgba(255,248,235,${a})`; g.fillRect(s.x, s.y, 1.2, 1.2);
    }
    const sx = W * p.sunX, sy = WL + p.sunY * H, sr = (10 + 0.028 * Math.min(W, H)) * p.sunR;
    const glow = g.createRadialGradient(sx, sy, 0, sx, sy, sr * 11);
    glow.addColorStop(0, css(p.sun, p.glow)); glow.addColorStop(0.25, css(p.sun, p.glow * 0.35)); glow.addColorStop(1, css(p.sun, 0));
    g.fillStyle = glow; g.fillRect(0, 0, W, WL);
    g.fillStyle = css(p.sun, 0.95); g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
    S.sun = { x: sx, y: sy, r: sr };
    for (const c of clouds) {
      g.fillStyle = css(mix(p.skyLow, p.horizon, 0.6), 0.22);
      g.beginPath(); g.ellipse(c.x, c.y, c.w / 2, c.h, 0, 0, TAU); g.fill();
      g.fillStyle = css(p.horizon, 0.16);
      g.beginPath(); g.ellipse(c.x + c.w * 0.08, c.y + c.h * 0.6, c.w * 0.36, c.h * 0.5, 0, 0, TAU); g.fill();
    }
    const ridge = (pts, col) => { g.fillStyle = css(col); g.beginPath(); g.moveTo(0, WL + 1); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(W, WL + 1); g.closePath(); g.fill(); };
    ridge(hills2, mix(p.hills2, p.horizon, 0.2));
    ridge(hills, p.hills);
    if (p.mistA > 0.01) {
      for (let i = 0; i < 3; i++) {
        const y = WL - (6 + i * 16) * U, hh = 26 * U;
        const mg = g.createLinearGradient(0, y - hh, 0, y + hh);
        mg.addColorStop(0, css(p.mist, 0)); mg.addColorStop(0.5, css(p.mist, p.mistA * (1 - i * 0.28))); mg.addColorStop(1, css(p.mist, 0));
        g.fillStyle = mg; g.fillRect(0, y - hh, W, hh * 2);
      }
    }
    if (birds) {
      g.strokeStyle = css(p.ink, 0.55); g.lineWidth = 1.2 * U; g.lineCap = 'round';
      for (const b of birds.list) {
        const x = birds.x + b.dx, y = birds.y + b.dy + Math.sin(t * 0.8 + b.ph) * 3 * U, w = 5 * U, f = Math.sin(t * 5 + b.ph) * 2.2 * U;
        g.beginPath(); g.moveTo(x - w, y - f); g.quadraticCurveTo(x - w * 0.4, y - f * 0.4 - 1.5 * U, x, y); g.quadraticCurveTo(x + w * 0.4, y - f * 0.4 - 1.5 * U, x + w, y - f); g.stroke();
      }
    }
  }

  function drawWater(g, p, t) {
    const wg = g.createLinearGradient(0, WL, 0, H);
    wg.addColorStop(0, css(p.waterTop)); wg.addColorStop(0.28, css(p.waterMid)); wg.addColorStop(1, css(p.waterDeep));
    g.fillStyle = wg; g.fillRect(0, WL, W, H - WL);
    const s = S.sun;
    for (let i = 0; i < 26; i++) {
      const y = WL + 2 + i * 3.2 * U + i * i * 0.35 * U;
      if (y > H) break;
      const w = s.r * (1.9 - i * 0.055) * (0.55 + 0.45 * Math.sin(t * 1.8 + i * 1.7));
      if (w <= 0) continue;
      g.fillStyle = css(p.sun, 0.34 * Math.pow(1 - i / 26, 1.6));
      g.fillRect(s.x - w / 2 + Math.sin(t * 1.1 + i * 0.9) * 4 * U, y, w, 1.3 * U);
    }
    g.save();
    g.globalCompositeOperation = 'screen';
    for (let i = 0; i < 3; i++) {
      const x0 = s.x - W * 0.12 - i * W * 0.17 + Math.sin(t * 0.15 + i * 2) * 20 * U;
      const len = (H - WL) * 0.9, sl = -len * 0.45;
      const lg = g.createLinearGradient(0, WL, 0, WL + len);
      lg.addColorStop(0, css(p.sun, 0.05 + 0.02 * Math.sin(t * 0.4 + i))); lg.addColorStop(1, css(p.sun, 0));
      g.fillStyle = lg;
      for (let f = 0; f < 4; f++) {
        const w0 = (28 + i * 12) * U * (1 - f * 0.22), w1 = (80 + i * 30) * U * (1 - f * 0.22);
        const o0 = ((28 + i * 12) * U - w0) / 2, o1 = ((80 + i * 30) * U - w1) / 2;
        g.globalAlpha = 0.4;
        g.beginPath(); g.moveTo(x0 + o0, WL); g.lineTo(x0 + o0 + w0, WL); g.lineTo(x0 + sl + o1 + w1, WL + len); g.lineTo(x0 + sl + o1, WL + len); g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
    }
    g.restore();
    g.strokeStyle = css(p.ink, 0.45); g.lineWidth = 1.6 * U; g.lineCap = 'round';
    for (const w of weeds) {
      g.beginPath(); g.moveTo(w.x, H + 2);
      const sw = Math.sin(t * 0.7 + w.ph) * 10 * U;
      g.bezierCurveTo(w.x + sw * 0.3, H - w.h * 0.35, w.x - sw * 0.4, H - w.h * 0.7, w.x + sw, H - w.h);
      g.stroke();
    }
    g.fillStyle = css(p.line, 0.12);
    for (const m of motes) g.fillRect(m.x, m.y, 1.2 * U, 1.2 * U);
    for (const x of posts) {
      const pg = g.createLinearGradient(0, WL, 0, WL + (H - WL) * 0.75);
      pg.addColorStop(0, css(p.ink, 0.9)); pg.addColorStop(1, css(p.ink, 0));
      g.fillStyle = pg; g.fillRect(x, WL, 5 * U, (H - WL) * 0.75);
    }
    g.strokeStyle = css(p.ink, 0.3); g.lineWidth = 1.4 * U;
    for (const r of reeds) { g.beginPath(); g.moveTo(r.x, WL); g.lineTo(r.x - r.lean * 10 * U, WL + r.h * 0.6); g.stroke(); }
  }

  function drawInk(g, p, t) {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = css(p.ink); g.strokeStyle = css(p.ink);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // dock
    g.fillRect(-2, DECK, DOCK_END + 2, 5 * U);
    for (const x of posts) g.fillRect(x, DECK + 5 * U, 5 * U, WL - DECK - 4 * U);
    g.fillRect(DOCK_END - 10 * U, DECK - 22 * U, 7 * U, 22 * U);
    g.beginPath(); g.ellipse(DOCK_END - 6.5 * U, DECK - 22 * U, 4.5 * U, 1.6 * U, 0, 0, TAU); g.fill();
    // reeds
    g.lineWidth = 1.6 * U;
    for (const r of reeds) {
      const sw = Math.sin(t * 0.9 + r.ph) * 3 * U;
      const tx = r.x + r.lean * r.h + sw, ty = WL - r.h;
      g.beginPath(); g.moveTo(r.x, WL + 1); g.quadraticCurveTo(r.x + r.lean * r.h * 0.2, WL - r.h * 0.6, tx, ty); g.stroke();
      if (r.head) { g.beginPath(); g.ellipse(tx - r.lean * 4 * U, ty + 6 * U, 1.9 * U, 5.5 * U, r.lean, 0, TAU); g.fill(); }
    }
    // cat
    const cx = FX - 46 * U, cy = DECK;
    const tail = Math.sin(t * (cat.flick > 0 ? 9 : 1.1)) * (cat.flick > 0 ? 6 : 3) * U;
    g.beginPath(); g.ellipse(cx, cy - 11 * U, 8.5 * U, 11 * U, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(cx + 1 * U, cy - 25 * U, 6.5 * U, 6 * U, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(cx - 4.5 * U, cy - 28 * U); g.lineTo(cx - 3.5 * U, cy - 36 * U); g.lineTo(cx + 0.5 * U, cy - 30 * U); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + 2.5 * U, cy - 30 * U); g.lineTo(cx + 6 * U, cy - 36 * U); g.lineTo(cx + 7 * U, cy - 27 * U); g.closePath(); g.fill();
    g.lineWidth = 2.6 * U;
    g.beginPath(); g.moveTo(cx + 6 * U, cy - 2 * U); g.quadraticCurveTo(cx + 20 * U + tail, cy - 1 * U, cx + 18 * U + tail * 1.4, cy - 14 * U); g.stroke();
    // fisherman, seen from behind
    const x = FX, y = DECK, br = Math.sin(t * 1.3) * 0.6 * U;
    const geo = rodGeom();
    const B0 = { x: geo.B.x - geo.dir.x * 12 * U, y: geo.B.y - geo.dir.y * 12 * U };
    const n = 18;
    let px = B0.x, py = B0.y;
    for (let i = 1; i <= n; i++) {
      const s = i / n;
      const qx = (1 - s) * (1 - s) * B0.x + 2 * (1 - s) * s * geo.ctrl.x + s * s * geo.tip.x;
      const qy = (1 - s) * (1 - s) * B0.y + 2 * (1 - s) * s * geo.ctrl.y + s * s * geo.tip.y;
      g.lineWidth = lerp(3.6, 0.8, s) * U;
      g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke();
      px = qx; py = qy;
    }
    g.lineWidth = 7.5 * U;
    const sR = { x: x + 13 * U, y: y - 80 * U + br }, hR = geo.hand;
    g.beginPath(); g.moveTo(sR.x, sR.y); g.quadraticCurveTo((sR.x + hR.x) / 2 + 9 * U, (sR.y + hR.y) / 2 + 6 * U, hR.x, hR.y); g.stroke();
    const sL = { x: x - 13 * U, y: y - 80 * U + br };
    g.beginPath(); g.moveTo(sL.x, sL.y); g.quadraticCurveTo(sL.x - 5 * U, sL.y + 14 * U, x - 4 * U, geo.B.y + 4 * U); g.stroke();
    g.beginPath();
    g.moveTo(x - 11 * U, y - 44 * U); g.lineTo(x - 1.5 * U, y - 44 * U); g.lineTo(x - 2.5 * U, y - 2 * U); g.lineTo(x - 10 * U, y - 2 * U); g.closePath();
    g.moveTo(x + 1.5 * U, y - 44 * U); g.lineTo(x + 11 * U, y - 44 * U); g.lineTo(x + 10 * U, y - 2 * U); g.lineTo(x + 2.5 * U, y - 2 * U); g.closePath();
    g.fill();
    g.fillRect(x - 12 * U, y - 4 * U, 10 * U, 4 * U); g.fillRect(x + 2 * U, y - 4 * U, 10 * U, 4 * U);
    g.beginPath();
    g.moveTo(x - 14 * U, y - 38 * U);
    g.lineTo(x - 17 * U, y - 76 * U + br);
    g.quadraticCurveTo(x - 16 * U, y - 86 * U + br, x - 7 * U, y - 87 * U + br);
    g.lineTo(x + 7 * U, y - 87 * U + br);
    g.quadraticCurveTo(x + 16 * U, y - 86 * U + br, x + 17 * U, y - 76 * U + br);
    g.lineTo(x + 14 * U, y - 38 * U);
    g.closePath(); g.fill();
    g.beginPath(); g.ellipse(x, y - 94 * U + br, 7.5 * U, 8.5 * U, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x - 9 * U, y - 100 * U + br); g.quadraticCurveTo(x - 8 * U, y - 113 * U + br, x, y - 113 * U + br); g.quadraticCurveTo(x + 8 * U, y - 113 * U + br, x + 9 * U, y - 100 * U + br); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(x, y - 100 * U + br, 18 * U, 2.6 * U, 0, 0, TAU); g.fill();
  }

  function drawLine(g, p, under) {
    g.save();
    g.beginPath();
    if (under) g.rect(0, WL, W, H - WL); else g.rect(0, 0, W, WL);
    g.clip();
    g.strokeStyle = css(p.line, under ? 0.22 : 0.55);
    g.lineWidth = Math.max(0.7, 0.9 * U);
    g.beginPath();
    g.moveTo(R[0].x, R[0].y);
    for (let i = 1; i < N - 1; i++) g.quadraticCurveTo(R[i].x, R[i].y, (R[i].x + R[i + 1].x) / 2, (R[i].y + R[i + 1].y) / 2);
    g.lineTo(R[N - 1].x, R[N - 1].y);
    g.stroke();
    const e = R[N - 1];
    if ((!G.endPinned || G.proj) && !G.endFish) {
      const inAir = !!G.proj || e.y < WL - 3 * U;
      const hy = inAir ? e.y + 12 * U : WL + G.hookDepth;
      const hx = inAir ? e.x - 2 * U : e.x;
      g.strokeStyle = css(p.line, under ? 0.18 : 0.4);
      g.beginPath(); g.moveTo(e.x, e.y + 2 * U); g.quadraticCurveTo(e.x + 2 * U, (e.y + hy) / 2, hx, hy); g.stroke();
      g.strokeStyle = css(p.line, under ? 0.4 : 0.6);
      g.beginPath(); g.arc(hx + 1.6 * U, hy, 1.6 * U, Math.PI * 0.1, Math.PI * 1.1); g.stroke();
    }
    g.restore();
  }

  function drawFloat(g, p) {
    if (G.endFish) return;
    const e = (G.endPinned && !G.proj) ? R[G.floatIdx] : R[N - 1];
    const x = e.x, y = e.y;
    for (const under of [false, true]) {
      g.save();
      g.beginPath();
      if (under) g.rect(0, WL, W, H - WL); else g.rect(0, 0, W, WL);
      g.clip();
      g.globalAlpha = under ? 0.35 : 1;
      g.fillStyle = css(p.ink);
      g.beginPath(); g.ellipse(x, y, 2.4 * U, 3.6 * U, 0, 0, TAU); g.fill();
      g.fillRect(x - 0.5 * U, y - 9 * U, 1.1 * U, 6 * U);
      g.fillStyle = '#d9644a';
      g.fillRect(x - 0.9 * U, y - 11 * U, 1.9 * U, 3 * U);
      g.restore();
    }
  }

  function drawEffects(g, p) {
    g.strokeStyle = css(p.line); g.lineWidth = Math.max(0.6, 0.8 * U);
    for (const r of ripples) {
      g.globalAlpha = 0.45 * (1 - r.r / r.max);
      g.beginPath(); g.ellipse(r.x, WL, r.r, r.r * 0.14, 0, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = css(p.line, 0.75);
    for (const d of drops) { g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill(); }
    g.strokeStyle = css(p.line, 0.28);
    for (const b of bubbles) { g.beginPath(); g.arc(b.x + Math.sin(b.ph) * 1.5 * U, b.y, b.r, 0, TAU); g.stroke(); }
  }

  function render() {
    const p = S.pal, t = S.t, g = ctx;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSky(g, p, t);
    drawWater(g, p, t);
    const air = (f) => f.state === 'air' || (f.state === 'drop' && f.y < WL);
    const under = fish.filter((f) => !air(f)).sort((a, b) => b.y - a.y);
    for (const f of under) drawFish(g, f, p, false);
    drawLine(g, p, true);
    g.fillStyle = css(p.horizon, 0.35); g.fillRect(0, WL - 0.5, W, 1);
    g.fillStyle = css(p.sun, 0.55); g.fillRect(S.sun.x - S.sun.r * 3, WL - 0.5, S.sun.r * 6, 1);
    // ink silhouettes, with a thin rim of light on the sun side
    drawInk(inkX, p, t);
    rimX.setTransform(1, 0, 0, 1, 0, 0);
    rimX.globalCompositeOperation = 'source-over';
    rimX.clearRect(0, 0, rimC.width, rimC.height);
    rimX.drawImage(inkC, 0, 0);
    rimX.globalCompositeOperation = 'source-in';
    rimX.fillStyle = css(p.rim); rimX.fillRect(0, 0, rimC.width, rimC.height);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 0.55; g.drawImage(rimC, Math.round(1.3 * U * DPR), Math.round(-0.6 * U * DPR)); g.globalAlpha = 1;
    g.drawImage(inkC, 0, 0);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawLine(g, p, false);
    drawFloat(g, p);
    for (const f of fish) if (air(f)) drawFish(g, f, p, true);
    drawEffects(g, p);
  }

  // -------------------------------------------------------------- input
  let mouse = null;
  const QUIPS = ['Patience.', 'They’re out there.', 'Best light of the day, this.', 'Go on. Pick one.', 'The catfish knows things.', 'Quiet, isn’t it.', 'Five in here. I’ve counted.'];
  let quip = 0;
  function fishAt(p) { for (const f of fish) if (f.state === 'swim' && hitFish(f, p)) return f; return null; }
  const onFisherman = (p) => p.x > FX - 20 * U && p.x < FX + 20 * U && p.y > DECK - 116 * U && p.y < DECK;
  const onCat = (p) => p.x > FX - 58 * U && p.x < FX - 28 * U && p.y > DECK - 38 * U && p.y < DECK;
  function hover() {
    let h = null;
    if (mouse && G.state === 'idle' && !UI.panelOpen) h = fishAt(mouse);
    for (const f of fish) f.hover = f === h;
    if (h) UI.tip(h.sp.label, UI.isCaught(h.key) ? `${h.sp.name} · caught` : h.sp.name, h.x, h.y - h.L * 0.22 - 10);
    else UI.tip(null);
    cv.style.cursor = h || (mouse && (onFisherman(mouse) || onCat(mouse))) ? 'pointer' : 'default';
  }
  function onDown(e) {
   
    if (UI.panelOpen) return;
    const p = { x: e.clientX, y: e.clientY };
    mouse = p;
    const f = fishAt(p);
    if (f) { startCatch(f); return; }
    if (onFisherman(p)) { UI.say(QUIPS[quip++ % QUIPS.length], 2400); return; }
    if (onCat(p)) { cat.flick = 1.2; return; }
    if (p.y > WL - 6 && p.y < WL + 10) { ripple(p.x, 30 * U); }
    else if (p.y > WL) { for (let i = 0; i < 3; i++) bubble(p.x + rand(-4, 4), p.y + rand(0, 6)); }
  }

  let hintStage = 0;
  function afterHint() {
    const n = fish.filter((f) => UI.isCaught(f.key)).length;
    if (n === 0) UI.hint('Click a fish.');
    else if (n < fish.length && hintStage === 0) { hintStage = 1; UI.hint(matchMedia('(pointer: coarse)').matches ? 'Four more in the lake.' : 'Press I for the index · D to change the light'); }
    else UI.hint('');
  }

  // ------------------------------------------------------------- boot
  function init() {
    buildFish();
    resize();
    placeFish();
    S.pal = palette(S.m);
    G.phi = PHI_REST; G.hookDepth = 46 * U;
    ropeReset(rodGeom().tip, { x: IDLE_X, y: WL }, 1.1);
    UI.init({
      fish,
      handlers: {
        onClosed() { if (G.state === 'show') setState('unhook'); },
        onOpen(key) { UI.openPanel(key, { fromIndex: true, colors: PORTRAIT }); },
        onPick(key) { const f = fish.find((k) => k.key === key); if (!f) return; if (G.state === 'idle' && f.state === 'swim') startCatch(f); else G.queued = key; },
        onLight() { S.mT = S.mT > 0.5 ? 0 : 1; UI.setLight(S.mT > 0.5 ? 'dawn' : 'dusk'); }
      }
    });
    UI.setLight(S.mT > 0.5 ? 'dawn' : 'dusk');
    afterHint();
    setTimeout(() => UI.say(S.mT > 0.5 ? 'Morning.' : 'Evening.', 2200), 1800);
    addEventListener('resize', resize);
    cv.addEventListener('pointermove', (e) => { mouse = { x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointerleave', () => { mouse = null; });
    cv.addEventListener('pointerdown', onDown);
    requestAnimationFrame(loop);
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    S.t += dt;
    S.m += clamp(S.mT - S.m, -dt / 2.5, dt / 2.5);
    S.pal = palette(S.m);
    for (const f of fish) updateFish(f, dt);
    updateGame(dt);
    updateEffects(dt);
    hover();
    render();
    UI.placeVoice(FX, DECK - 124 * U);
    requestAnimationFrame(loop);
  }

  window.Dock = { get state() { return G.state; }, pick: (k) => { const f = fish.find((x) => x.key === k); if (f) startCatch(f); }, setLight: (m) => { S.mT = S.m = m; UI.setLight(m > 0.5 ? 'dawn' : 'dusk'); } };
  init();
})();
