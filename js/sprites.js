/* ==========================================================================
   Sprites: hand-placed pixel maps + a few procedural creatures.
   All fish face RIGHT in their maps; the renderer flips them.
   ========================================================================== */
(function () {
  'use strict';

  const PAD = 5; // transparent margin around every creature buffer

  // ---------------------------------------------------------------- maps
  const MAPS = {
    salmon: [
      '.....ddd......',
      't..oOOOOOOoo..',
      'ttoOOsOOsOOOo.',
      'ttOOOOOOOOOOek',
      'ttowwwwwwwwwwm',
      't..owwwwwwwo..',
      '......ff......'
    ],
    koi: [
      '......ggg.......',
      'tt..gGGGGGGg....',
      'ttt.GGWWGGGGGg..',
      'tttgGWWGGGGRRGek',
      'ttt.GGGGGRRRGGG.',
      'tt..gGGGGGGGg...',
      '.......ff.......'
    ],
    angler: [
      '....aaaaa.....',
      't.aAAAAAAAa...',
      'ttAAAsAAAAAAa.',
      'tAAAAAAsAAeAAa',
      'ttAAAAAAAAAmmm',
      't.AAAAAAAAAwmw',
      '..aaAAAAAAAAa.',
      '.....aaaaa....'
    ],
    bottle: [
      '.ggggggg....',
      'gHHHHHHHg...',
      'gGpppppGGggC',
      'gGpprppGGggC',
      'gGGGGGGGg...',
      '.ggggggg....'
    ],
    boot: [
      '..bbbbb...',
      '..bBBBb...',
      '..bBlBb...',
      '..bBBBb...',
      '..bBlBb...',
      '..bBBBBbb.',
      '.bBBBBBBBb',
      '.bBBBBBBBb',
      '.ssssssss.'
    ],
    fisherman: [
      '......hhhh......',
      '....hHHHHHHh....',
      '...hHHHHHHHHh...',
      '...hHHbbbbHHh...',
      '.hhhhhhhhhhhhhh.',
      '....kkkkkkkk....',
      '....kKkkkkKk....',
      '.....kkkkkk.....',
      '......SSSS......',
      '...JJJCCCCJJJ...',
      '..JJVVVVVVVVJJ..',
      '..JJVVVVVVVVJJJ.',
      '..jJVVvVVvVVJJJJ',
      '..jJVVVVVVVVJ.SS',
      '..jJVVvVVvVVJ...',
      '..SJVVVVVVVVJ...',
      '...JVVVVVVVVJ...',
      '...JJJJJJJJJJ...',
      '...BBBBBBBBBB...',
      '...PPPPPPPPPP...',
      '...PPPPPpPPPP...',
      '...PPPPPpPPPP...',
      '...PPPP..PPPP...',
      '...PPPP..PPPP...',
      '...PPPp..pPPP...',
      '...PPPp..pPPP...',
      '...PPPP..PPPP...',
      '..OOOOO..OOOOO..',
      '..OOOOO..OOOOO..'
    ],
    cat: [
      'o...o....',
      'oo.oo....',
      'ooooo....',
      'oOoOo....',
      'ooooo....',
      '.ooo.....',
      'ooooo....',
      'oOoOoo...',
      'ooooooo..',
      '.oo.oo...'
    ],
    crab: [
      'c.....c',
      'cc...cc',
      '.rRRRr.',
      'rRRRRRr',
      'l.l.l.l'
    ],
    anchor: [
      '...aaa...',
      '...a.a...',
      '...aaa...',
      '.aaaaaaa.',
      '....a....',
      '....a....',
      '....a....',
      'a...a...a',
      'aa..a..aa',
      '.aaaaaaa.'
    ]
  };

  // sanity check: rows must be the same width
  for (const k in MAPS) {
    const w = MAPS[k][0].length;
    MAPS[k].forEach((r, i) => { if (r.length !== w) console.warn('sprite', k, 'row', i, 'len', r.length, '!=', w); });
  }

  // ------------------------------------------------------------ palettes
  const SALMON = [
    { name: 'Sockeye Salmon', t: '#b8473e', o: '#94363a', O: '#e0584a', s: '#8a2f2c', w: '#f3d3c4', d: '#b8473e', k: '#5f8a4f', e: '#1b1b2a', m: '#94363a', f: '#b8473e' },
    { name: 'Rainbow Trout', t: '#6f8f6a', o: '#4f6a52', O: '#9ab894', s: '#3e5440', w: '#f6c6c6', d: '#6f8f6a', k: '#9ab894', e: '#1b1b2a', m: '#4f6a52', f: '#d98a9a' },
    { name: 'Arctic Char', t: '#4a5a7a', o: '#36435f', O: '#6a7ea6', s: '#f2d27a', w: '#f08a4a', d: '#4a5a7a', k: '#6a7ea6', e: '#1b1b2a', m: '#36435f', f: '#f08a4a' }
  ];
  const KOI = { t: '#f7c04a', g: '#c98a1e', G: '#f5b83a', W: '#fff3c4', R: '#e8572e', e: '#1b1b2a', k: '#f5b83a', f: '#e7a42e' };
  const MOON = { t: '#a9c6ff', g: '#5a78c8', G: '#cfe0ff', W: '#ffffff', R: '#8fb0f0', e: '#1b1b3a', k: '#cfe0ff', f: '#8fb0f0' };
  const ANGLER = [
    { name: 'Anglerfish', t: '#3d3160', a: '#30264d', A: '#5b4b85', s: '#6e5e9c', e: '#ffe27a', m: '#1a1028', w: '#f2efe0', lure: '#fff6a0', stalk: '#3d3160' },
    { name: 'Deep-sea Angler', t: '#2f4c58', a: '#233a44', A: '#45707e', s: '#5a8a96', e: '#a0fff0', m: '#0f1c22', w: '#f2efe0', lure: '#a0fff0', stalk: '#2f4c58' },
    { name: 'Abyssal Angler', t: '#5a2f45', a: '#432236', A: '#7a4a62', s: '#946079', e: '#ffb0e0', m: '#22101a', w: '#f2efe0', lure: '#ffb0e0', stalk: '#5a2f45' }
  ];
  const PUFFER = [
    { name: 'Pufferfish', body: '#f2c94c', belly: '#fff2c8', edge: '#b8862a', spot: '#d9a63a' },
    { name: 'Spotted Puffer', body: '#7ab8e8', belly: '#eaf6ff', edge: '#3a6a9a', spot: '#2a4a7a' },
    { name: 'Tiger Puffer', body: '#f28a4a', belly: '#ffe6cc', edge: '#a8502a', spot: '#7a3018' }
  ];
  const JELLY = [
    { name: 'Moon Jelly', bell: '#f6b6e0', rim: '#d27ab8', light: '#fff0fa', inner: '#b85aa0', tent: '#e8a0d4' },
    { name: 'Crystal Jelly', bell: '#a8e8f2', rim: '#5ab0c8', light: '#f0ffff', inner: '#3a8aa8', tent: '#88d0e0' }
  ];
  const BOTTLE = { g: '#2f6a4a', G: '#5fae7f', H: '#b8f0c8', p: '#f3e3b5', r: '#c0392b', C: '#a0703a' };
  const BOOT = { b: '#3a2416', B: '#6b4428', l: '#d8c8a0', s: '#2a1a10' };
  const FISHER = {
    h: '#7a6244', H: '#b89a62', b: '#4a3828', k: '#4a3222', K: '#6a4a32', S: '#e0a47a',
    J: '#b5443a', j: '#8a2f2a', C: '#8a2f2a', V: '#6b7a3a', v: '#55622e', B: '#3a2a1c',
    P: '#3b4a6b', p: '#2c3852', O: '#4a3020'
  };
  const CAT = { o: '#d98a3a', O: '#a8622a' };
  const CRAB = { c: '#c8402a', r: '#d8553a', R: '#e8704a', l: '#a8302a' };
  const ANCHOR = { a: '#4a4f58' };

  // --------------------------------------------------------- definitions
  // zone = vertical range in the underwater area (0 = surface, 1 = seabed)
  const DEFS = {
    salmon: { w: 14, h: 7, speed: [13, 19], zone: [0.12, 0.65], amp: 1.3, wave: 9, attach: 'mouth' },
    koi: { w: 16, h: 7, speed: [7, 10], zone: [0.06, 0.42], amp: 1.4, wave: 6, attach: 'mouth' },
    moonfish: { w: 16, h: 7, speed: [10, 14], zone: [0.05, 0.35], amp: 1.4, wave: 7, attach: 'mouth' },
    angler: { w: 14, h: 8, speed: [4, 6], zone: [0.68, 0.9], amp: 1, wave: 5, attach: 'mouth' },
    puffer: { w: 15, h: 15, speed: [4, 7], zone: [0.3, 0.72], attach: 'mouth' },
    jelly: { w: 13, h: 18, speed: [1.5, 3], zone: [0.12, 0.7], attach: 'top' },
    bottle: { w: 12, h: 6, speed: [2, 3], zone: [0, 0], attach: 'mouth' },
    boot: { w: 10, h: 9, speed: [0, 0], zone: [1, 1], attach: 'top' }
  };

  const SPECIES = {
    salmon: { cat: 'Experience', flavor: 'Swims upstream. Builds character.' },
    koi: { name: 'Golden Koi', cat: 'About Me', flavor: 'Said to bring good luck to whoever reads it.' },
    moonfish: { name: 'Moonfish', cat: 'Legendary', flavor: 'Only surfaces after dark. Almost nobody has seen one.' },
    angler: { cat: 'Reading', flavor: 'Carries its own light into the deep end.' },
    puffer: { cat: 'Project', flavor: 'Looks small, until you poke it.' },
    jelly: { cat: 'Thought', flavor: 'Drifts in quietly. Occasionally stings.' },
    bottle: { name: 'Message in a Bottle', cat: 'Contact', flavor: 'There’s a note inside, addressed to you.' },
    boot: { name: 'Old Boot', cat: 'Résumé', flavor: 'Not a fish. Still worth keeping.' }
  };

  function speciesName(kind, variant) {
    switch (kind) {
      case 'salmon': return SALMON[variant % SALMON.length].name;
      case 'angler': return ANGLER[variant % ANGLER.length].name;
      case 'puffer': return PUFFER[variant % PUFFER.length].name;
      case 'jelly': return JELLY[variant % JELLY.length].name;
      default: return SPECIES[kind].name;
    }
  }

  // ------------------------------------------------------------- drawing
  function drawMap(g, map, colors, ox, oy, waveT, amp) {
    const h = map.length, w = map[0].length;
    for (let r = 0; r < h; r++) {
      const row = map[r];
      for (let c = 0; c < w; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        let dy = 0;
        if (amp) {
          const k = 1 - c / (w - 1); // tail moves most
          dy = Math.round(Math.sin(waveT - c * 0.55) * amp * k * k);
        }
        g.fillStyle = colors[ch];
        g.fillRect(ox + c, oy + r + dy, 1, 1);
      }
    }
  }

  function drawPuffer(g, c, t) {
    const v = PUFFER[c.variant % PUFFER.length];
    const inf = c.inflate || 0;
    const r = 3.6 + 3.3 * inf;
    const cx = PAD + 7, cy = PAD + 7;
    // tail
    const tw = Math.round(Math.sin(t * 10));
    const tx = Math.round(cx - r - 1);
    g.fillStyle = v.spot;
    g.fillRect(tx - 1, cy - 1 + tw, 2, 3);
    g.fillRect(tx - 2, cy - 2 + tw, 1, 5);
    const R = Math.ceil(r);
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const d2 = x * x + y * y;
        if (d2 > r * r) continue;
        let col = y > r * 0.25 ? v.belly : v.body;
        if (d2 > (r - 1) * (r - 1)) col = v.edge;
        else if (y < 0 && ((x * 3 + y * 5 + 40) % 7 === 0)) col = v.spot;
        g.fillStyle = col;
        g.fillRect(cx + x, cy + y, 1, 1);
      }
    }
    if (inf > 0.25) {
      g.fillStyle = v.edge;
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + 0.13;
        g.fillRect(Math.round(cx + Math.cos(a) * (r + 1)), Math.round(cy + Math.sin(a) * (r + 1)), 1, 1);
        if (inf > 0.7) g.fillRect(Math.round(cx + Math.cos(a) * (r + 2)), Math.round(cy + Math.sin(a) * (r + 2)), 1, 1);
      }
    }
    const ex = Math.round(cx + r * 0.4), ey = Math.round(cy - r * 0.35);
    g.fillStyle = '#1b1b2a'; g.fillRect(ex, ey, 2, 2);
    g.fillStyle = '#ffffff'; g.fillRect(ex, ey, 1, 1);
    g.fillStyle = v.edge; g.fillRect(Math.round(cx + r), cy + 1, 1, 1);
    const fw = Math.round(Math.sin(t * 12));
    g.fillStyle = v.spot; g.fillRect(cx - 1, cy + 1 + fw, 2, 1);
  }

  function drawJelly(g, c, t) {
    const v = JELLY[c.variant % JELLY.length];
    const p = Math.sin(c.pulse || 0);
    const rx = 5 + p * 0.8, ry = 4 - p * 0.6;
    const cx = PAD + 6, cy = PAD + 5;
    for (let k = 0; k < 4; k++) {
      const bx = cx - 3 + k * 2;
      const len = 9 + (k % 2) * 3 - Math.round(p);
      for (let i = 0; i < len; i++) {
        const x = Math.round(bx + Math.sin(t * 3 + i * 0.6 + k) * 1.1);
        g.fillStyle = i % 3 === 2 ? v.light : v.tent;
        g.fillRect(x, cy + 1 + i, 1, 1);
      }
    }
    g.fillStyle = v.rim;
    for (let i = 0; i < 6; i++) g.fillRect(Math.round(cx + Math.sin(t * 2 + i * 0.8)), cy + 1 + i, 1, 1);
    const RX = Math.ceil(rx), RY = Math.ceil(ry);
    for (let y = -RY; y <= 0; y++) {
      for (let x = -RX; x <= RX; x++) {
        const e = (x * x) / (rx * rx) + (y * y) / (ry * ry);
        if (e > 1) continue;
        let col = v.bell;
        if (e > 0.62 || y === 0) col = v.rim;
        else if (y < -ry * 0.35 && x < 0 && e < 0.45) col = v.light;
        g.fillStyle = col;
        g.fillRect(cx + x, cy + y, 1, 1);
      }
    }
    g.fillStyle = v.inner;
    g.fillRect(cx - 2, cy - 2, 1, 1); g.fillRect(cx + 2, cy - 2, 1, 1);
    g.fillRect(cx - 1, cy - 3, 1, 1); g.fillRect(cx + 1, cy - 3, 1, 1);
  }

  function drawAnglerLure(g, c, t, ox, oy) {
    const v = ANGLER[c.variant % ANGLER.length];
    const sway = Math.round(Math.sin(t * 2.2));
    g.fillStyle = v.stalk;
    g.fillRect(ox + 8, oy - 1, 1, 1);
    g.fillRect(ox + 9, oy - 2, 1, 1);
    g.fillRect(ox + 10, oy - 3, 1, 1);
    g.fillRect(ox + 11, oy - 3 + (sway > 0 ? 0 : 0), 1, 1);
    g.fillRect(ox + 12, oy - 2 + sway, 1, 1);
    g.fillStyle = v.lure;
    g.fillRect(ox + 12, oy - 1 + sway, 2, 2);
    g.fillStyle = '#ffffff';
    g.fillRect(ox + 12, oy - 1 + sway, 1, 1);
  }

  /** Render a creature into its own buffer canvas (c.buf / c.g). */
  function render(c, t) {
    const g = c.g;
    g.clearRect(0, 0, c.buf.width, c.buf.height);
    const d = c.def;
    const wt = t * (d.wave || 6) * (c.swimK == null ? 1 : 0.4 + c.swimK * 0.6) + (c.ph || 0);
    switch (c.kind) {
      case 'salmon':
        drawMap(g, MAPS.salmon, SALMON[c.variant % SALMON.length], PAD, PAD, wt, d.amp); break;
      case 'koi':
        drawMap(g, MAPS.koi, KOI, PAD, PAD, wt, d.amp); break;
      case 'moonfish':
        drawMap(g, MAPS.koi, MOON, PAD, PAD, wt, d.amp); break;
      case 'angler':
        drawMap(g, MAPS.angler, ANGLER[c.variant % ANGLER.length], PAD, PAD, wt, d.amp);
        drawAnglerLure(g, c, t, PAD, PAD); break;
      case 'puffer': drawPuffer(g, c, t); break;
      case 'jelly': drawJelly(g, c, t); break;
      case 'bottle': drawMap(g, MAPS.bottle, BOTTLE, PAD, PAD, 0, 0); break;
      case 'boot': drawMap(g, MAPS.boot, BOOT, PAD, PAD, 0, 0); break;
    }
  }

  function makeBuffer(kind) {
    const d = DEFS[kind];
    const buf = document.createElement('canvas');
    buf.width = d.w + PAD * 2;
    buf.height = d.h + PAD * 2;
    return buf;
  }

  /** Lure position in sprite-local coords (relative to sprite center). */
  function lureLocal(c, t) {
    const d = c.def;
    const sway = Math.round(Math.sin(t * 2.2));
    return { x: 13 - d.w / 2, y: 0 + sway - d.h / 2 };
  }

  /** A static portrait canvas for cards and the log. */
  function portrait(kind, variant, silhouette) {
    const fake = { kind, variant: variant || 0, def: DEFS[kind], inflate: kind === 'puffer' ? 0.85 : 0, pulse: 1, ph: 0, swimK: 0 };
    fake.buf = makeBuffer(kind);
    fake.g = fake.buf.getContext('2d');
    render(fake, 0.35);
    if (silhouette) {
      fake.g.globalCompositeOperation = 'source-in';
      fake.g.fillStyle = '#2a3a5a';
      fake.g.fillRect(0, 0, fake.buf.width, fake.buf.height);
      fake.g.globalCompositeOperation = 'source-over';
    }
    return fake.buf;
  }

  window.Sprites = {
    PAD, MAPS, DEFS, SPECIES, FISHER, CAT, CRAB, ANCHOR, ANGLER, JELLY,
    speciesName, drawMap, render, makeBuffer, lureLocal, portrait
  };
})();
