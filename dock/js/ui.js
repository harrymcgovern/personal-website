/* ==========================================================================
   UI: the reading panel, the index, hover labels and the fisherman's voice.
   ========================================================================== */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const SITE = window.SITE;
  const FISH = window.Fish;

  let H = {};
  let fishList = [];
  let caught = new Set();
  try { caught = new Set(JSON.parse(localStorage.getItem('dock.caught.v2') || '[]')); } catch (e) { /* fresh */ }
  const panel = { open: false, lastFocus: null };
  let voiceTimer = 0, hintTimer = 0;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const paras = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((p) => `<p>${esc(p)}</p>`).join('');
  const safeUrl = (u) => (u && /^(https?:|mailto:|\/|\.\/|[\w-]+\.)/i.test(u) ? u : '');
  const link = (url, label, cls) => {
    const u = safeUrl(url);
    if (!u) return '';
    const ext = /^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : '';
    return `<a class="${cls || 'more'}" href="${esc(u)}"${ext}>${esc(label)}</a>`;
  };
  const titled = (text, url) => (safeUrl(url) ? link(url, text, 'title-link') : esc(text));

  function bodyOf(section) {
    switch (section) {
      case 'about': {
        const a = SITE.about || {};
        return `<h2 id="panel-title">${esc(a.title || 'About')}</h2>${paras(a.body)}` +
          (a.facts && a.facts.length ? `<ul class="facts">${a.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : '');
      }
      case 'experience': {
        const e = SITE.experience || {};
        return `<h2 id="panel-title">Experience</h2><ol class="rows">${(e.items || []).map((it) => `
          <li><div class="row-head"><span class="row-title">${esc(it.role)}</span><span class="row-when">${esc(it.when)}</span></div>
          <div class="row-sub">${esc(it.org)}</div>${it.note ? `<p>${esc(it.note)}</p>` : ''}</li>`).join('')}</ol>
          ${e.resume ? link(e.resume.url, (e.resume.label || 'Résumé') + ' →') : ''}`;
      }
      case 'projects': {
        const p = SITE.projects || {};
        return `<h2 id="panel-title">Projects</h2><ol class="rows">${(p.items || []).map((it) => `
          <li><div class="row-head"><span class="row-title">${titled(it.name, it.url)}</span></div>
          ${it.summary ? `<p>${esc(it.summary)}</p>` : ''}</li>`).join('')}</ol>`;
      }
      case 'readings': {
        const r = SITE.readings || {};
        return `<h2 id="panel-title">Readings</h2><ol class="rows">${(r.items || []).map((it) => `
          <li><div class="row-head"><span class="row-title"><em>${titled(it.title, it.url)}</em></span></div>
          <div class="row-sub">${esc(it.author)}</div>${it.note ? `<p>${esc(it.note)}</p>` : ''}</li>`).join('')}</ol>`;
      }
      case 'contact': {
        const c = SITE.contact || {};
        return `<h2 id="panel-title">Contact</h2>${paras(c.note)}
          ${c.email ? link('mailto:' + c.email, c.email, 'email') : ''}
          <div class="links">${(c.links || []).map((l) => link(l.url, l.label)).join('<span class="dot">·</span>')}</div>`;
      }
      default: return '';
    }
  }

  // --------------------------------------------------------------- caught
  function save() { try { localStorage.setItem('dock.caught.v2', JSON.stringify([...caught])); } catch (e) { /* ok */ } }
  function markCaught(key) { if (caught.has(key)) return false; caught.add(key); save(); refresh(); return true; }
  const isCaught = (key) => caught.has(key);
  function refresh() {
    $('#count').textContent = `${fishList.filter((f) => caught.has(f.key)).length}/${fishList.length}`;
    const list = $('#index-list');
    list.innerHTML = '';
    for (const f of fishList) {
      const sp = FISH.SPECIES[f.key];
      const got = caught.has(f.key);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.className = 'idx' + (got ? ' got' : '');
      b.innerHTML = `<span class="idx-label">${esc(sp.label)}</span><span class="idx-fish">${got ? esc(sp.name) : 'in the lake'}</span>`;
      b.addEventListener('click', () => { closeIndex(); got ? H.onOpen(f.key) : H.onPick(f.key); });
      li.appendChild(b);
      list.appendChild(li);
    }
  }

  // ---------------------------------------------------------------- panel
  function openPanel(key, opts) {
    opts = opts || {};
    const sp = FISH.SPECIES[key];
    const el = $('#panel');
    $('#panel-kicker').textContent = `${sp.name}${opts.when ? ' · caught at ' + opts.when : ''}`;
    $('#panel-body').innerHTML = bodyOf(sp.section);
    $('#panel-flavor').textContent = sp.flavor;
    $('#panel-release').textContent = opts.fromIndex ? 'Close' : 'Let it go';
    const pic = $('#panel-pic');
    pic.innerHTML = '';
    pic.appendChild(FISH.portrait(key, 150, 64, opts.colors));
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add('show');
    panel.open = true;
    panel.lastFocus = document.activeElement;
    $('#panel-body').scrollTop = 0;
    setTimeout(() => $('#panel-close').focus({ preventScroll: true }), 50);
  }
  function closePanel() {
    if (!panel.open) return;
    const el = $('#panel');
    panel.open = false;
    el.classList.remove('show');
    setTimeout(() => { if (!panel.open) el.hidden = true; }, 450);
    if (panel.lastFocus && panel.lastFocus.focus) panel.lastFocus.focus({ preventScroll: true });
    H.onClosed && H.onClosed();
  }

  // ---------------------------------------------------------------- index
  const indexOpen = () => $('#index').classList.contains('show');
  function openIndex() { const el = $('#index'); el.hidden = false; void el.offsetWidth; el.classList.add('show'); $('#index-btn').setAttribute('aria-expanded', 'true'); }
  function closeIndex() { const el = $('#index'); el.classList.remove('show'); $('#index-btn').setAttribute('aria-expanded', 'false'); setTimeout(() => { if (!indexOpen()) el.hidden = true; }, 300); }

  // ------------------------------------------------------- labels & voice
  function tip(title, sub, x, y) {
    const el = $('#tip');
    if (!title) { el.classList.remove('show'); return; }
    el.innerHTML = `<span class="tip-sub">${esc(sub)}</span><span class="tip-title">${esc(title)}</span>`;
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    el.classList.add('show');
  }
  let voiceAnchor = { x: 0, y: 0 };
  function say(text, ms) {
    const el = $('#voice');
    el.textContent = text;
    el.classList.add('show');
    placeVoice(voiceAnchor.x, voiceAnchor.y);
    clearTimeout(voiceTimer);
    voiceTimer = setTimeout(() => el.classList.remove('show'), ms || 3200);
  }
  function placeVoice(x, y) {
    voiceAnchor = { x, y };
    const el = $('#voice');
    const w = el.offsetWidth;
    const px = Math.max(16, Math.min(innerWidth - w - 16, x - w / 2));
    el.style.transform = `translate(${Math.round(px)}px, ${Math.round(y - el.offsetHeight)}px)`;
  }
  function hint(text) {
    const el = $('#hint');
    clearTimeout(hintTimer);
    el.classList.remove('show');
    hintTimer = setTimeout(() => { el.textContent = text; if (text) el.classList.add('show'); }, 500);
  }
  function setLight(name) { $('#light-btn').textContent = name; }

  function init(opts) {
    H = opts.handlers;
    fishList = opts.fish;
    document.title = `${SITE.name}`;
    $('#brand h1').textContent = SITE.name;
    $('#brand p').textContent = SITE.tagline || '';
    $('#panel-close').addEventListener('click', closePanel);
    $('#panel-release').addEventListener('click', closePanel);
    $('#index-btn').addEventListener('click', () => (indexOpen() ? closeIndex() : openIndex()));
    $('#index-all').addEventListener('click', () => {
      fishList.forEach((f) => caught.add(f.key)); save(); refresh();
      hint('Everything is in the index now.');
    });
    $('#light-btn').addEventListener('click', () => H.onLight());
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { if (panel.open) closePanel(); else if (indexOpen()) closeIndex(); return; }
      const k = e.key.toLowerCase();
      if (k === 'i') indexOpen() ? closeIndex() : openIndex();
      else if (k === 'd') H.onLight();
    });
    addEventListener('pointerdown', (e) => {
      if (indexOpen() && !e.target.closest('#index') && !e.target.closest('#index-btn')) closeIndex();
    });
    refresh();
  }

  window.UI = {
    init, openPanel, closePanel, markCaught, isCaught, tip, say, placeVoice, hint, setLight,
    get panelOpen() { return panel.open; }
  };
})();
