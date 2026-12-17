// Fish Run: a tiny 8-bit endless swimmer. Hold ↑ / ↓ (or touch above / below the fish) to dodge.
(() => {
  const canvas = document.getElementById('game');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Low-res pixel buffer, scaled up crisply.
  const W = 213, H = 64, GROUND = 56;
  const buf = document.createElement('canvas');
  buf.width = W; buf.height = H;
  const g = buf.getContext('2d');

  const sprite = rows => rows.map(r => [...r].map(c => c === 'X'));
  const FISH = [
    sprite([
      '.....XXXX....',
      'X...XXXXXXX..',
      'XX.XXXXXXXXX.',
      'XXXXXXXXX.XXX',
      'XXXXXXXXXXXXX',
      'XX.XXXXXXXXX.',
      'X...XXXXXXX..',
      '.....XXX.....',
    ]),
    sprite([
      '.....XXXX....',
      '....XXXXXXX..',
      'X..XXXXXXXXX.',
      'XXXXXXXXX.XXX',
      'XXXXXXXXXXXXX',
      'X..XXXXXXXXX.',
      '....XXXXXXX..',
      '.....XXX.....',
    ]),
  ];
  const ROCK = [
    sprite(['...XXXX...', '.XXXXXXXX.', 'XXXXXXXXXX']),
    sprite(['..XXX.', '.XXXXX', 'XXXXXX', 'XXXXXX']),
  ];
  const CRAB = [
    sprite(['X.......X', 'XX.X.X.XX', '.XXXXXXX.', 'XXXXXXXXX', '.X.X.X.X.', 'X.......X']),
    sprite(['X.......X', 'XX.X.X.XX', '.XXXXXXX.', 'XXXXXXXXX', 'X.X.X.X.X', '.X.....X.']),
  ];
  const HOOK = sprite(['...X', '...X', 'X..X', 'X..X', '.XX.']);
  const JELLY = [
    sprite(['..XXX..', '.XXXXX.', 'XXXXXXX', 'X.X.X.X', 'X.X.X.X', '.X..X..', '.X...X.']),
    sprite(['..XXX..', '.XXXXX.', 'XXXXXXX', 'X.X.X.X', '.X.X.X.', '.X.X.X.', 'X..X..X']),
  ];
  const TOP = 7; // just below the surface
  const OCTO = [
    sprite([
      '....XXXXXXX....',
      '..XXXXXXXXXXX..',
      '.XXXXXXXXXXXXX.',
      'XXXXXXXXXXXXXXX',
      'XXXX..XXX..XXXX',
      'XXXX.XXXX.XXXXX',
      'XXXXXXXXXXXXXXX',
      '.XXXXXXXXXXXXX.',
      '..XXXXXXXXXXX..',
      '.X.X.X.X.X.X.X.',
      'X..X..X.X..X..X',
      'X.X..X...X..X.X',
      '.X...X...X...X.',
    ]),
    sprite([
      '....XXXXXXX....',
      '..XXXXXXXXXXX..',
      '.XXXXXXXXXXXXX.',
      'XXXXXXXXXXXXXXX',
      'XXXX..XXX..XXXX',
      'XXXX.XXXX.XXXXX',
      'XXXXXXXXXXXXXXX',
      '.XXXXXXXXXXXXX.',
      '..XXXXXXXXXXX..',
      '.X.X.X.X.X.X.X.',
      '.X..X..X..X..X.',
      'X..X...X...X..X',
      '...X.......X...',
    ]),
  ];
  const WHALE = sprite([
    '......XXXXXXXXXX.......XX.',
    '....XXXXXXXXXXXXXX....XXX.',
    '..XXXXXXXXXXXXXXXXXX.XXXX.',
    '.XXX.XXXXXXXXXXXXXXXXXXX..',
    'XXXXXXXXXXXXXXXXXXXXXXX...',
    'XXXXXXXXXXXXXXXXXXXXXX....',
    'XXXXXXXXXXXXXXXXXXXXX.....',
    '.X.....XXXXXXXXXXXX.......',
    '..XXXXXXXXXXXXXXXX........',
    '.......XXXX...............',
    '........XX................',
  ]);
  const EMAIL = ['harrymcgovern', 'college.harvard.edu'].join('@');

  // ---- the octopus's lines; `reveal` unlocks an entry on the page ----
  const SCRIPT = [
    { text: 'OH! A VISITOR. FEW FISH SWIM THIS FAR.' },
    { text: "YOU MUST BE LOOKING FOR HARRY. I'VE KNOWN HIM FOR YEARS." },
    { text: 'BEFORE COLLEGE HE WAS AT PHILLIPS EXETER ACADEMY. HE READ A LOT OF LATIN AND GREEK THERE.', reveal: 'exeter' },
    { text: 'NOW HE IS AN UNDERGRADUATE AT HARVARD UNIVERSITY.', reveal: 'harvard' },
    { text: 'SINCE 2020 HE HAS BEEN PRESIDENT OF THE FIRST NIGHT PROJECT.', reveal: 'firstnight' },
    { text: 'IN 2025 HE WAS A Z FELLOW.', reveal: 'zfellows' },
    { text: "THAT'S ALL I KNOW. NOW SWIM ON, LITTLE FISH." },
  ];
  const WHALE_SCRIPT = [
    { text: 'HELLO THERE, LITTLE FISH! 300? THAT IS A VERY LONG SWIM.' },
    { text: 'HARRY ASKED ME TO PASS SOMETHING ALONG TO ANYONE WHO MADE IT THIS FAR.' },
    { text: 'YOU CAN WRITE TO HIM AT:\n' + EMAIL.toUpperCase().replace('@', '@\u200B'), reveal: 'email' }, // own line; may break after @ on narrow screens
    { text: 'HE WOULD LOVE TO HEAR FROM YOU. SAFE SWIMMING!' },
  ];

  // creatures met along the way, in order
  const MEETS = [
    { at: 127, name: 'OLD OCTOPUS', script: SCRIPT, frames: OCTO, y: 16, stop: 120, bob: 2 },
    { at: 300, name: 'FRIENDLY WHALE', script: WHALE_SCRIPT, frames: [WHALE], y: 14, stop: 128, bob: 1.5, spout: true },
  ];

  const FONT = {
    A: '.X.X.XXXXX.XX.X', C: 'XXXX..X..X..XXX', E: 'XXXX..XX.X..XXX', G: 'XXXX..X.XX.XXXX',
    H: 'X.XX.XXXXX.XX.X', I: 'XXX.X..X..X.XXX', M: 'X.XXXXXXXX.XX.X', O: 'XXXX.XX.XX.XXXX',
    P: 'XXXX.XXXXX..X..', R: 'XX.X.XXX.X.XX.X', S: 'XXXX..XXX..XXXX', T: 'XXX.X..X..X..X.',
    V: 'X.XX.XX.XX.X.X.', W: 'X.XX.XXXXXXXX.X', U: 'X.XX.XX.XX.XXXX', N: 'XX.X.XX.XX.XX.X',
    B: 'XX.X.XXX.X.XXX.', D: 'XX.X.XX.XX.XXX.', F: 'XXXX..XX.X..X..', J: '..X..X..XX.XXXX',
    K: 'X.XX.XXX.X.XX.X', L: 'X..X..X..X..XXX', Q: 'XXXX.XX.XXXX..X', X: 'X.XX.X.X.X.XX.X',
    Y: 'X.XX.X.X..X..X.', Z: 'XXX..X.X.X..XXX',
    0: 'XXXX.XX.XX.XXXX', 1: '.X.XX..X..X.XXX', 2: 'XXX..XXXXX..XXX', 3: 'XXX..XXXX..XXXX',
    4: 'X.XX.XXXX..X..X', 5: 'XXXX..XXX..XXXX', 6: 'XXXX..XXXX.XXXX', 7: 'XXX..X..X..X..X',
    8: 'XXXX.XXXXX.XXXX', 9: 'XXXX.XXXX..XXXX',
  };
  function text(str, x, y) {
    for (const ch of str) {
      const f = FONT[ch];
      if (f) for (let i = 0; i < 15; i++) if (f[i] === 'X') g.fillRect(x + (i % 3), y + ((i / 3) | 0), 1, 1);
      x += 4;
    }
  }
  const textWidth = s => s.length * 4 - 1;

  function draw(spr, x, y, flipY, k = 1) {
    const h = spr.length;
    for (let r = 0; r < h; r++) {
      const row = spr[flipY ? h - 1 - r : r];
      for (let c = 0; c < row.length; c++) if (row[c]) g.fillRect(x + c * k, y + r * k, k, k);
    }
  }

  // ---- state ----
  const touch = matchMedia('(pointer: coarse)').matches;
  let hi = 0; // resets on every page load
  try { localStorage.removeItem('fishrun.hi'); } catch (e) {}
  let state = 'idle', t = 0, deadAt = 0;
  let fish, obstacles, bubbles, speed, dist, nextGap, groundOff;
  let nextMeet = 0, octo = null;
  let drops = [], leap = null, leapArmed = true;

  function reset() {
    fish = { x: 14, y: ((TOP + GROUND) / 2 - 4) | 0, vy: 0, w: 13, h: 8 };
    obstacles = []; bubbles = []; octo = null; // nextMeet persists: each creature only appears once per page load
    speed = 75; dist = 0; nextGap = 90; groundOff = 0;
  }
  reset();

  function start() {
    if (state === 'idle') state = 'run';
    else if (state === 'over' && t - deadAt > 0.5) { reset(); state = 'run'; }
    else if (state === 'talk') talk.advance();
  }

  // ---- dialogue box + reveals (DOM, below the game) ----
  const talk = (() => {
    const box = document.getElementById('dialog');
    const out = document.getElementById('dialog-text');
    let i = -1, shown = 0, timer = null, full = '';
    function reveal(key, fresh) {
      const el = document.querySelector('[data-reveal="' + key + '"]');
      if (!el) return;
      if (key === 'email') { const a = el.querySelector('a'); a.href = 'mailto:' + EMAIL; a.querySelector('span').textContent = EMAIL; }
      el.hidden = false;
      if (fresh) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
      const group = el.closest('[data-group]');
      if (group) group.hidden = false;
      document.getElementById('info').hidden = false;
    }
    try { localStorage.removeItem('fishrun.revealed'); } catch (e) {}
    function type() {
      clearInterval(timer);
      shown = 0; out.textContent = ''; box.classList.remove('done');
      timer = setInterval(() => {
        shown++;
        out.textContent = full.slice(0, shown);
        if (shown >= full.length) { clearInterval(timer); box.classList.add('done'); }
      }, 28);
    }
    let script = [];
    function line() {
      const l = script[i];
      full = l.text; type();
      if (l.reveal) reveal(l.reveal, true);
    }
    return {
      open(m) { script = m.script; i = 0; box.querySelector('.who').textContent = m.name; box.hidden = false; line(); },
      advance() {
        if (shown < full.length) { clearInterval(timer); shown = full.length; out.textContent = full; box.classList.add('done'); return; }
        i++;
        if (i >= script.length) { box.hidden = true; state = 'leave'; return; }
        line();
      },
    };
  })();
  document.getElementById('dialog').addEventListener('click', () => { if (state === 'talk') talk.advance(); });

  function spawn() {
    const score = dist / 7;
    const x = W + 4;
    const r = Math.random();
    const bottom = () => {
      const k = Math.random();
      if (k < 0.5) {
        const tall = 8 + ((Math.random() * Math.min(20, 8 + score / 20)) | 0);
        const n = 1 + ((Math.random() * 3) | 0);
        return { type: 'weed', x, y: GROUND - tall, w: n * 4 - 1, h: tall, n, seed: Math.random() * 6 };
      }
      if (k < 0.75) { const sp = ROCK[(Math.random() * 2) | 0]; return { type: 'rock', spr: sp, x, y: GROUND - sp.length, w: sp[0].length, h: sp.length }; }
      return { type: 'crab', x, y: GROUND - 6, w: 9, h: 6 };
    };
    const hook = len => ({ type: 'hook', x, y: 0, w: 4, h: len });

    if (score > 80 && r < 0.25) {
      obstacles.push(hook(12 + ((Math.random() * Math.min(22, 8 + score / 15)) | 0)));
    } else if (score > 170 && r < 0.38) {
      obstacles.push({ type: 'jelly', x, y0: 16 + Math.random() * 22, y: 0, w: 7, h: 7, ph: Math.random() * 6 });
    } else if (score > 240 && r < 0.48) {
      // a gate: hook above, seaweed below, with a gap to thread
      const gap = Math.max(20, 28 - score / 80);
      const gy = TOP + 4 + Math.random() * (GROUND - TOP - gap - 8);
      obstacles.push(hook(Math.round(gy)));
      const tall = Math.round(GROUND - gy - gap);
      if (tall > 2) obstacles.push({ type: 'weed', x, y: GROUND - tall, w: 7, h: tall, n: 2, seed: Math.random() * 6 });
    } else {
      obstacles.push(bottom());
    }
    nextGap = 60 + speed * 0.3 + Math.random() * 60;
  }

  function hit(o) {
    const a = { x: fish.x + 3, y: fish.y + 2, w: fish.w - 5, h: fish.h - 4 };
    const b = o.type === 'hook' ? { x: o.x, y: 0, w: 4, h: o.h } : { x: o.x + 1, y: o.y + 1, w: o.w - 2, h: o.h - 1 };
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function update(dt) {
    t += dt;
    bubbles.forEach(b => { b.y -= b.v * dt; b.x -= (state === 'run' ? speed * 0.25 : 0) * dt; });
    bubbles = bubbles.filter(b => b.y > 4);
    drops.forEach(d => { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 160 * dt; });
    drops = drops.filter(d => d.y < 5 || d.vy < 0);
    if (state === 'leap') { leapFrame(); return; }
    if (state === 'talk') {
      // hold still, face the octopus
      fish.y += ((octo.y + octo.m.frames[0].length) - (fish.y + 4)) * Math.min(1, dt * 3);
      return;
    }
    if (state !== 'run' && state !== 'meet' && state !== 'leave') return;

    const moving = state !== 'meet' || !octo || octo.x > octo.stop;
    if (state === 'run') speed = Math.min(160, speed + dt * 1.6);
    const dx = moving ? speed * dt : 0;
    if (state !== 'meet') dist += dx;
    groundOff = (groundOff + dx) % 16;

    if (state === 'run' && nextMeet < MEETS.length && dist / 7 >= MEETS[nextMeet].at) { state = 'meet'; dist = MEETS[nextMeet].at * 7; }
    if (state === 'meet') {
      if (!octo && obstacles.length === 0) { const m = MEETS[nextMeet++]; octo = { m, x: W + 2, y: m.y, stop: m.stop }; }
      if (octo) {
        octo.x = Math.max(octo.stop, octo.x - dx);
        octo.y = octo.m.y + Math.sin(t * 2) * octo.m.bob;
        if (octo.x <= octo.stop) { state = 'talk'; keys.up = keys.down = false; talk.open(octo.m); return; }
      }
    }
    if (state === 'leave') {
      octo.y -= 30 * dt; octo.x += 20 * dt;
      if (octo.y < -30) { octo = null; state = 'run'; nextGap = 60; }
    }

    const want = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    fish.vy += (want * 80 - fish.vy) * Math.min(1, dt * 12);
    fish.y += fish.vy * dt;
    if (fish.y < TOP) { fish.y = TOP; fish.vy = 0; }
    if (fish.y > GROUND - fish.h) { fish.y = GROUND - fish.h; fish.vy = 0; }

    if (fish.y > TOP + 6 || !keys.up) leapArmed = true;
    if (state === 'run' && keys.up && fish.y <= TOP && leapArmed && !obstacles.some(hit)) { startLeap(); return; }

    obstacles.forEach(o => { if (o.type === 'jelly') o.y = o.y0 + Math.sin(t * 2 + o.ph) * 6; });

    obstacles.forEach(o => o.x -= dx * (o.type === 'crab' ? 1.12 : 1));
    obstacles = obstacles.filter(o => o.x + o.w > -4);
    nextGap -= dx;
    if (nextGap <= 0 && state === 'run') spawn();

    if (Math.random() < dt * 1.5) bubbles.push({ x: fish.x + 12, y: fish.y + 2, v: 10 + Math.random() * 10, w: Math.random() * 6 });

    if (obstacles.some(hit)) {
      state = 'over'; deadAt = t;
      const s = Math.floor(dist / 7);
      if (s > hi) hi = s;
    }
  }

  function render() {
    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue('--text').trim() || '#111';
    const faint = css.getPropertyValue('--underline').trim() || '#ccc';
    g.clearRect(0, 0, W, H);

    // water surface + seabed
    g.fillStyle = faint;
    for (let x = -16; x < W + 16; x += 16) {
      const ox = Math.round(x - groundOff * 0.5);
      g.fillRect(ox, 3, 6, 1); g.fillRect(ox + 6, 2, 4, 1); g.fillRect(ox + 10, 3, 6, 1);
    }
    g.fillStyle = ink;
    g.fillRect(0, GROUND, W, 1);
    g.fillStyle = faint;
    for (let x = 0; x < W + 16; x += 16) {
      const ox = Math.round(x - groundOff);
      g.fillRect(ox + 3, GROUND + 3, 2, 1); g.fillRect(ox + 11, GROUND + 6, 1, 1); g.fillRect(ox + 7, GROUND + 8, 3, 1);
    }

    // bubbles
    bubbles.forEach(b => g.fillRect(Math.round(b.x + Math.sin(t * 6 + b.w) * 1.2), Math.round(b.y), 1, 1));

    // obstacles
    g.fillStyle = ink;
    const frame = ((t * 6) | 0) % 2;
    for (const o of obstacles) {
      const x = Math.round(o.x);
      if (o.type === 'weed') {
        for (let k = 0; k < o.n; k++) {
          for (let y = 0; y < o.h; y++) {
            const sway = Math.round(Math.sin(y * 0.45 + t * 3 + o.seed + k) * (y / o.h) * 1.2);
            g.fillRect(x + k * 4 + 1 + sway, GROUND - 1 - y, 1, 1);
            if (y % 4 === 2) g.fillRect(x + k * 4 + (y % 8 === 2 ? 0 : 2) + sway, GROUND - 1 - y, 1, 1);
          }
        }
      } else if (o.type === 'rock') draw(o.spr, x, o.y);
      else if (o.type === 'crab') draw(CRAB[frame], x, o.y);
      else if (o.type === 'hook') { g.fillRect(x + 3, 0, 1, o.h - 5); draw(HOOK, x, o.h - 5); }
      else if (o.type === 'jelly') draw(JELLY[frame], x, Math.round(o.y));
    }

    // octopus
    if (octo) {
      const fr = octo.m.frames;
      const ox = Math.round(octo.x), oy = Math.round(octo.y);
      draw(fr[((t * 3) | 0) % fr.length], ox, oy, false, 2);
      if (octo.m.spout) { // little water spout from the blowhole
        const p = (t * 1.5) % 1, sx = ox + 20, top = oy - 2 - Math.round(p * 8);
        if (p < 0.8) { g.fillRect(sx, top, 2, 2); g.fillRect(sx - 3, top + 2, 1, 1); g.fillRect(sx + 4, top + 2, 1, 1); g.fillRect(sx, top + 4, 2, 1); }
      }
    }

    // splash
    g.fillStyle = ink;
    drops.forEach(d => g.fillRect(Math.round(d.x), Math.round(d.y), 1, 1));

    // fish
    const spr = FISH[state === 'over' ? 0 : frame];
    if (state !== 'leap') draw(spr, Math.round(fish.x), Math.round(fish.y), state === 'over');

    // HUD
    const score = String(Math.floor(dist / 7)).padStart(5, '0');
    const hud = (hi ? 'HI ' + String(hi).padStart(5, '0') + '  ' : '') + score;
    text(hud, W - textWidth(hud) - 2, 7);
    if (state === 'idle') {
      const m = touch ? 'TAP TO SWIM' : 'PRESS SPACE TO SWIM';
      const m2 = touch ? 'USE THE ARROWS TO DODGE' : 'UP AND DOWN TO DODGE';
      text(m, ((W - textWidth(m)) / 2) | 0, 22);
      text(m2, ((W - textWidth(m2)) / 2) | 0, 30);
    } else if (state === 'over') {
      text('GAME OVER', ((W - textWidth('GAME OVER')) / 2) | 0, 26);
    }

    // scale up
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
  }

  // ---- the leap: out of the water, into "McGovern", and back ----
  const surname = document.getElementById('surname');
  const fly = document.createElement('canvas');
  fly.id = 'fly'; fly.width = 13; fly.height = 8; fly.hidden = true; fly.setAttribute('aria-hidden', 'true');
  document.body.appendChild(fly);
  const fg = fly.getContext('2d');
  const UP = 0.55, DOWN = 0.75;

  function splash(x) {
    for (let i = 0; i < 9; i++) drops.push({ x: x + (i - 4) * 0.8, y: 3, vx: (i - 4) * 7, vy: -26 - (i % 3) * 9 });
  }
  function startLeap() {
    if (!surname) return;
    state = 'leap'; leapArmed = false;
    leap = { t0: t, bonked: false };
    splash(fish.x + 6);
    fly.hidden = false;
    leapFrame();
  }
  // point on / direction of a quadratic bezier
  const bez = (a, b, c, p) => ({
    x: (1 - p) * (1 - p) * a.x + 2 * (1 - p) * p * b.x + p * p * c.x,
    y: (1 - p) * (1 - p) * a.y + 2 * (1 - p) * p * b.y + p * p * c.y,
    a: Math.atan2(2 * (1 - p) * (b.y - a.y) + 2 * p * (c.y - b.y), 2 * (1 - p) * (b.x - a.x) + 2 * p * (c.x - b.x)),
  });
  function leapFrame() {
    const r = canvas.getBoundingClientRect(), k = r.width / W;
    const n = surname.getBoundingClientRect();
    const home = { x: r.left + (fish.x + 6.5) * k, y: r.top + (TOP + 4) * k };
    const word = { x: n.left + n.width * 0.4, y: n.bottom - n.height * 0.05 };
    const u = t - leap.t0;
    let pos;
    if (u < UP) {
      const p = 1 - (1 - u / UP) ** 2; // bursts out, slows as it rises
      pos = bez(home, { x: home.x + (word.x - home.x) * 0.15, y: word.y + 30 }, word, p);
    } else {
      if (!leap.bonked) { leap.bonked = true; surname.classList.remove('bonk'); void surname.offsetWidth; surname.classList.add('bonk'); }
      const p = Math.min(1, (u - UP) / DOWN) ** 2; // tumbles back down
      pos = bez(word, { x: word.x + (home.x - word.x) * 0.4, y: word.y - 40 }, home, p);
      if (u >= UP + DOWN) {
        fly.hidden = true; leap = null; splash(fish.x + 6);
        fish.y = TOP + 1; fish.vy = 40; state = 'run';
        return;
      }
    }
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#111';
    const spr = FISH[((t * 10) | 0) % 2];
    fg.clearRect(0, 0, 13, 8); fg.fillStyle = ink;
    spr.forEach((row, y) => row.forEach((on, x) => on && fg.fillRect(x, y, 1, 1)));
    fly.style.width = 13 * k + 'px'; fly.style.height = 8 * k + 'px';
    fly.style.transform = `translate(${pos.x - 6.5 * k}px, ${pos.y - 4 * k}px) rotate(${pos.a}rad)`;
  }

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = canvas.clientWidth;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(w * H / W * dpr);
  }
  addEventListener('resize', fit);
  fit();

  const keys = { up: false, down: false };
  const typing = e => e.target.closest && e.target.closest('input, textarea, button, a');
  addEventListener('keydown', e => {
    if (typing(e)) return;
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      if (state === 'idle' || state === 'run' || state === 'leap') e.preventDefault();
      keys[e.code === 'ArrowUp' ? 'up' : 'down'] = true;
      if (state === 'idle') start();
    }
    if (e.code === 'Space' || (e.code === 'Enter' && state === 'talk')) { e.preventDefault(); if (!e.repeat) start(); }
  });
  addEventListener('keyup', e => {
    if (e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'ArrowDown') keys.down = false;
  });
  addEventListener('blur', () => { keys.up = keys.down = false; });

  // touch / mouse: hold above or below the fish
  let pointer = null;
  const steer = e => {
    const r = canvas.getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height * H;
    const mid = fish.y + fish.h / 2;
    keys.up = y < mid - 2; keys.down = y > mid + 2;
  };
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); pointer = e.pointerId; canvas.setPointerCapture(e.pointerId);
    if (state === 'run' || state === 'meet' || state === 'leave') steer(e); else start();
  });
  canvas.addEventListener('pointermove', e => { if (pointer === e.pointerId && (state === 'run' || state === 'meet' || state === 'leave')) steer(e); });
  const release = e => { if (pointer === e.pointerId) { pointer = null; keys.up = keys.down = false; } };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // on-screen arrow buttons (shown on touch devices)
  document.querySelectorAll('#pad button').forEach(btn => {
    const dir = btn.dataset.dir;
    const off = () => { btn.classList.remove('on'); keys[dir] = false; };
    btn.addEventListener('pointerdown', e => {
      e.preventDefault(); btn.setPointerCapture(e.pointerId);
      if (state === 'over' || state === 'talk') { start(); return; }
      if (state === 'idle') start();
      btn.classList.add('on'); keys[dir] = true;
    });
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('lostpointercapture', off);
    btn.addEventListener('contextmenu', e => e.preventDefault());
  });

  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  })(last);
})();
