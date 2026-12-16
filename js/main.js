/* ==========================================================================
   THE DOCK: scene, day/night cycle, creatures, and the fishing loop.
   Everything is drawn at a low internal resolution and scaled up with
   nearest-neighbour filtering for crisp pixels.
   ========================================================================== */
(function () {
  'use strict';
  const SITE = window.SITE, SP = window.Sprites, SFX = window.Sfx, UI = window.UI;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeIO = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const easeOutBack = (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------------------------------------------------------------- color
  const hexCache = {};
  function hex(h) { if (hexCache[h]) return hexCache[h]; const n = parseInt(h.slice(1), 16); return (hexCache[h] = [n >> 16 & 255, n >> 8 & 255, n & 255]); }
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const css = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // ------------------------------------------------------------- palettes
  const COLOR_KEYS = ['skyTop', 'skyMid', 'skyBot', 'sun', 'haze', 'mtnFar', 'mtnLit', 'snow', 'trees', 'cloud', 'cloudShade', 'waterSurf', 'waterTop', 'waterDeep', 'waterLine', 'sand', 'plant', 'tint', 'bird'];
  const NUM_KEYS = ['stars', 'tintA', 'day', 'glow'];
  const P = {
    night: { skyTop: '#060a22', skyMid: '#121842', skyBot: '#262a5c', sun: '#f2eed2', haze: '#1d2352', mtnFar: '#171d44', mtnLit: '#232a5a', snow: '#56619a', trees: '#0a0e24', cloud: '#262c5c', cloudShade: '#1a1f4a', waterSurf: '#18224e', waterTop: '#122048', waterDeep: '#030716', waterLine: '#7080c0', sand: '#2a2a40', plant: '#1a3a3c', tint: '#121848', bird: '#0a0e24', stars: 1, tintA: 0.5, day: 0, glow: 1 },
    dawn: { skyTop: '#2e3a7a', skyMid: '#c46e8e', skyBot: '#ffc48a', sun: '#ffd27a', haze: '#b484a4', mtnFar: '#7c5e90', mtnLit: '#b67c96', snow: '#ffd0cc', trees: '#2a2444', cloud: '#ffc2a8', cloudShade: '#c27a9a', waterSurf: '#6a6aa0', waterTop: '#2f5a8e', waterDeep: '#0b183a', waterLine: '#ffd8b8', sand: '#9a8a80', plant: '#2f5a4a', tint: '#ff8a7a', bird: '#2a2444', stars: 0.25, tintA: 0.14, day: 0.5, glow: 0.4 },
    day: { skyTop: '#2f6fd0', skyMid: '#6fb0ee', skyBot: '#c8ecfa', sun: '#fff4b0', haze: '#a6c6e2', mtnFar: '#7ea0c4', mtnLit: '#a2c0dc', snow: '#f4f8ff', trees: '#27554a', cloud: '#ffffff', cloudShade: '#c6d6ef', waterSurf: '#4a9ac8', waterTop: '#2a8ab8', waterDeep: '#09305c', waterLine: '#e8f8ff', sand: '#d8c088', plant: '#3f8a4a', tint: '#ffffff', bird: '#2a3a4a', stars: 0, tintA: 0, day: 1, glow: 0 },
    sunset: { skyTop: '#2a2466', skyMid: '#d0587a', skyBot: '#ffb060', sun: '#ff8a3a', haze: '#b0587a', mtnFar: '#6a3c6c', mtnLit: '#a8566e', snow: '#ffb8a0', trees: '#22163a', cloud: '#ff9a70', cloudShade: '#a8487a', waterSurf: '#8a5a8a', waterTop: '#3a4a88', waterDeep: '#0e0d30', waterLine: '#ffc890', sand: '#7a5a5a', plant: '#2a4a40', tint: '#ff6a4a', bird: '#22163a', stars: 0.1, tintA: 0.18, day: 0.45, glow: 0.65 },
    dusk: { skyTop: '#0e1036', skyMid: '#3a2a6a', skyBot: '#8a4a7a', sun: '#ff7a4a', haze: '#4a3470', mtnFar: '#2e2250', mtnLit: '#4a3266', snow: '#8a6a9a', trees: '#100c24', cloud: '#5a3a6a', cloudShade: '#3a2650', waterSurf: '#3a2a5a', waterTop: '#1c2256', waterDeep: '#060920', waterLine: '#c890b0', sand: '#3a3048', plant: '#1c3a3a', tint: '#2a1a5a', bird: '#100c24', stars: 0.6, tintA: 0.36, day: 0.1, glow: 0.9 }
  };
  for (const k in P) for (const c of COLOR_KEYS) P[k][c] = hex(P[k][c]);
  const KEYS = [[0, P.night], [4.6, P.night], [6.2, P.dawn], [8.6, P.day], [16.4, P.day], [17.9, P.sunset], [19.4, P.dusk], [20.9, P.night], [24, P.night]];
  function getPalette(h) {
    let i = 0;
    while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
    const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
    const k = smooth(0, 1, (h - h0) / (h1 - h0));
    const out = {};
    for (const c of COLOR_KEYS) out[c] = mix(a[c], b[c], k);
    for (const n of NUM_KEYS) out[n] = lerp(a[n], b[n], k);
    return out;
  }
  const ANCHORS = [[6.7, 'dawn'], [12.5, 'day'], [18.05, 'sunset'], [19.9, 'dusk'], [23, 'night']];
  function phaseOf(h) { if (h < 5) return 'night'; if (h < 8.4) return 'dawn'; if (h < 17.2) return 'day'; if (h < 19.3) return 'sunset'; if (h < 20.9) return 'dusk'; return 'night'; }

  // --------------------------------------------------------------- canvas
  const cv = document.getElementById('scene');
  const ctx = cv.getContext('2d');
  const mk = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d')]; };
  const [skyC, skyX] = mk(), [bgC, bgX] = mk(), [fgC, fgX] = mk();

  let W = 320, H = 200, SC = 1, WL = 96, HZ = 80, SEABED = 188, DOCK_END = 120, DECK = 89, FX = 0, FY = 0, CATX = 0;

  const S = { t: 0, hour: 12, hourFrom: 12, hourDelta: 0, hourAnim: 1, offset: 0, pal: null, bgKey: '', phase: '' };
  const realHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

  // ---------------------------------------------------------------- world
  let mtnHaze = [], mtnFar = [], mtnNear = [], stars = [], clouds = [], seaweed = [], rocks = [], sandTop = [], motes = [], fireflies = [], reeds = [], pads = [];
  let birds = null, shooting = null, nextBirds = 6, nextShoot = 8, nextLeap = 9;
  const parts = [], ripples = [], bubbles = [], sparks = [], hearts = [];
  const crab = { x: 0, dir: 1, t: 0, snap: 0, wait: 2 };
  const cat = { jump: 0, ear: 0, excite: 0 };

  function resize() {
    const iw = innerWidth, ih = innerHeight;
    const portrait = iw < ih;
    let s = portrait ? Math.min(iw / 200, ih / 300) : Math.min(iw / 320, ih / 200);
    if (s >= 2) s = Math.floor(s);
    s = Math.max(1, s);
    SC = s;
    W = Math.ceil(iw / s); H = Math.ceil(ih / s);
    for (const c of [cv, skyC, bgC, fgC]) { c.width = W; c.height = H; }
    cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px';
    for (const g of [ctx, skyX, bgX, fgX]) g.imageSmoothingEnabled = false;
    WL = Math.round(clamp(H * (portrait ? 0.4 : 0.46), 92, 170));
    HZ = WL - 16;
    SEABED = H - 12;
    DOCK_END = Math.round(W < 260 ? clamp(W * 0.46, 88, 130) : clamp(W * 0.36, 112, 260));
    DECK = WL - 7;
    FX = DOCK_END - 24; FY = DECK - 29;
    CATX = FX - 12;
    genWorld();
    S.bgKey = '';
    for (const c of creatures) { c.x = clamp(c.x, 8, W - 8); }
  }

  function genWorld() {
    const r = mulberry(1234);
    const p = Array.from({ length: 8 }, () => r() * 10);
    mtnHaze = new Array(W); mtnFar = new Array(W); mtnNear = new Array(W);
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const env = 1 - 0.85 * smooth(0.52, 0.9, u);
      const haze = (1 - Math.abs(Math.sin(x * 0.012 + p[4]))) * 22 + (1 - Math.abs(Math.sin(x * 0.033 + p[5]))) * 9;
      mtnHaze[x] = Math.round(HZ - (8 + haze) * env);
      const ridge = (1 - Math.abs(Math.sin(x * 0.019 + p[0]))) * 15 + (1 - Math.abs(Math.sin(x * 0.043 + p[1]))) * 7 + Math.sin(x * 0.13 + p[2]) * 1.2;
      mtnFar[x] = Math.round(HZ - (4 + ridge) * env);
      const env2 = 1 - smooth(0.3, 0.6, u);
      mtnNear[x] = Math.round(HZ - (2 + Math.sin(x * 0.03 + p[3]) * 1.5 + 1.5) * env2);
    }
    // pine treeline on the near shore
    let cx = -2;
    while (cx < W * 0.66) {
      const env2 = 1 - smooth(0.25, 0.62, cx / W);
      const th = (6 + r() * 9) * env2;
      if (th > 2) {
        const base = HZ - 1;
        const half = Math.ceil(th / 2.4);
        for (let dx = -half; dx <= half; dx++) {
          const x = cx + dx;
          if (x < 0 || x >= W) continue;
          const step = Math.floor(Math.abs(dx) * 2.4) + ((Math.abs(dx) % 2) ? 1 : 0);
          const top = Math.round(base - th + step);
          if (top < mtnNear[x]) mtnNear[x] = top;
        }
        mtnNear[cx] = Math.min(mtnNear[cx] || HZ, Math.round(HZ - 1 - th - 1));
      }
      cx += 2 + Math.floor(r() * 4);
    }
    stars = Array.from({ length: Math.round(W * 0.22) }, () => ({ x: Math.floor(r() * W), y: Math.floor(Math.pow(r(), 1.4) * (HZ - 14)), ph: r() * TAU, b: 0.4 + r() * 0.6, big: r() < 0.08 }));
    clouds = Array.from({ length: Math.max(4, Math.round(W / 70)) }, () => ({
      x: r() * W, y: 6 + r() * (HZ * 0.45), sp: 1 + r() * 2.5,
      blobs: Array.from({ length: 4 + Math.floor(r() * 3) }, (_, i) => ({ dx: i * 5 - 8 + r() * 4, dy: -r() * 3, rr: 2.5 + r() * 3 }))
    }));
    sandTop = Array.from({ length: W }, (_, x) => Math.round(SEABED + Math.sin(x * 0.07 + 1) * 1.5 + Math.sin(x * 0.23) * 0.8));
    seaweed = [];
    for (let x = 4; x < W; x += 9 + Math.floor(r() * 14)) {
      const maxH = Math.min(46, (SEABED - WL) * 0.45);
      seaweed.push({ x, h: Math.floor(8 + r() * maxH), ph: r() * TAU, front: r() < 0.22, shade: r(), kelp: r() < 0.5 });
    }
    rocks = Array.from({ length: Math.round(W / 40) }, () => ({ x: Math.floor(r() * W), w: 3 + Math.floor(r() * 7), h: 2 + Math.floor(r() * 4), s: r() }));
    motes = Array.from({ length: Math.round(W * 0.12) }, () => ({ x: r() * W, y: WL + r() * (H - WL), sp: 1 + r() * 2, ph: r() * TAU }));
    fireflies = Array.from({ length: 12 }, () => ({ x: rand(10, W - 10), y: rand(HZ - 18, WL - 3), ph: rand(0, TAU), vx: rand(-4, 4), vy: rand(-3, 3) }));
    reeds = [];
    for (let x = W - 30; x < W + 2; x += 2 + Math.floor(r() * 3)) reeds.push({ x, h: 8 + Math.floor(r() * 18), ph: r() * TAU, cat: r() < 0.45 });
    pads = [{ x: Math.round(W * 0.62), w: 7, flower: false }, { x: Math.round(W * 0.7), w: 9, flower: true }, { x: Math.round(W * 0.66), w: 5, flower: false }];
    crab.x = clamp(crab.x || W * 0.45, 10, W - 10);
  }

  // ------------------------------------------------------------ creatures
  const creatures = [];
  let idSeq = 0;
  function makeCreature(kind, cat, item, id, variant) {
    const def = SP.DEFS[kind];
    const buf = SP.makeBuffer(kind);
    const c = {
      kind, cat, item, id, variant: variant || 0, def, buf, g: buf.getContext('2d'),
      x: rand(DOCK_END * 0.6, W - 12), y: 0, z: rand(def.zone[0], def.zone[1]), zT: 0,
      dir: Math.random() < 0.5 ? -1 : 1, speed: rand(def.speed[0], def.speed[1]), spdK: 1,
      ph: rand(0, TAU), bobF: rand(0.6, 1.3), bobA: rand(0.5, 1.6), turnT: rand(2, 8),
      rot: 0, state: 'swim', inflate: 0, pulse: rand(0, TAU), hover: false, alpha: 1, flee: 0, swimK: 1, seq: idSeq++
    };
    c.zT = c.z;
    if (kind === 'boot') { c.x = Math.round(W * 0.58); c.rot = -0.25; }
    if (kind === 'bottle') { c.x = rand(DOCK_END + 40, W - 40); }
    return c;
  }
  function buildCreatures() {
    creatures.length = 0;
    if (SITE.about) creatures.push(makeCreature('koi', 'about', SITE.about, 'about'));
    (SITE.experiences || []).forEach((e, i) => creatures.push(makeCreature('salmon', 'experience', e, 'exp-' + i, i)));
    (SITE.projects || []).forEach((e, i) => creatures.push(makeCreature('puffer', 'project', e, 'proj-' + i, i)));
    (SITE.readings || []).forEach((e, i) => creatures.push(makeCreature('angler', 'reading', e, 'read-' + i, i)));
    (SITE.thoughts || []).forEach((e, i) => creatures.push(makeCreature('jelly', 'thought', e, 'thought-' + i, i)));
    if (SITE.contact) creatures.push(makeCreature('bottle', 'contact', SITE.contact, 'contact'));
    if (SITE.resume) creatures.push(makeCreature('boot', 'resume', SITE.resume, 'resume'));
    if (SITE.secret) creatures.push(makeCreature('moonfish', 'secret', SITE.secret, 'secret'));
  }
  const zoneTop = () => WL + 9, zoneBot = () => SEABED - 9;
  const zoneY = (z) => zoneTop() + z * (zoneBot() - zoneTop());
  const zOf = (y) => clamp((y - zoneTop()) / Math.max(1, zoneBot() - zoneTop()), 0, 1);
  const isAir = (c) => c.state === 'air' || c.state === 'leap' || c.state === 'release' || c.state === 'yank';

  function catchable(c) {
    if (c.state !== 'swim') return false;
    if (c.kind === 'moonfish' && c.alpha < 0.6) return false;
    return true;
  }
  function attachLocal(c) { return c.def.attach === 'top' ? { x: 0, y: -c.def.h / 2 } : { x: c.def.w / 2, y: 0 }; }
  function hangRot(c) { return c.def.attach === 'top' ? 0 : -Math.PI / 2 * c.dir; }
  function hangOff(c) { return c.def.attach === 'top' ? c.def.h / 2 : c.def.w / 2; }
  function toWorld(c, lx, ly) {
    const x1 = lx * c.dir, y1 = ly, co = Math.cos(c.rot), si = Math.sin(c.rot);
    return { x: c.x + x1 * co - y1 * si, y: c.y + x1 * si + y1 * co };
  }
  const attachWorld = (c) => { const a = attachLocal(c); return toWorld(c, a.x, a.y); };

  function updateCreature(c, dt) {
    const t = S.t;
    c.inflate = lerp(c.inflate, (c.hover || c.state === 'hooked' || c.state === 'air' || c.state === 'yank') ? 1 : 0, dt * 6);
    c.pulse += dt * (c.kind === 'jelly' ? 2.4 : 0);
    if (c.kind === 'moonfish') c.alpha = lerp(c.alpha, S.pal.glow > 0.8 ? 1 : 0, dt * 1.5);
    if (c.state === 'rise' || c.state === 'leap') return updateLeap(c, dt);
    if (c.state !== 'swim') return;

    if (c.kind === 'bottle') {
      c.x += c.dir * c.speed * dt;
      if (c.x < DOCK_END + 22) c.dir = 1;
      if (c.x > W - 34) c.dir = -1;
      c.y = WL - 1 + Math.sin(t * 1.6 + c.ph) * 0.8;
      c.rot = Math.sin(t * 1.2 + c.ph) * 0.12;
      return;
    }
    if (c.kind === 'boot') {
      const rest = SEABED - c.def.h / 2 + 1;
      c.y = lerp(c.y || rest, rest, dt * 2);
      c.rot = lerp(c.rot, -0.25, dt * 2);
      if (Math.random() < dt * 0.25) bubble(c.x + 1, c.y - 4);
      return;
    }
    c.turnT -= dt;
    if (c.turnT < 0) {
      c.turnT = rand(4, 11);
      if (Math.random() < 0.35 && !c.hover) c.dir *= -1;
      c.zT = clamp(c.z + rand(-0.3, 0.3), c.def.zone[0], c.def.zone[1]);
    }
    c.z += (c.zT - c.z) * dt * 0.35;
    const want = c.hover ? 0.12 : c.flee > 0 ? 2.6 : 1;
    c.flee = Math.max(0, c.flee - dt);
    c.spdK += (want - c.spdK) * dt * 4;
    c.swimK = clamp(c.spdK, 0, 1.5);
    if (c.kind === 'jelly') {
      const push = Math.max(0, Math.sin(c.pulse)) * 6;
      c.z = clamp(c.z - push * dt / Math.max(40, zoneBot() - zoneTop()) * 2 + dt * 0.01, c.def.zone[0] - 0.05, c.def.zone[1] + 0.05);
      c.x += c.dir * c.speed * c.spdK * dt * 0.6;
    } else {
      c.x += c.dir * c.speed * c.spdK * dt;
    }
    if (c.x < 10 && c.dir < 0) c.dir = 1;
    if (c.x > W - 10 && c.dir > 0) c.dir = -1;
    c.y = zoneY(c.z) + Math.sin(t * c.bobF + c.ph) * c.bobA;
    c.rot = lerp(c.rot, 0, dt * 5);
    if (Math.random() < dt * (c.hover ? 1.2 : 0.06)) bubble(c.x + c.dir * c.def.w / 2, c.y - 1);
  }

  function updateLeap(c, dt) {
    if (c.state === 'rise') {
      c.y -= 22 * dt;
      c.x += c.dir * c.speed * 1.4 * dt;
      c.rot = lerp(c.rot, -0.5 * c.dir, dt * 3);
      if (c.y <= WL + 3) { c.state = 'leap'; c.lt = 0; c.l0 = { x: c.x, y: WL + 1 }; splash(c.x, WL, 7, 0.5); SFX.plop(0.35); }
    } else {
      c.lt += dt;
      const D = 0.95, k = clamp(c.lt / D, 0, 1);
      c.x = c.l0.x + c.dir * 30 * k;
      c.y = c.l0.y - Math.sin(k * Math.PI) * 20;
      c.rot = -c.dir * Math.cos(k * Math.PI) * 0.9;
      if (k >= 1) {
        splash(c.x, WL, 9, 0.6); ripple(c.x); SFX.plop(0.4);
        c.state = 'swim'; c.rot = 0.4 * c.dir; c.z = 0; c.zT = rand(c.def.zone[0], c.def.zone[1]);
      }
    }
  }

  function drawCreature(g, c) {
    if (c.alpha <= 0.02) return;
    SP.render(c, S.t);
    const b = c.buf;
    g.save();
    g.globalAlpha = c.kind === 'jelly' ? 0.86 * c.alpha : c.alpha;
    g.translate(Math.round(c.x), Math.round(c.y));
    if (c.rot) g.rotate(c.rot);
    if (c.kind !== 'jelly') g.scale(c.dir, 1);
    g.drawImage(b, -Math.round(b.width / 2), -Math.round(b.height / 2));
    g.restore();
  }

  // ------------------------------------------------------------- effects
  function splash(x, y, n, power) {
    for (let i = 0; i < n; i++) {
      parts.push({ x: x + rand(-3, 3), y: y - 1, vx: rand(-30, 30) * power, vy: rand(-80, -30) * power, life: rand(0.5, 1.1), col: Math.random() < 0.4 ? 1 : 0 });
    }
  }
  function ripple(x, big) { ripples.push({ x, r: 1, life: 1, max: big ? 16 : 10 }); }
  function bubble(x, y) { if (bubbles.length < 60) bubbles.push({ x, y, ph: rand(0, TAU), sp: rand(8, 16), r: Math.random() < 0.25 ? 1 : 0 }); }
  function spark(x, y, col) { sparks.push({ x, y, vx: rand(-14, 14), vy: rand(-18, 4), life: rand(0.5, 1.1), col: col || [255, 240, 180] }); }

  function updateEffects(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += 190 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0 || (p.vy > 0 && p.y > WL + 1)) { if (p.vy > 0 && Math.random() < 0.15) ripple(p.x); parts.splice(i, 1); }
    }
    for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += dt * 12; r.life = 1 - r.r / r.max; if (r.life <= 0) ripples.splice(i, 1); }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y -= b.sp * dt; b.ph += dt * 4;
      if (b.y <= WL + 1) { if (Math.random() < 0.3) ripple(b.x); bubbles.splice(i, 1); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 10 * dt; s.life -= dt; if (s.life <= 0) sparks.splice(i, 1); }
    for (let i = hearts.length - 1; i >= 0; i--) { const h = hearts[i]; h.y -= 10 * dt; h.life -= dt; if (h.life <= 0) hearts.splice(i, 1); }
    // seaweed bubbles
    if (Math.random() < dt * 0.8 && seaweed.length) { const s = pick(seaweed); bubble(s.x, SEABED - s.h * 0.5); }
    // fireflies
    for (const f of fireflies) {
      f.vx += rand(-8, 8) * dt; f.vy += rand(-6, 6) * dt;
      f.vx = clamp(f.vx, -5, 5); f.vy = clamp(f.vy, -3, 3);
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y < HZ - 26 || f.y > WL - 3) f.vy *= -1;
      if (f.x < 4 || f.x > W - 4) f.vx *= -1;
      f.y = clamp(f.y, HZ - 26, WL - 3); f.x = clamp(f.x, 4, W - 4);
    }
    for (const m of motes) { m.y -= m.sp * dt * 0.3; m.x += Math.sin(S.t * 0.5 + m.ph) * dt * 1.5; if (m.y < WL + 2) { m.y = H - 2; m.x = rand(0, W); } }
    for (const c of clouds) { c.x += c.sp * dt; if (c.x > W + 30) { c.x = -30; } }
    // birds
    nextBirds -= dt;
    if (!birds && nextBirds < 0 && S.pal.day > 0.3) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      birds = { x: dir > 0 ? -20 : W + 20, y: rand(12, HZ * 0.55), dir, list: Array.from({ length: 3 + (Math.random() * 4 | 0) }, (_, i) => ({ dx: -i * 5 * dir * 0.8 + rand(-1, 1), dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 3, ph: rand(0, TAU) })) };
      nextBirds = rand(14, 26);
    }
    if (birds) { birds.x += birds.dir * 14 * dt; if (birds.x < -60 || birds.x > W + 60) birds = null; }
    nextShoot -= dt;
    if (!shooting && nextShoot < 0 && S.pal.stars > 0.6) { shooting = { x: rand(W * 0.2, W), y: rand(4, HZ * 0.4), life: 0 }; nextShoot = rand(6, 16); }
    if (shooting) { shooting.life += dt; if (shooting.life > 0.8) shooting = null; }
    // crab
    crab.t += dt; crab.snap = Math.max(0, crab.snap - dt);
    crab.wait -= dt;
    if (crab.wait < 0) { crab.x += crab.dir * (crab.snap > 0 ? 22 : 6) * dt; if (Math.random() < dt * 0.3) { crab.wait = rand(1, 4); if (Math.random() < 0.5) crab.dir *= -1; } }
    if (crab.x < 8) crab.dir = 1; if (crab.x > W - 8) crab.dir = -1;
    // cat
    cat.jump = Math.max(0, cat.jump - dt); cat.excite = Math.max(0, cat.excite - dt);
    if (Math.random() < dt * 0.3) cat.ear = 0.2;
    cat.ear = Math.max(0, cat.ear - dt);
    // ambient leaps
    nextLeap -= dt;
    if (nextLeap < 0) {
      nextLeap = rand(9, 18);
      const cands = creatures.filter((c) => c.state === 'swim' && (c.kind === 'salmon' || c.kind === 'koi' || (c.kind === 'moonfish' && c.alpha > 0.8)) && c !== G.target && !c.hover && c.x > DOCK_END + 20 && c.x < W - 50);
      if (cands.length) { const c = pick(cands); c.state = 'rise'; }
    }
  }

  // ------------------------------------------------------- fishing state
  const G = { state: 'idle', st: 0, target: null, rodA: -0.85, bend: 0, pull: null, bob: { x: 0, y: 0, vis: true }, line: 'slack', hookY: 0, hookCur: 0, castX: 0, excl: 0, shake: 0, queued: null, cardOpen: false, a0: 0, b0: null, c0: null, r0: null, y0: null, lastClick: 0, firstCatch: true };
  function setState(s) { G.state = s; G.st = 0; enter(s); }
  const idleBob = () => ({ x: Math.min(W - 14, DOCK_END + 30), y: WL });

  function rodGeom() {
    const P0 = { x: FX + 15, y: FY + 13 };
    const a = G.rodA, L = 34;
    const dx = Math.cos(a), dy = Math.sin(a);
    const tip = { x: P0.x + dx * L, y: P0.y + dy * L };
    if (G.bend > 0.1 && G.pull) {
      const vx = G.pull.x - tip.x, vy = G.pull.y - tip.y, m = Math.hypot(vx, vy) || 1;
      tip.x += vx / m * G.bend; tip.y += vy / m * G.bend;
    }
    const ctrl = { x: P0.x + dx * L * 0.62, y: P0.y + dy * L * 0.62 };
    return { P: P0, tip, ctrl, dx, dy };
  }

  function startCatch(c) {
    if (G.state !== 'idle') { UI.say(pick(['One at a time!', 'Easy, easy. Patience.', 'Hold your horses.']), 1800); return; }
    if (!catchable(c)) return;
    SFX.ensure();
    G.target = c; c.state = 'lured'; c.hover = false; UI.tip(null);
    if (c.kind === 'bottle') { G.castX = c.x + c.dir * c.def.w / 2; G.hookY = WL; }
    else if (c.kind === 'boot') { G.castX = c.x; G.hookY = c.y - c.def.h / 2; }
    else { G.castX = clamp(c.x, DOCK_END + 12, W - 12); G.hookY = clamp(c.y, WL + 8, SEABED - 8); }
    setState('windup');
  }

  function enter(s) {
    const c = G.target;
    switch (s) {
      case 'windup': G.a0 = G.rodA; G.b0 = { x: G.bob.x, y: G.bob.y }; UI.setHint(''); break;
      case 'cast': G.c0 = rodGeom().tip; SFX.whoosh(); break;
      case 'sink': G.hookCur = WL; splash(G.castX, WL, 6, 0.5); ripple(G.castX); SFX.plop(); break;
      case 'approach': if (c.kind !== 'boot' && c.kind !== 'bottle') c.dir = G.castX >= c.x ? 1 : -1; break;
      case 'bite': c.state = 'hooked'; G.excl = 1; G.shake = Math.max(G.shake, 1.2); SFX.bite(); cat.excite = 2; cat.jump = 0.35; break;
      case 'reel': G.excl = 0; G.r0 = { x: c.x, y: c.y }; G.reelDir = (rodGeom().tip.x + 6 >= c.x) ? 1 : -1; if (c.def.attach !== 'top' && c.kind !== 'bottle') c.dir = G.reelDir; G.nextClick = 0; break;
      case 'yank': c.state = 'yank'; G.y0 = { x: c.x, y: c.y }; G.spin = c.dir; splash(c.x, WL, 26, 1); ripple(c.x, true); ripple(c.x + 4); G.shake = reduceMotion ? 0 : 3; SFX.splash(); break;
      case 'show': {
        c.state = 'air';
        const fresh = UI.markCaught(c.id);
        if (c.kind === 'moonfish') SFX.legendary(); else SFX.jingle();
        for (let i = 0; i < 18; i++) spark(c.x + rand(-6, 6), c.y + rand(-8, 8), c.kind === 'moonfish' ? [180, 210, 255] : undefined);
        let line = pick(['Ha! A beauty.', 'Look at the size of it!', 'Now that’s a keeper.', 'Well, I’ll be.', 'Steady… got it!', 'Into the log it goes.']);
        if (c.kind === 'boot') line = '…well. It’s a boot.';
        if (c.kind === 'bottle') line = 'Someone’s written to us.';
        if (c.kind === 'moonfish') line = 'In all my years…';
        if (c.kind === 'koi') line = 'The lucky one! That’s you, that is.';
        UI.say(line, 2600);
        G.fresh = fresh;
        G.cardOpen = false;
        break;
      }
      case 'release': {
        c.state = 'release'; c.vy = -45; c.vx = rand(10, 22) * (Math.random() < 0.5 ? -1 : 1); c.splashed = false;
        G.b0 = rodGeom().tip;
        break;
      }
      case 'idle': G.target = null; G.excl = 0; maybeHint(); break;
    }
  }

  function updateGame(dt) {
    G.st += dt;
    const st = G.st, c = G.target;
    G.shake = Math.max(0, G.shake - dt * 6);
    switch (G.state) {
      case 'idle': {
        G.rodA = lerp(G.rodA, -0.85 + Math.sin(S.t * 0.7) * 0.03, dt * 3);
        G.bend = lerp(G.bend, 0, dt * 4);
        const ib = idleBob();
        G.bob.x = lerp(G.bob.x || ib.x, ib.x, dt * 3); G.bob.y = WL + Math.sin(S.t * 2) * 0.6 + 0.5; G.bob.vis = true; G.line = 'slack';
        if (Math.random() < dt * 0.35) ripple(G.bob.x);
        if (G.queued) {
          const q = creatures.find((k) => k.id === G.queued);
          if (q && catchable(q)) { G.queued = null; startCatch(q); }
        }
        break;
      }
      case 'windup': {
        const k = easeIO(clamp(st / 0.38, 0, 1));
        G.rodA = lerp(G.a0, -2.05, k);
        const tip = rodGeom().tip;
        G.bob.x = lerp(G.b0.x, tip.x, k); G.bob.y = lerp(G.b0.y, tip.y + 6, k);
        G.line = 'slack';
        if (st >= 0.38) setState('cast');
        break;
      }
      case 'cast': {
        const k = clamp(st / 0.62, 0, 1);
        G.rodA = lerp(-2.05, -0.55, easeOutBack(clamp(st / 0.24, 0, 1)));
        G.bob.x = lerp(G.c0.x, G.castX, k);
        G.bob.y = lerp(G.c0.y, WL, k) - Math.sin(k * Math.PI) * 34;
        if (k >= 1) setState('sink');
        break;
      }
      case 'sink': {
        G.rodA = lerp(G.rodA, -0.8, dt * 4);
        G.bob.y = WL + Math.sin(S.t * 3) * 0.5;
        const k = clamp(st / 0.5, 0, 1);
        G.hookCur = lerp(WL, G.hookY, easeOut(k)); G.line = 'bobber';
        if (k >= 1) setState('approach');
        break;
      }
      case 'approach': {
        G.bob.y = WL + Math.sin(S.t * 3) * 0.5;
        const a = attachLocal(c);
        const desX = G.castX - c.dir * a.x, desY = G.hookY - a.y;
        const dx = desX - c.x, dy = desY - c.y, d = Math.hypot(dx, dy);
        const sp = Math.max(34, d * 2.4) * dt;
        c.swimK = 1.3;
        if (c.kind === 'boot' || c.kind === 'bottle' || d < sp + 0.5 || st > 1.8) { c.x = desX; c.y = desY; if (st > 0.25 || d < sp + 0.5) setState('bite'); }
        else { c.x += dx / d * sp; c.y += dy / d * sp; }
        break;
      }
      case 'bite': {
        G.bob.y = WL + ((st < 0.12 || (st > 0.26 && st < 0.38)) ? 3 : 0.5);
        c.rot = Math.sin(st * 40) * 0.15;
        if (st >= 0.55) setState('reel');
        break;
      }
      case 'reel': {
        const D = 1.35, k = clamp(st / D, 0, 1), e = easeIO(k);
        const geo = rodGeom();
        const gx = clamp(geo.tip.x + 6, DOCK_END + 8, W - 8);
        c.x = lerp(G.r0.x, gx, e) + Math.sin(st * 31) * 1.3 * (1 - k * 0.4);
        c.y = lerp(G.r0.y, WL + 4, e) + Math.sin(st * 23) * 1.0;
        c.rot = Math.sin(st * 26) * 0.3;
        c.swimK = 1.5;
        G.rodA = -1.05 + Math.sin(st * 20) * 0.05; G.bend = 7; G.pull = attachWorld(c);
        G.bob.vis = false; G.line = 'fish';
        if (st > G.nextClick) { SFX.click(); G.nextClick = st + 0.07; }
        if (c.y < WL + 12 && Math.random() < dt * 9) splash(c.x, WL, 2, 0.4);
        if (k >= 1) setState('yank');
        break;
      }
      case 'yank': {
        const D = 0.8, k = clamp(st / D, 0, 1), e = easeOut(k);
        G.rodA = lerp(-1.05, -1.6, easeOut(clamp(st / 0.25, 0, 1)));
        G.bend = lerp(7, 2, k);
        const tip = rodGeom().tip;
        const off = hangOff(c);
        const hx = tip.x, hy = tip.y + 5 + off;
        c.x = lerp(G.y0.x, hx, e);
        c.y = lerp(G.y0.y, hy, e) - Math.sin(k * Math.PI) * 26;
        c.rot = lerp(0, hangRot(c) + TAU * G.spin, e);
        G.pull = attachWorld(c);
        if (k >= 1) { c.rot = hangRot(c); setState('show'); }
        break;
      }
      case 'show': {
        G.rodA = -1.5 + Math.sin(S.t * 1.2) * 0.04; G.bend = 2;
        const tip = rodGeom().tip;
        const sw = Math.sin(S.t * 2.6) * 0.2 + Math.sin(S.t * 7) * 0.04;
        const L = 5, off = hangOff(c);
        const ax = tip.x - Math.sin(sw) * L, ay = tip.y + Math.cos(sw) * L;
        c.x = ax - Math.sin(sw) * off; c.y = ay + Math.cos(sw) * off;
        c.rot = hangRot(c) + sw;
        G.pull = { x: ax, y: ay };
        c.swimK = 1.4;
        if (Math.random() < dt * 4) spark(c.x + rand(-6, 6), c.y + rand(-8, 8), c.kind === 'moonfish' ? [180, 210, 255] : undefined);
        if (!G.cardOpen && st > 0.3) {
          G.cardOpen = true;
          UI.openCard(c, { fresh: G.fresh, when: 'at ' + phaseOf(S.hour) });
          if (G.fresh) {
            const n = creatures.filter((k2) => UI.isCaught(k2.id)).length;
            UI.toast(n === creatures.length ? 'Every story caught! The old man tips his hat.' : `New entry in the log · ${n}/${creatures.length}`);
          }
        }
        break;
      }
      case 'release': {
        c.vy += 230 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
        c.rot = lerp(c.rot, 0, dt * 3);
        G.rodA = lerp(G.rodA, -0.85, dt * 3); G.bend = lerp(G.bend, 0, dt * 5);
        const k = clamp(st / 0.7, 0, 1), ib = idleBob();
        G.bob.vis = true; G.line = 'slack';
        G.bob.x = lerp(G.b0.x, ib.x, k); G.bob.y = lerp(G.b0.y, WL, k) - Math.sin(k * Math.PI) * 14;
        if (!c.splashed && c.y > WL + 1) {
          c.splashed = true; splash(c.x, WL, 12, 0.7); ripple(c.x, true); SFX.plop(0.8);
          c.state = 'swim'; c.rot = 0;
          if (c.kind === 'bottle') { c.y = WL - 1; }
          else { c.z = zOf(c.y); c.zT = rand(c.def.zone[0], c.def.zone[1]); c.flee = 1.6; c.dir = c.vx > 0 ? 1 : -1; }
          if (c.kind === 'boot') c.x = clamp(c.x, 20, W - 20);
          if (c.kind === 'bottle') c.x = clamp(c.x, DOCK_END + 24, W - 36);
        }
        if (st > 0.75 && c.splashed) setState('idle');
        if (st > 3) { c.state = 'swim'; setState('idle'); }
        break;
      }
    }
  }

  // ------------------------------------------------------------- hinting
  let hintStage = 0;
  function maybeHint() {
    const n = creatures.filter((c) => UI.isCaught(c.id)).length;
    if (n === 0) UI.setHint('Click a fish to cast your line');
    else if (hintStage === 0) { UI.setHint('Tip: click the sun or moon to change the time of day'); hintStage = 1; }
    else if (hintStage === 1) { UI.setHint('Everything you catch goes in the Log · press L'); hintStage = 2; }
    else if (n < creatures.length && hintStage === 2) { UI.setHint('Some fish only come out after dark…'); hintStage = 3; }
    else UI.setHint('');
  }

  // ------------------------------------------------------------ time
  function cycleTime() {
    const h = S.hour;
    let target = ANCHORS[0][0];
    for (const [ah] of ANCHORS) { if (ah > h + 0.3) { target = ah; break; } }
    setHour(target);
    SFX.chime();
  }
  function setHour(target) {
    S.hourFrom = S.hour;
    S.hourDelta = ((target - S.hour) % 24 + 24) % 24;
    S.hourAnim = 0;
    S.offset = target - realHour();
    if (hintStage < 2 && UI.isCaught && creatures.some((c) => UI.isCaught(c.id))) { hintStage = 1; }
  }
  function updateTime(dt) {
    if (S.hourAnim < 1) {
      S.hourAnim = Math.min(1, S.hourAnim + dt / 2.6);
      S.hour = (S.hourFrom + S.hourDelta * easeIO(S.hourAnim)) % 24;
    } else {
      S.hour = ((realHour() + S.offset) % 24 + 24) % 24;
    }
    const ph = phaseOf(S.hour);
    if (ph !== S.phase) { S.phase = ph; UI.setTime(ph); }
  }
  function celestial(h) {
    const out = { sun: null, moon: null };
    const sp = (h - 5.4) / 13.6;
    if (sp > 0 && sp < 1) out.sun = { x: Math.round(W * (0.1 + 0.8 * sp)), y: Math.round(HZ + 6 - Math.sin(sp * Math.PI) * Math.max(20, HZ - 42)) };
    const mp = (((h - 18.6) % 24) + 24) % 24 / 11.2;
    if (mp > 0 && mp < 1) out.moon = { x: Math.round(W * (0.12 + 0.76 * mp)), y: Math.round(HZ + 6 - Math.sin(mp * Math.PI) * Math.max(20, HZ - 40)) };
    return out;
  }

  // ------------------------------------------------------------ drawing
  function disc(g, cx, cy, r) {
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
      g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }
  const q = (v, s) => clamp(Math.round(v / s) * s, 0, 255);

  function rebuildBG(pal) {
    const img = bgX.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) {
      let c, step;
      if (y < HZ) {
        const k = y / Math.max(1, HZ - 1);
        c = k < 0.6 ? mix(pal.skyTop, pal.skyMid, k / 0.6) : mix(pal.skyMid, pal.skyBot, (k - 0.6) / 0.4);
        step = 9;
      } else if (y >= WL) {
        const k = (y - WL) / Math.max(1, H - WL);
        c = mix(pal.waterTop, pal.waterDeep, Math.pow(k, 0.8));
        step = 9;
      } else { c = pal.waterSurf; step = 8; }
      for (let x = 0; x < W; x++) {
        const b = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * step;
        const i = (y * W + x) * 4;
        d[i] = q(c[0] + b, step); d[i + 1] = q(c[1] + b, step); d[i + 2] = q(c[2] + b, step); d[i + 3] = 255;
      }
    }
    bgX.putImageData(img, 0, 0);
  }

  function drawSky(pal, t) {
    const g = skyX;
    g.drawImage(bgC, 0, 0, W, HZ + 1, 0, 0, W, HZ + 1);
    // stars
    if (pal.stars > 0.02) {
      for (const s of stars) {
        const a = pal.stars * s.b * (0.55 + 0.45 * Math.sin(t * 1.7 + s.ph));
        g.fillStyle = `rgba(255,250,230,${a})`;
        g.fillRect(s.x, s.y, 1, 1);
        if (s.big && a > 0.5) { g.fillStyle = `rgba(255,250,230,${a * 0.4})`; g.fillRect(s.x - 1, s.y, 3, 1); g.fillRect(s.x, s.y - 1, 1, 3); }
      }
      if (shooting) {
        const k = shooting.life / 0.8;
        for (let i = 0; i < 10; i++) {
          g.fillStyle = `rgba(255,255,240,${(1 - k) * (1 - i / 10) * pal.stars})`;
          g.fillRect(Math.round(shooting.x - k * 60 + i * 2), Math.round(shooting.y + k * 24 - i * 0.8), 1, 1);
        }
      }
    }
    // sun & moon
    const cel = celestial(S.hour);
    if (cel.sun) {
      const { x, y } = cel.sun, col = pal.sun;
      g.fillStyle = css(col, 0.1); disc(g, x, y, 15);
      g.fillStyle = css(col, 0.16); disc(g, x, y, 11);
      g.fillStyle = css(col); disc(g, x, y, 7);
      g.fillStyle = css(mix(col, [255, 255, 255], 0.55)); disc(g, x - 1, y - 1, 4);
    }
    if (cel.moon) {
      const { x, y } = cel.moon;
      g.fillStyle = 'rgba(200,215,255,0.07)'; disc(g, x, y, 16);
      g.fillStyle = 'rgba(200,215,255,0.12)'; disc(g, x, y, 10);
      g.fillStyle = '#f2eed2'; disc(g, x, y, 6);
      g.fillStyle = '#d6d0b0';
      g.fillRect(x - 2, y - 2, 2, 2); g.fillRect(x + 2, y + 1, 2, 1); g.fillRect(x - 1, y + 3, 1, 1); g.fillRect(x + 1, y - 3, 1, 1);
    }
    S.cel = cel;
    // clouds
    for (const c of clouds) {
      g.fillStyle = css(pal.cloudShade);
      for (const b of c.blobs) disc(g, Math.round(c.x + b.dx), Math.round(c.y + b.dy + 1), Math.round(b.rr));
      g.fillStyle = css(pal.cloud);
      for (const b of c.blobs) disc(g, Math.round(c.x + b.dx - 1), Math.round(c.y + b.dy - 0.5), Math.round(b.rr - 0.5));
    }
    // mountains
    const haze = mix(pal.haze, pal.skyBot, 0.25);
    g.fillStyle = css(haze);
    for (let x = 0; x < W; x++) g.fillRect(x, mtnHaze[x], 1, HZ - mtnHaze[x] + 1);
    for (let x = 0; x < W; x++) {
      const top = mtnFar[x], ht = HZ - top;
      const slope = mtnFar[Math.min(W - 1, x + 2)] - mtnFar[Math.max(0, x - 2)];
      g.fillStyle = css(pal.mtnFar); g.fillRect(x, top, 1, ht + 1);
      if (slope > 0 && ht > 6) { g.fillStyle = css(pal.mtnLit); g.fillRect(x, top, 1, Math.min(ht - 2, 4 + Math.round(ht * 0.25))); }
      if (ht > 17) { g.fillStyle = css(pal.snow); g.fillRect(x, top, 1, Math.min(3, Math.round((ht - 16) * 0.5) + ((x * 7) % 3 === 0 ? 1 : 0))); }
    }
    g.fillStyle = css(pal.trees);
    for (let x = 0; x < W; x++) if (mtnNear[x] < HZ + 1) g.fillRect(x, mtnNear[x], 1, HZ - mtnNear[x] + 1);
    // birds
    if (birds) {
      g.fillStyle = css(pal.bird);
      for (const b of birds.list) {
        const x = Math.round(birds.x + b.dx), y = Math.round(birds.y + b.dy + Math.sin(t * 2 + b.ph));
        const up = Math.sin(t * 9 + b.ph) > 0;
        g.fillRect(x, y, 1, 1);
        g.fillRect(x - 1, y + (up ? -1 : 0), 1, 1); g.fillRect(x + 1, y + (up ? -1 : 0), 1, 1);
        g.fillRect(x - 2, y + (up ? -2 : 1), 1, 1); g.fillRect(x + 2, y + (up ? -2 : 1), 1, 1);
      }
    }
  }

  function drawLake(pal, t) {
    const bandH = WL - HZ;
    for (let r = 0; r < bandH; r++) {
      const y = HZ + r;
      const sy = clamp(HZ - 1 - Math.floor(r * 1.9), 0, HZ - 1);
      const ox = Math.round(Math.sin(t * 1.4 + r * 0.9) * (0.4 + r * 0.12));
      ctx.drawImage(skyC, 0, sy, W, 1, ox, y, W, 1);
      if (ox > 0) ctx.drawImage(skyC, 0, sy, 1, 1, 0, y, ox, 1);
      else if (ox < 0) ctx.drawImage(skyC, W - 1, sy, 1, 1, W + ox, y, -ox, 1);
    }
    ctx.fillStyle = css(pal.waterSurf, 0.5); ctx.fillRect(0, HZ, W, bandH);
    ctx.fillStyle = css(pal.waterLine, 0.28); ctx.fillRect(0, HZ, W, 1);
    // glitter path from sun / moon
    const cel = S.cel || {};
    const src = cel.sun && cel.sun.y < HZ + 4 ? { x: cel.sun.x, col: pal.sun, a: 0.75 } : cel.moon && cel.moon.y < HZ + 4 ? { x: cel.moon.x, col: [240, 236, 210], a: 0.55 } : null;
    if (src) {
      for (let r = 1; r < bandH; r++) {
        if (Math.sin(t * 5 + r * 2.3) < -0.35) continue;
        const w = Math.max(1, Math.round((3 + r * 0.55) * (0.55 + 0.45 * Math.sin(t * 3.3 + r * 1.7))));
        const ox = Math.round(Math.sin(t * 1.4 + r * 0.9) * 1.5);
        ctx.fillStyle = css(src.col, src.a * (1 - r / bandH * 0.5));
        ctx.fillRect(src.x - (w >> 1) + ox, HZ + r, w, 1);
      }
    }
    // little horizontal sparkles
    ctx.fillStyle = css(pal.waterLine, 0.35);
    for (let i = 0; i < W / 18; i++) {
      const x = ((i * 53 + Math.floor(t * 3) * 17) % W);
      const y = HZ + 2 + ((i * 7) % (bandH - 3));
      if (Math.sin(t * 2 + i) > 0.3) ctx.fillRect(x, y, 2 + (i % 3), 1);
    }
  }

  function drawUnderwaterBG(pal, t) {
    ctx.drawImage(bgC, 0, WL, W, H - WL, 0, WL, W, H - WL);
    if (pal.day > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      const len = (SEABED - WL) * 0.92;
      for (let i = 0; i < 4; i++) {
        const x0 = ((i * W / 3.4 + t * 2.2 + i * 37) % (W + 90)) - 45;
        const wid = 5 + (i % 3) * 3;
        const flick = 0.7 + 0.3 * Math.sin(t * 0.7 + i * 2);
        for (let s = 0; s < len; s += 2) {
          const a = 0.06 * pal.day * (1 - s / len) * flick;
          ctx.fillStyle = `rgba(255,250,215,${a})`;
          ctx.fillRect(Math.round(x0 + s * 0.38), WL + s, wid, 2);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = css(pal.waterLine, 0.22);
    for (const m of motes) ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
    // distant rock silhouettes
    ctx.fillStyle = css(mix(pal.waterDeep, pal.waterTop, 0.25), 0.8);
    for (let x = 0; x < W; x++) {
      const h = Math.max(0, Math.round(10 + Math.sin(x * 0.045 + 2) * 7 + Math.sin(x * 0.11) * 3));
      ctx.fillRect(x, SEABED - h, 1, h);
    }
  }

  function drawSeabed(g, pal, t) {
    const sand = mix(pal.sand, pal.waterDeep, 0.25), sandD = mix(sand, pal.waterDeep, 0.35), sandL = mix(sand, [255, 255, 255], 0.12);
    for (let x = 0; x < W; x++) {
      const top = sandTop[x];
      g.fillStyle = css(sandL); g.fillRect(x, top, 1, 1);
      g.fillStyle = css(sand); g.fillRect(x, top + 1, 1, H - top);
    }
    g.fillStyle = css(sandD);
    for (let y = SEABED + 2; y < H; y += 2) for (let x = (y * 3) % 7; x < W; x += 7) g.fillRect(x, y, 1, 1);
    if (pal.day > 0.2) {
      g.fillStyle = `rgba(255,255,220,${0.35 * pal.day})`;
      for (let x = 0; x < W; x++) if (Math.sin(x * 0.31 + t * 1.8) * Math.sin(x * 0.17 - t * 1.2) > 0.72) g.fillRect(x, sandTop[x], 1, 1);
    }
    for (const r of rocks) {
      const base = mix([90, 100, 100], pal.waterDeep, 0.45 + r.s * 0.2);
      g.fillStyle = css(base);
      for (let dy = 0; dy < r.h; dy++) { const w = Math.round(r.w * Math.sqrt(1 - Math.pow(dy / r.h, 2))); g.fillRect(r.x - w, sandTop[clamp(r.x, 0, W - 1)] - dy, w * 2 + 1, 1); }
      g.fillStyle = css(mix(base, [255, 255, 255], 0.15));
      g.fillRect(r.x - Math.round(r.w * 0.4), sandTop[clamp(r.x, 0, W - 1)] - r.h + 1, Math.max(1, Math.round(r.w * 0.6)), 1);
    }
    // anchor
    const ax = Math.round(W * 0.86);
    if (ax < W - 6) SP.drawMap(g, SP.MAPS.anchor, { a: css(mix(hex('#5a4a40'), pal.waterDeep, 0.3)) }, ax - 4, sandTop[ax] - 8, 0, 0);
  }

  function drawSeaweed(g, pal, t, front) {
    const base = pal.plant;
    for (const s of seaweed) {
      if (s.front !== front) continue;
      const col = mix(base, s.kelp ? [120, 110, 40] : [80, 160, 90], 0.2 + s.shade * 0.25);
      const lite = mix(col, [255, 255, 255], 0.18);
      const bottom = sandTop[clamp(s.x, 0, W - 1)] + 1;
      for (let i = 0; i < s.h; i++) {
        const k = i / s.h;
        const x = Math.round(s.x + Math.sin(t * 1.3 + i * 0.22 + s.ph) * k * 3.2);
        g.fillStyle = css(i % 6 === 0 ? lite : col);
        g.fillRect(x, bottom - i, k < 0.4 ? 2 : 1, 1);
        if (s.kelp && i % 5 === 3) g.fillRect(x + (i % 10 < 5 ? 1 : -1) * 2, bottom - i, 2, 1);
      }
    }
  }

  function drawDock(g, pal) {
    // pilings
    for (let px = DOCK_END - 5; px > -4; px -= 26) {
      g.fillStyle = '#4a3020'; g.fillRect(px, DECK + 3, 3, SEABED - DECK);
      g.fillStyle = '#6a4630'; g.fillRect(px, DECK + 3, 1, SEABED - DECK);
      g.fillStyle = '#3f6a3a'; for (let y = WL; y < WL + 9; y += 2) g.fillRect(px + ((y >> 1) % 2 ? 0 : 2), y, 1, 2);
      g.fillStyle = '#c8c0a8'; g.fillRect(px + 1, WL + 12, 1, 1); g.fillRect(px + 2, WL + 15, 1, 1);
    }
    // deck
    g.fillStyle = '#b8895a'; g.fillRect(0, DECK, DOCK_END, 1);
    g.fillStyle = '#8a5e36'; g.fillRect(0, DECK + 1, DOCK_END, 2);
    g.fillStyle = '#5a3a20'; for (let x = DOCK_END - 1; x > 0; x -= 7) g.fillRect(x, DECK + 1, 1, 2);
    g.fillStyle = '#2e1c10'; g.fillRect(0, DECK + 3, DOCK_END, 1);
    // end post + lantern
    const px = DOCK_END - 4;
    g.fillStyle = '#4a3020'; g.fillRect(px, DECK - 15, 3, 15);
    g.fillStyle = '#6a4630'; g.fillRect(px, DECK - 15, 1, 15);
    g.fillStyle = '#3a2416'; g.fillRect(px - 1, DECK - 16, 5, 1);
    g.fillStyle = '#2a1a10'; g.fillRect(px + 3, DECK - 14, 4, 1); g.fillRect(px + 6, DECK - 13, 1, 1);
    const lx = px + 5, ly = DECK - 12;
    const lit = pal.glow > 0.15;
    g.fillStyle = '#2a1a10'; g.fillRect(lx, ly, 3, 1); g.fillRect(lx, ly + 5, 3, 1);
    g.fillStyle = lit ? '#ffd27a' : '#a89878'; g.fillRect(lx, ly + 1, 3, 4);
    g.fillStyle = lit ? '#fff4c8' : '#c8b898'; g.fillRect(lx + 1, ly + 2, 1, 2);
    S.lantern = { x: lx + 1, y: ly + 3 };
    // rope coil
    g.fillStyle = '#c8a870'; g.fillRect(px - 6, DECK - 2, 5, 1); g.fillRect(px - 7, DECK - 1, 7, 1);
    g.fillStyle = '#9a7a48'; g.fillRect(px - 5, DECK - 1, 3, 1);
    // tackle box
    const tb = FX - 28;
    if (tb > 2) {
      g.fillStyle = '#2f5a42'; g.fillRect(tb, DECK - 4, 8, 4);
      g.fillStyle = '#3f7a5a'; g.fillRect(tb, DECK - 4, 8, 1);
      g.fillStyle = '#c8b070'; g.fillRect(tb + 3, DECK - 3, 2, 1);
    }
    // bucket (shows your catch count)
    const bx = FX - 19;
    if (bx > 2) {
      const n = Math.min(3, creatures.filter((c) => UI.isCaught(c.id)).length);
      const tails = [[1, -2], [4, -3], [2, -3]];
      for (let i = 0; i < n; i++) { g.fillStyle = ['#e0584a', '#f5b83a', '#7ab8e8'][i]; g.fillRect(bx + tails[i][0], DECK - 6 + tails[i][1], 2, 1); g.fillRect(bx + tails[i][0] + (i % 2), DECK - 7 + tails[i][1], 1, 1); }
      g.fillStyle = '#8a96a0'; g.fillRect(bx, DECK - 6, 7, 6);
      g.fillStyle = '#b4c0c8'; g.fillRect(bx, DECK - 6, 7, 1); g.fillRect(bx + 1, DECK - 5, 1, 4);
      g.fillStyle = '#5a6670'; g.fillRect(bx + 6, DECK - 5, 1, 5);
      g.fillStyle = '#5a6670'; g.fillRect(bx - 1, DECK - 9, 1, 3); g.fillRect(bx + 7, DECK - 9, 1, 3); g.fillRect(bx, DECK - 10, 7, 1);
    }
  }

  function drawCat(g, t) {
    const jy = cat.jump > 0 ? -Math.round(Math.sin(cat.jump / 0.35 * Math.PI) * 4) : 0;
    const x = CATX, y = DECK - 10 + jy;
    const col = { o: SP.CAT.o, O: SP.CAT.O };
    SP.drawMap(g, SP.MAPS.cat, col, x, y, 0, 0);
    if (cat.ear > 0) { g.clearRect(x + 4, y, 1, 1); }
    // tail
    g.fillStyle = SP.CAT.o;
    const sw = Math.sin(t * (cat.excite > 0 ? 9 : 2)) * (cat.excite > 0 ? 2 : 1.4);
    const pts = [[6, 9], [7, 9], [8, 8], [9, 7], [9, 6], [9, 5], [10, 4]];
    pts.forEach(([px, py], i) => g.fillRect(x + px + Math.round(sw * (i / pts.length)), y + py, 1, 1));
    if (cat.excite > 0.6) { g.fillStyle = '#ffffff'; g.fillRect(x + 2, y - 6, 1, 3); g.fillRect(x + 2, y - 2, 1, 1); }
    for (const h of hearts) {
      g.fillStyle = `rgba(255,120,150,${Math.min(1, h.life)})`;
      const hx = Math.round(h.x), hy = Math.round(h.y);
      g.fillRect(hx, hy, 1, 1); g.fillRect(hx + 2, hy, 1, 1); g.fillRect(hx - 1, hy + 1, 5, 1); g.fillRect(hx, hy + 2, 3, 1); g.fillRect(hx + 1, hy + 3, 1, 1);
    }
  }

  function drawFisherman(g, t) {
    const map = SP.MAPS.fisherman, col = SP.FISHER;
    const breathe = Math.sin(t * 1.6) > 0.55 ? 1 : 0;
    const lean = (G.state === 'reel' || G.state === 'yank') ? -1 : G.state === 'cast' && G.st < 0.25 ? 1 : 0;
    const jerk = G.state === 'bite' ? -1 : 0;
    for (let r = 0; r < map.length; r++) {
      const row = map[r];
      const dy = r <= 8 ? -breathe + jerk : r <= 17 ? jerk * (r < 12 ? 1 : 0) : 0;
      const dx = r <= 17 ? lean : 0;
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        g.fillStyle = col[ch];
        g.fillRect(FX + c + dx, FY + r + dy, 1, 1);
      }
    }
    // plaid lines on the jacket arms
    g.fillStyle = '#d8b04a';
    g.fillRect(FX + 2 + lean, FY + 12, 1, 1); g.fillRect(FX + 13 + lean, FY + 11, 1, 1);
  }

  function plot(g, x, y) { g.fillRect(Math.round(x), Math.round(y), 1, 1); }

  function drawRodAndLine(g) {
    const geo = rodGeom();
    const { P: P0, ctrl, tip, dx, dy } = geo;
    // butt / cork handle behind the hand
    g.fillStyle = '#c49a5a';
    for (let i = 1; i <= 4; i++) plot(g, P0.x - dx * i, P0.y - dy * i);
    for (let s = 0; s <= 1; s += 1 / 70) {
      const x = (1 - s) * (1 - s) * P0.x + 2 * (1 - s) * s * ctrl.x + s * s * tip.x;
      const y = (1 - s) * (1 - s) * P0.y + 2 * (1 - s) * s * ctrl.y + s * s * tip.y;
      g.fillStyle = s < 0.1 ? '#c49a5a' : s < 0.5 ? '#3a2818' : '#5a4430';
      plot(g, x, y);
      if (s < 0.35) plot(g, x + 1, y);
    }
    g.fillStyle = '#d8d0c0'; plot(g, tip.x, tip.y);
    // reel
    g.fillStyle = '#8a96a0'; g.fillRect(Math.round(P0.x + dx * 5) - 1, Math.round(P0.y + dy * 5) + 1, 3, 2);
    g.fillStyle = '#c8d0d8'; plot(g, P0.x + dx * 5 + (G.state === 'reel' ? Math.round(Math.sin(S.t * 30)) : 0), P0.y + dy * 5 + 2);
    // line
    let end = null, taut = false;
    if (G.line === 'fish' || G.state === 'yank' || G.state === 'show') { end = G.pull; taut = true; }
    else if (G.bob.vis) end = { x: G.bob.x, y: G.bob.y - 3 };
    if (end) {
      g.fillStyle = 'rgba(235,235,245,0.75)';
      const mx = (tip.x + end.x) / 2, my = (tip.y + end.y) / 2 + (taut ? 0 : Math.min(14, Math.abs(end.x - tip.x) * 0.25));
      const n = Math.ceil(Math.hypot(end.x - tip.x, end.y - tip.y) * 1.3) + 2;
      for (let i = 0; i <= n; i++) {
        const s = i / n;
        plot(g, (1 - s) * (1 - s) * tip.x + 2 * (1 - s) * s * mx + s * s * end.x, (1 - s) * (1 - s) * tip.y + 2 * (1 - s) * s * my + s * s * end.y);
      }
    }
    // hook line under the bobber
    if (G.line === 'bobber' && G.bob.vis) {
      g.fillStyle = 'rgba(235,235,245,0.55)';
      for (let y = WL + 1; y < G.hookCur; y++) plot(g, G.bob.x, y);
      g.fillStyle = '#c8ccd4'; plot(g, G.bob.x + 1, G.hookCur); plot(g, G.bob.x + 1, G.hookCur - 1);
    }
    // bobber
    if (G.bob.vis) {
      const bx = Math.round(G.bob.x) - 1, by = Math.round(G.bob.y) - 4;
      g.fillStyle = '#2a1a10'; g.fillRect(bx + 1, by - 1, 1, 1);
      g.fillStyle = '#e8443a'; g.fillRect(bx, by, 3, 2);
      g.fillStyle = '#ff8070'; g.fillRect(bx, by, 1, 1);
      g.fillStyle = '#f4f4f4'; g.fillRect(bx, by + 2, 3, 2);
    }
  }

  function drawExcl(g) {
    if (G.excl <= 0) return;
    const x = FX + 7, y = FY - 10 - (Math.sin(S.t * 20) > 0 ? 1 : 0);
    g.fillStyle = '#1a1020'; g.fillRect(x - 1, y - 1, 3, 7); g.fillRect(x - 1, y + 6, 3, 3);
    g.fillStyle = '#ffe14a'; g.fillRect(x, y, 1, 5); g.fillRect(x, y + 7, 1, 1);
  }

  function drawReedsAndPads(g, pal, t) {
    for (const p of pads) {
      const y = WL - 1 + Math.round(Math.sin(t * 1.3 + p.x) * 0.4);
      g.fillStyle = css(mix(hex('#3f8a4a'), pal.trees, 0.25));
      g.fillRect(p.x - (p.w >> 1), y, p.w, 1);
      g.fillStyle = css(mix(hex('#6ab05a'), pal.trees, 0.25));
      g.fillRect(p.x - (p.w >> 1) + 1, y - 1, p.w - 3, 1);
      if (p.flower) { g.fillStyle = '#f4a6c8'; g.fillRect(p.x - 1, y - 2, 3, 1); g.fillRect(p.x, y - 3, 1, 1); g.fillStyle = '#ffe08a'; g.fillRect(p.x, y - 2, 1, 1); }
    }
    for (const r of reeds) {
      const col = mix(hex('#5a7a3a'), pal.trees, 0.35);
      for (let i = 0; i < r.h; i++) {
        const sway = Math.round(Math.sin(t * 1.2 + r.ph) * (i / r.h) * 2);
        g.fillStyle = css(col); g.fillRect(r.x + sway, WL - i, 1, 1);
        if (r.cat && i >= r.h - 4) { g.fillStyle = css(mix(hex('#6a4426'), pal.trees, 0.3)); g.fillRect(r.x + sway - (i < r.h - 1 ? 0 : 0), WL - i, 2, 1); }
      }
    }
  }

  function drawCrab(g) {
    const x = Math.round(crab.x) - 3, y = sandTop[clamp(Math.round(crab.x), 0, W - 1)] - 4;
    const walk = crab.wait < 0 ? (Math.floor(crab.t * 10) % 2) : 0;
    const snap = crab.snap > 0 && Math.floor(crab.t * 12) % 2 ? 1 : 0;
    SP.drawMap(g, SP.MAPS.crab, SP.CRAB, x, y - snap, 0, 0);
    g.fillStyle = '#1a1020'; g.fillRect(x + 2, y + 1, 1, 1); g.fillRect(x + 4, y + 1, 1, 1);
    if (walk) { g.clearRect(x, y + 4, 7, 1); g.fillStyle = SP.CRAB.l; g.fillRect(x + 1, y + 4, 1, 1); g.fillRect(x + 3, y + 4, 1, 1); g.fillRect(x + 5, y + 4, 1, 1); }
    S.crabBox = { x, y: y - 2, w: 7, h: 7 };
  }

  function drawParticles(g, pal) {
    for (const r of ripples) {
      g.fillStyle = css(pal.waterLine, 0.7 * r.life);
      const rr = Math.round(r.r);
      g.fillRect(Math.round(r.x - rr), WL, 2, 1); g.fillRect(Math.round(r.x + rr - 1), WL, 2, 1);
      g.fillRect(Math.round(r.x - rr * 0.6), WL - 1, 1, 1); g.fillRect(Math.round(r.x + rr * 0.6), WL - 1, 1, 1);
    }
    for (const p of parts) { g.fillStyle = p.col ? '#ffffff' : css(pal.waterLine); g.fillRect(Math.round(p.x), Math.round(p.y), 1, p.vy < 0 ? 2 : 1); }
    g.fillStyle = css(pal.waterLine, 0.75);
    for (const b of bubbles) {
      const x = Math.round(b.x + Math.sin(b.ph) * 1.2), y = Math.round(b.y);
      if (b.r) { g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1); }
      else g.fillRect(x, y, 1, 1);
    }
  }

  function glowAt(x, y, r, col, a) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 3; i >= 1; i--) { ctx.fillStyle = css(col, a * (4 - i) / 3 * 0.55); disc(ctx, Math.round(x), Math.round(y), Math.max(1, Math.round(r * i / 3))); }
    ctx.globalCompositeOperation = 'source-over';
  }

  function render(pal) {
    const t = S.t;
    ctx.save();
    if (G.shake > 0) ctx.translate(Math.round(rand(-G.shake, G.shake)), Math.round(rand(-G.shake, G.shake)));
    drawSky(pal, t);
    ctx.drawImage(skyC, 0, 0, W, HZ, 0, 0, W, HZ);
    drawLake(pal, t);
    drawUnderwaterBG(pal, t);

    // foreground layer (gets tinted by time of day)
    const g = fgX;
    g.clearRect(0, 0, W, H);
    drawSeabed(g, pal, t);
    drawSeaweed(g, pal, t, false);
    drawDock(g, pal);
    drawCrab(g);
    for (const c of creatures) if (!isAir(c) && c.y >= WL - 4) drawCreature(g, c);
    drawSeaweed(g, pal, t, true);
    drawReedsAndPads(g, pal, t);
    drawCat(g, t);
    drawFisherman(g, t);
    drawRodAndLine(g);
    for (const c of creatures) if (isAir(c) || c.y < WL - 4) drawCreature(g, c);
    drawParticles(g, pal);
    drawExcl(g);
    if (pal.tintA > 0.01) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = css(pal.tint, pal.tintA);
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(fgC, 0, 0);

    // underwater haze + surface line
    ctx.fillStyle = css(pal.waterTop, 0.14); ctx.fillRect(0, WL + 1, W, H - WL - 1);
    for (let x = 0; x < W; x++) {
      const crest = Math.sin(x * 0.21 + t * 2.1) + Math.sin(x * 0.07 - t * 1.3) * 0.6;
      ctx.fillStyle = css(pal.waterLine, crest > 0.9 ? 0.95 : 0.5);
      ctx.fillRect(x, WL - (crest > 1.15 ? 1 : 0), 1, 1);
    }
    ctx.fillStyle = css(pal.waterLine, 0.12); ctx.fillRect(0, WL + 1, W, 2);

    // glows (additive, untinted)
    if (pal.glow > 0.05 && S.lantern) {
      const f = 0.9 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.04;
      glowAt(S.lantern.x, S.lantern.y, 26, [255, 180, 90], 0.16 * pal.glow * f);
      glowAt(S.lantern.x, S.lantern.y, 7, [255, 220, 150], 0.3 * pal.glow * f);
      ctx.globalCompositeOperation = 'lighter';
      for (let r = 1; r < 10; r += 2) {
        if (Math.sin(t * 4 + r) < -0.3) continue;
        ctx.fillStyle = `rgba(255,190,100,${0.4 * pal.glow * (1 - r / 10)})`;
        ctx.fillRect(S.lantern.x - 1 + Math.round(Math.sin(t * 2 + r) * 1.5), WL - r, 3, 1);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (pal.glow > 0.3) {
      for (const f of fireflies) {
        const a = Math.max(0, Math.sin(t * 2 + f.ph)) * pal.glow;
        if (a < 0.05) continue;
        glowAt(f.x, f.y, 4, [200, 255, 120], 0.25 * a);
        ctx.fillStyle = `rgba(240,255,180,${a})`; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
      }
    }
    for (const c of creatures) {
      if (c.kind === 'angler') {
        const l = SP.lureLocal(c, t), p = toWorld(c, l.x, l.y);
        glowAt(p.x, p.y, 6, hex(SP.ANGLER[c.variant % SP.ANGLER.length].lure), 0.12 + 0.2 * (1 - pal.day));
      } else if (c.kind === 'moonfish' && c.alpha > 0.05) {
        glowAt(c.x, c.y, 14, [150, 190, 255], 0.16 * c.alpha);
      } else if (c.kind === 'jelly' && pal.glow > 0.3) {
        glowAt(c.x, c.y - 3, 8, [255, 160, 230], 0.08 * pal.glow);
      } else if (c.kind === 'koi' && c.state === 'swim' && Math.random() < 0.02) {
        spark(c.x + rand(-6, 6), c.y + rand(-3, 3));
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const s of sparks) {
      ctx.fillStyle = css(s.col, Math.min(1, s.life * 1.5));
      const x = Math.round(s.x), y = Math.round(s.y);
      ctx.fillRect(x, y, 1, 1);
      if (s.life > 0.6) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  // -------------------------------------------------------------- input
  let mouse = null;
  const toLogical = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / SC, y: (e.clientY - r.top) / SC }; };
  function creatureAt(p) {
    let best = null, bd = 1e9;
    for (const c of creatures) {
      if (!catchable(c)) continue;
      const hw = c.def.w / 2 + 4, hh = c.def.h / 2 + 4;
      if (Math.abs(p.x - c.x) <= hw && Math.abs(p.y - c.y) <= hh) {
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (d < bd) { bd = d; best = c; }
      }
    }
    return best;
  }
  const inBox = (p, x, y, w, h) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  function celestialAt(p) {
    const cel = S.cel || {};
    for (const k of ['sun', 'moon']) { const o = cel[k]; if (o && Math.hypot(p.x - o.x, p.y - o.y) < 12) return k; }
    return null;
  }
  function hoverCheck() {
    if (!mouse) return;
    const p = mouse;
    let hov = null;
    if (G.state === 'idle' && !UI.cardOpen) hov = creatureAt(p);
    for (const c of creatures) c.hover = c === hov;
    if (hov) {
      const caughtAlready = UI.isCaught(hov.id);
      const sp = SP.SPECIES[hov.kind];
      UI.tip(caughtAlready ? UI.titleOf(hov) : SP.speciesName(hov.kind, hov.variant), caughtAlready ? `${SP.speciesName(hov.kind, hov.variant)} · caught before` : `${sp.cat} · click to cast`, hov.x * SC, (hov.y - hov.def.h / 2 - 3) * SC);
    } else UI.tip(null);
    const clickable = hov || celestialAt(p) || inBox(p, FX, FY, 16, 29) || inBox(p, CATX - 1, DECK - 11, 12, 12) || (S.crabBox && inBox(p, S.crabBox.x - 2, S.crabBox.y - 2, 11, 10));
    cv.style.cursor = clickable ? 'pointer' : (p.y > WL ? 'crosshair' : 'default');
  }

  const QUIPS = [
    'Patience. They always come round.', 'Best spot on the lake, this.', 'Go on, pick one.', 'The golden one’s lucky. Try it.',
    'Heard there’s something that only comes up at night…', 'Mind the cat. She steals.', 'Been fishing here since before the dock had a name.',
    'The bottle drifts. Someone’s waiting on a reply.', 'Lost a boot down there once. Long story.', 'Quiet, isn’t it? That’s the point.'
  ];
  let quipI = 0;
  function onPointerDown(e) {
    SFX.ensure();
    if (UI.cardOpen) return;
    const p = toLogical(e);
    mouse = p;
    const c = creatureAt(p);
    if (c) { startCatch(c); return; }
    const cel = celestialAt(p);
    if (cel) { cycleTime(); return; }
    if (inBox(p, FX, FY, 16, 29)) { UI.say(QUIPS[quipI++ % QUIPS.length]); SFX.blip(); return; }
    if (inBox(p, CATX - 1, DECK - 11, 12, 12)) { SFX.meow(); cat.jump = 0.35; hearts.push({ x: CATX + 2, y: DECK - 14, life: 1.4 }); return; }
    if (S.crabBox && inBox(p, S.crabBox.x - 2, S.crabBox.y - 2, 11, 10)) { crab.snap = 1.2; crab.wait = -1; crab.dir = p.x < crab.x ? 1 : -1; SFX.snip(); return; }
    if (p.y > WL - 2 && p.y < WL + 6) { splash(p.x, WL, 4, 0.4); ripple(p.x); SFX.plop(0.3); }
    else if (p.y > WL) { for (let i = 0; i < 3; i++) bubble(p.x + rand(-2, 2), p.y + rand(0, 3)); SFX.blip(); }
  }

  // ------------------------------------------------------------- wiring
  function catchById(id) {
    const c = creatures.find((k) => k.id === id);
    if (!c) return;
    if (c.kind === 'moonfish' && S.pal.glow < 0.8) {
      setHour(23); UI.say('Wait for dark… there.', 2400);
    }
    G.queued = id;
  }

  function init() {
    buildCreatures();
    resize();
    for (const c of creatures) c.y = c.kind === 'boot' ? SEABED - 4 : zoneY(c.z);
    S.hour = realHour();
    S.pal = getPalette(S.hour);
    UI.init({
      creatures,
      handlers: {
        onCardClosed() { if (G.state === 'show') setState('release'); },
        onOpenCaught(id) { const c = creatures.find((k) => k.id === id); if (c) UI.openCard(c, { fromLog: true }); },
        onPick: catchById,
        onTime: cycleTime,
        onSound() { UI.setSound(SFX.toggle()); },
        onRevealAll() { maybeHint(); },
        onRandomCast() { const cands = creatures.filter(catchable); if (cands.length) startCatch(pick(cands)); }
      }
    });
    UI.setSound(SFX.on);
    UI.setTime(phaseOf(S.hour));
    G.bob.x = idleBob().x; G.bob.y = WL;
    maybeHint();
    setTimeout(() => UI.say(pick(['Evening. Grab a crate.', 'Fish are biting today.', 'Oh, hello. Pull up a crate.']), 3000), 1600);

    addEventListener('resize', resize);
    cv.addEventListener('pointermove', (e) => { mouse = toLogical(e); });
    cv.addEventListener('pointerleave', () => { mouse = null; UI.tip(null); for (const c of creatures) c.hover = false; });
    cv.addEventListener('pointerdown', onPointerDown);
    requestAnimationFrame(loop);
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    S.t += dt;
    updateTime(dt);
    const pal = (S.pal = getPalette(S.hour));
    const key = Math.round(S.hour * 30) + '|' + W + '|' + H;
    if (key !== S.bgKey) { rebuildBG(pal); S.bgKey = key; }
    for (const c of creatures) updateCreature(c, dt);
    updateGame(dt);
    updateEffects(dt);
    hoverCheck();
    render(pal);
    UI.placeSpeech((FX + 4) * SC, (FY - 2) * SC);
    requestAnimationFrame(loop);
  }

  window.Dock = { catchById, setHour, get state() { return G.state; } };
  init();
})();
