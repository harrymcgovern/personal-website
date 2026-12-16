/* ==========================================================================
   Tiny chiptune sound effects (WebAudio, no files).
   ========================================================================== */
(function () {
  'use strict';
  let ac = null, master = null, nbuf = null;
  let on = localStorage.getItem('dock.sound') !== 'off';

  function ensure() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = 0.22;
        master.connect(ac.destination);
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { /* audio is optional */ }
  }

  function tone(f, dur, o) {
    o = o || {};
    if (!on || !ac) return;
    const t = ac.currentTime + (o.at || 0);
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.12, t + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function noise(dur, o) {
    o = o || {};
    if (!on || !ac) return;
    if (!nbuf) {
      nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = nbuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ac.currentTime + (o.at || 0);
    const s = ac.createBufferSource();
    s.buffer = nbuf;
    const f = ac.createBiquadFilter();
    f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 1200, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q || 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(o.vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + dur + 0.03);
  }

  window.Sfx = {
    ensure,
    get on() { return on; },
    toggle() { on = !on; localStorage.setItem('dock.sound', on ? 'on' : 'off'); if (on) ensure(); return on; },
    whoosh() { noise(0.35, { vol: 0.22, freq: 500, to: 3200, type: 'bandpass', q: 1.4 }); },
    plop(v) { v = v == null ? 1 : v; tone(520, 0.12, { type: 'sine', vol: 0.22 * v, to: 170 }); noise(0.14, { vol: 0.1 * v, freq: 900 }); },
    splash() { noise(0.65, { vol: 0.32, freq: 2600, to: 380 }); tone(300, 0.22, { type: 'sine', vol: 0.14, to: 90 }); },
    click() { tone(1900, 0.018, { vol: 0.035 }); },
    bite() { tone(880, 0.07, { vol: 0.1 }); tone(1320, 0.1, { vol: 0.1, at: 0.07 }); },
    jingle() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { vol: 0.07, at: i * 0.085 }));
      tone(1568, 0.4, { type: 'triangle', vol: 0.08, at: 0.34 });
    },
    legendary() {
      [392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.08, at: i * 0.11 }));
      tone(1568, 0.9, { type: 'sine', vol: 0.07, at: 0.66 });
    },
    meow() { tone(650, 0.3, { type: 'triangle', vol: 0.09, to: 1050 }); tone(1050, 0.25, { type: 'triangle', vol: 0.07, at: 0.2, to: 560 }); },
    blip() { tone(660, 0.05, { vol: 0.05 }); },
    chime() { tone(988, 0.35, { type: 'triangle', vol: 0.07 }); tone(1318, 0.5, { type: 'triangle', vol: 0.06, at: 0.12 }); },
    snip() { tone(1400, 0.03, { vol: 0.05 }); tone(1100, 0.03, { vol: 0.05, at: 0.06 }); }
  };
})();
