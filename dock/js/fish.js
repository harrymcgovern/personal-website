/* ==========================================================================
   Procedural fish: a flexing spine with a body profile, fins and a tail.
   Every fish is drawn in a local frame: head toward +x, centred on 0,0.
   ========================================================================== */
(function () {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  // Proportions are relative to body length L.
  const SPECIES = {
    koi: {
      name: 'Koi', section: 'about', label: 'About', len: 96,
      maxW: 0.125, skew: 0.78, top: 1.05, bot: 1.0, ped: 0.034,
      tail: { len: 0.4, spread: 0.2, fork: 0.5, soft: true },
      dorsal: [{ from: 0.3, to: 0.74, h: 0.06 }],
      pect: { at: 0.2, len: 0.16 }, pelvic: { at: 0.5, len: 0.08 }, anal: { at: 0.74, len: 0.06 },
      barbels: 0.06, pattern: 'koi', zone: [0.08, 0.38], speed: 36, flavor: 'Said to bring good luck to whoever reads it.'
    },
    salmon: {
      name: 'Salmon', section: 'experience', label: 'Experience', len: 104,
      maxW: 0.115, skew: 0.74, top: 1.1, bot: 0.95, ped: 0.04,
      tail: { len: 0.22, spread: 0.15, fork: 0.78 },
      dorsal: [{ from: 0.38, to: 0.52, h: 0.085 }, { from: 0.76, to: 0.8, h: 0.03 }],
      pect: { at: 0.2, len: 0.1 }, pelvic: { at: 0.52, len: 0.06 }, anal: { at: 0.72, len: 0.06 },
      jaw: true, pattern: 'speckle', zone: [0.22, 0.55], speed: 54, flavor: 'Swims upstream. Builds character.'
    },
    pike: {
      name: 'Pike', section: 'projects', label: 'Projects', len: 124,
      maxW: 0.068, skew: 0.92, top: 0.95, bot: 0.95, ped: 0.035,
      tail: { len: 0.19, spread: 0.12, fork: 0.74 },
      dorsal: [{ from: 0.7, to: 0.82, h: 0.07 }],
      pect: { at: 0.18, len: 0.08 }, pelvic: { at: 0.5, len: 0.05 }, anal: { at: 0.72, len: 0.06 },
      snout: true, pattern: 'bars', zone: [0.18, 0.5], speed: 46, flavor: 'Patient, then sudden. Like most good projects.'
    },
    catfish: {
      name: 'Catfish', section: 'readings', label: 'Readings', len: 108,
      maxW: 0.11, skew: 0.55, top: 0.88, bot: 1.06, ped: 0.03,
      tail: { len: 0.18, spread: 0.1, fork: 0.92 },
      dorsal: [{ from: 0.24, to: 0.31, h: 0.08 }],
      pect: { at: 0.15, len: 0.12 }, pelvic: { at: 0.48, len: 0.05 }, anal: { at: 0.55, len: 0.04, long: 0.88 },
      barbels: 0.3, pattern: 'none', zone: [0.66, 0.9], speed: 26, flavor: 'Lives in the deep end. Has read everything down there.'
    },
    perch: {
      name: 'Perch', section: 'contact', label: 'Contact', len: 74,
      maxW: 0.165, skew: 0.8, top: 1.15, bot: 1.0, ped: 0.04,
      tail: { len: 0.2, spread: 0.15, fork: 0.8 },
      dorsal: [{ from: 0.24, to: 0.52, h: 0.12, spiky: true }, { from: 0.56, to: 0.74, h: 0.08 }],
      pect: { at: 0.22, len: 0.12 }, pelvic: { at: 0.34, len: 0.08 }, anal: { at: 0.7, len: 0.07 },
      pattern: 'stripes', zone: [0.12, 0.45], speed: 40, flavor: 'Small, curious, and always says hello first.'
    }
  };

  function halfWidth(sp, t) {
    const w = Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), sp.skew)), 0.72) * sp.maxW;
    return Math.max(w, sp.ped * smooth(0.6, 1, t));
  }

  /**
   * Draw a fish. o: { phase, amp, flap, curl, fill, rim, rimA, eye, alpha }
   */
  function draw(g, sp, L, o) {
    const N = 18;
    const amp = o.amp == null ? 1 : o.amp;
    const curl = o.curl || 0;
    const spine = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = L * (0.5 - t);
      const wave = Math.sin(o.phase - t * 4.4) * L * (0.012 + 0.07 * t * t) * amp;
      const bend = curl * L * 0.42 * t * t;
      spine.push({ x, y: wave + bend, t });
    }
    // tangents (pointing toward the tail) and normals (pointing "up")
    for (let i = 0; i <= N; i++) {
      const a = spine[Math.max(0, i - 1)], b = spine[Math.min(N, i + 1)];
      let tx = b.x - a.x, ty = b.y - a.y; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
      spine[i].tx = tx; spine[i].ty = ty; spine[i].nx = -ty; spine[i].ny = tx;
    }
    const topPts = [], botPts = [];
    for (const p of spine) {
      const w = halfWidth(sp, p.t) * L;
      let tw = w * sp.top, bw = w * sp.bot;
      if (sp.snout && p.t < 0.14) { tw *= 0.55 + p.t * 3.2; bw *= 0.6 + p.t * 2.8; }
      topPts.push({ x: p.x + p.nx * tw, y: p.y + p.ny * tw });
      botPts.push({ x: p.x - p.nx * bw, y: p.y - p.ny * bw });
    }
    const at = (t) => spine[Math.round(clamp(t, 0, 1) * N)];
    const atTop = (t) => topPts[Math.round(clamp(t, 0, 1) * N)];
    const atBot = (t) => botPts[Math.round(clamp(t, 0, 1) * N)];

    g.save();
    g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    const fin = o.finFill || o.fill;

    // ---- tail
    const end = spine[N], tl = sp.tail.len * L, spr = sp.tail.spread * L;
    const flap = o.flap == null ? 1 : o.flap;
    const k = 0.55 + 0.45 * Math.abs(Math.cos(o.phase * 0.5 + 0.6)) * flap + (1 - flap) * 0.45;
    const dx = end.tx, dy = end.ty, nx = end.nx, ny = end.ny;
    const sway = sp.tail.soft ? Math.sin(o.phase - 1.2) * spr * 0.35 : 0;
    const up = { x: end.x + dx * tl + nx * spr * k + nx * sway, y: end.y + dy * tl + ny * spr * k + ny * sway };
    const lo = { x: end.x + dx * tl - nx * spr * k + nx * sway, y: end.y + dy * tl - ny * spr * k + ny * sway };
    const notch = { x: end.x + dx * tl * sp.tail.fork, y: end.y + dy * tl * sp.tail.fork };
    const tTop = topPts[N], tBot = botPts[N];
    g.fillStyle = fin;
    g.beginPath();
    g.moveTo(tTop.x, tTop.y);
    g.quadraticCurveTo(end.x + dx * tl * 0.4 + nx * spr * 0.5 * k, end.y + dy * tl * 0.4 + ny * spr * 0.5 * k, up.x, up.y);
    g.quadraticCurveTo(notch.x + dx * tl * 0.12, notch.y + dy * tl * 0.12, notch.x, notch.y);
    g.quadraticCurveTo(notch.x + dx * tl * 0.12, notch.y + dy * tl * 0.12, lo.x, lo.y);
    g.quadraticCurveTo(end.x + dx * tl * 0.4 - nx * spr * 0.5 * k, end.y + dy * tl * 0.4 - ny * spr * 0.5 * k, tBot.x, tBot.y);
    g.closePath();
    g.fill();

    // ---- dorsal fins
    for (const d of sp.dorsal) {
      g.beginPath();
      const a = atTop(d.from), b = atTop(d.to);
      g.moveTo(a.x, a.y);
      const steps = d.spiky ? 7 : 3;
      for (let i = 0; i <= steps; i++) {
        const t = d.from + (d.to - d.from) * (i / steps);
        const base = atTop(t), s = at(t);
        const prof = d.spiky ? (i % 2 ? 0.55 : 1) * (1 - (i / steps) * 0.45) : Math.sin(Math.PI * Math.pow(i / steps, 0.6));
        const h = d.h * L * prof;
        const back = (1 - i / steps) * d.h * L * 0.35;
        g.lineTo(base.x + s.nx * h + s.tx * back, base.y + s.ny * h + s.ty * back);
      }
      g.lineTo(b.x, b.y);
      g.closePath();
      g.fill();
    }

    // ---- belly fins
    const bellyFin = (t, len, longTo) => {
      const s = at(t), b = atBot(t);
      const swing = Math.sin(o.phase * 0.7 + t * 5) * 0.25;
      g.beginPath();
      g.moveTo(b.x, b.y);
      if (longTo) {
        const e = atBot(longTo), se = at(longTo);
        g.lineTo(b.x - s.nx * len * L + s.tx * len * L * 0.4, b.y - s.ny * len * L + s.ty * len * L * 0.4);
        g.lineTo(e.x - se.nx * len * L * 0.8, e.y - se.ny * len * L * 0.8);
        g.lineTo(e.x, e.y);
      } else {
        const ex = s.tx * len * L * (0.9 + swing) - s.nx * len * L * 0.75;
        const ey = s.ty * len * L * (0.9 + swing) - s.ny * len * L * 0.75;
        g.quadraticCurveTo(b.x + ex * 0.3 - s.nx * len * L * 0.5, b.y + ey * 0.3 - s.ny * len * L * 0.5, b.x + ex, b.y + ey);
        g.lineTo(b.x + s.tx * len * L * 0.5, b.y + s.ty * len * L * 0.5);
      }
      g.closePath();
      g.fill();
    };
    if (sp.pelvic) bellyFin(sp.pelvic.at, sp.pelvic.len);
    if (sp.anal) bellyFin(sp.anal.at, sp.anal.len, sp.anal.long);

    // ---- body
    g.fillStyle = o.fill;
    g.beginPath();
    const nose = spine[0];
    const noseX = nose.x + (sp.jaw ? L * 0.012 : 0);
    g.moveTo(noseX, nose.y);
    for (let i = 1; i <= N; i++) {
      const p = topPts[i - 1], q = topPts[i];
      g.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
    }
    g.lineTo(topPts[N].x, topPts[N].y);
    g.lineTo(botPts[N].x, botPts[N].y);
    for (let i = N; i >= 1; i--) {
      const p = botPts[i], q = botPts[i - 1];
      g.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
    }
    g.closePath();
    g.fill();

    // ---- pattern (clipped to the body)
    if (sp.pattern !== 'none' && o.patternCol) {
      g.save();
      g.clip();
      g.fillStyle = o.patternCol;
      if (sp.pattern === 'koi') {
        for (const [t, r, off] of [[0.22, 0.07, 0.3], [0.45, 0.09, -0.2], [0.66, 0.06, 0.4]]) {
          const s = at(t);
          g.beginPath();
          g.ellipse(s.x, s.y - off * halfWidth(sp, t) * L, r * L, r * L * 0.6, Math.atan2(s.ty, s.tx), 0, Math.PI * 2);
          g.fill();
        }
      } else if (sp.pattern === 'stripes' || sp.pattern === 'bars') {
        const n = sp.pattern === 'stripes' ? 6 : 9;
        for (let i = 0; i < n; i++) {
          const t = 0.22 + i * (0.68 / n);
          const s = at(t), w = halfWidth(sp, t) * L * 1.3;
          g.beginPath();
          g.moveTo(s.x + s.nx * w, s.y + s.ny * w);
          g.lineTo(s.x + s.nx * w + s.tx * L * 0.035, s.y + s.ny * w + s.ty * L * 0.035);
          g.lineTo(s.x - s.nx * w * 0.2 + s.tx * L * 0.03, s.y - s.ny * w * 0.2 + s.ty * L * 0.03);
          g.lineTo(s.x - s.nx * w * 0.2, s.y - s.ny * w * 0.2);
          g.fill();
        }
      } else if (sp.pattern === 'speckle') {
        for (let i = 0; i < 16; i++) {
          const t = 0.18 + ((i * 0.37) % 0.62);
          const s = at(t), w = halfWidth(sp, t) * L;
          const off = 0.15 + ((i * 0.53) % 0.7);
          g.beginPath();
          g.arc(s.x + s.nx * w * off, s.y + s.ny * w * off, L * 0.007, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }

    // ---- rim light along the back
    if (o.rim) {
      g.strokeStyle = o.rim;
      g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * (o.rimA == null ? 0.5 : o.rimA);
      g.lineWidth = Math.max(0.8, L * 0.012);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(topPts[1].x, topPts[1].y);
      for (let i = 2; i <= N - 2; i++) g.lineTo(topPts[i].x, topPts[i].y);
      g.stroke();
      g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    }

    // ---- pectoral fin
    if (sp.pect) {
      const s = at(sp.pect.at), len = sp.pect.len * L;
      const sw = Math.sin(o.phase * 0.8) * 0.35;
      const bx = s.x - s.nx * halfWidth(sp, sp.pect.at) * L * 0.25, by = s.y - s.ny * halfWidth(sp, sp.pect.at) * L * 0.25;
      const ex = s.tx * len * Math.cos(sw) - s.nx * len * (0.55 + sw * 0.6);
      const ey = s.ty * len * Math.cos(sw) - s.ny * len * (0.55 + sw * 0.6);
      g.fillStyle = o.finFill || o.fill;
      g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * 0.85;
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo(bx + ex * 0.6 + s.nx * len * 0.15, by + ey * 0.6 + s.ny * len * 0.15, bx + ex, by + ey);
      g.quadraticCurveTo(bx + ex * 0.3, by + ey * 0.3 - len * 0.05, bx + s.tx * len * 0.25, by + s.ty * len * 0.25);
      g.closePath();
      g.fill();
      g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    }

    // ---- barbels
    if (sp.barbels && o.rim) {
      g.strokeStyle = o.fill;
      g.lineWidth = Math.max(0.6, L * 0.007);
      g.lineCap = 'round';
      const n = spine[1], bl = sp.barbels * L;
      for (const side of [1, -1]) {
        const sw = Math.sin(o.phase * 0.6 + side) * bl * 0.18;
        g.beginPath();
        g.moveTo(n.x + L * 0.01, n.y + side * 0.002 * L);
        g.quadraticCurveTo(n.x + bl * 0.15, n.y + bl * 0.35 + sw, n.x - bl * 0.45 * (side > 0 ? 1 : 0.7), n.y + bl * (side > 0 ? 0.55 : 0.35) + sw);
        g.stroke();
      }
    }

    // ---- eye
    if (o.eye) {
      const s = at(0.09), w = halfWidth(sp, 0.09) * L;
      g.fillStyle = o.eye;
      g.beginPath();
      g.arc(s.x + s.nx * w * 0.3, s.y + s.ny * w * 0.3, Math.max(0.9, L * 0.011), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** Static portrait for the card / index. */
  function portrait(key, w, h, colors) {
    const c = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr;
    c.style.width = w + 'px'; c.style.height = h + 'px';
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const sp = SPECIES[key];
    const L = Math.min(w * 0.68, h * 2.6 / (1 + sp.maxW * 6));
    g.translate(w / 2 - L * 0.06, h / 2);
    draw(g, sp, L, { phase: 1.3, amp: 0.8, fill: colors.fill, finFill: colors.fin, rim: colors.rim, rimA: 0.6, eye: colors.eye, patternCol: colors.pattern });
    return c;
  }

  window.Fish = { SPECIES, draw, portrait, halfWidth };
})();
