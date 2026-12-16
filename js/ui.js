/* ==========================================================================
   UI: catch cards, the Fisherman's Log, tooltips, speech, toasts.
   ========================================================================== */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const SP = window.Sprites;
  const SITE = window.SITE;

  const CATS = [
    ['about', 'About'],
    ['experience', 'Experiences'],
    ['project', 'Projects'],
    ['reading', 'Readings'],
    ['thought', 'Thoughts'],
    ['contact', 'Contact'],
    ['resume', 'Résumé'],
    ['secret', 'Legendary']
  ];

  let H = {};               // handlers from the game
  let creatures = [];
  let caught = new Set();
  try { caught = new Set(JSON.parse(localStorage.getItem('dock.caught') || '[]')); } catch (e) { /* fresh */ }
  let card = { open: false, fromLog: false, lastFocus: null };
  let speechTimer = 0, toastTimer = 0;

  // ------------------------------------------------------------- helpers
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const paras = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((p) => `<p>${esc(p)}</p>`).join('');
  const safeUrl = (u) => (u && /^(https?:|mailto:|\/|\.\/|[\w-]+\.)/i.test(u) ? u : '');
  const link = (url, label, cls) => {
    const u = safeUrl(url);
    if (!u) return '';
    const ext = /^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : '';
    return `<a class="${cls || 'link'}" href="${esc(u)}"${ext}>${esc(label)}</a>`;
  };
  const chips = (arr) => (arr && arr.length ? `<ul class="chips">${arr.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '');
  const stars = (n) => (n ? `<span class="stars" aria-label="${n} out of 5">${'★'.repeat(n)}<span class="dim">${'★'.repeat(5 - n)}</span></span>` : '');

  function titleOf(c) {
    const it = c.item || {};
    switch (c.cat) {
      case 'about': return 'About me';
      case 'experience': return `${it.role || ''}${it.org ? ' · ' + it.org : ''}`;
      case 'reading': return it.title || 'A reading';
      case 'project': return it.name || 'A project';
      case 'thought': return it.title || 'A thought';
      case 'contact': return 'Say hello';
      case 'resume': return 'Résumé';
      case 'secret': return it.title || '???';
      default: return '';
    }
  }

  function bodyOf(c) {
    const it = c.item || {};
    switch (c.cat) {
      case 'about':
        return `<h2 id="card-title">${esc(it.title)}</h2>${paras(it.body)}` +
          (it.facts && it.facts.length ? `<ul class="fishlist">${it.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : '');
      case 'experience':
        return `<h2 id="card-title">${esc(it.role)}</h2>
          <div class="meta">${esc(it.org)}${it.when ? ' · ' + esc(it.when) : ''}${it.place ? ' · ' + esc(it.place) : ''}</div>
          ${paras(it.body)}
          ${it.highlights && it.highlights.length ? `<ul class="fishlist">${it.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
          ${chips(it.tags)}${link(it.link, 'More →')}`;
      case 'reading':
        return `<h2 id="card-title">${esc(it.title)}</h2>
          <div class="meta">by ${esc(it.author)} ${it.status ? `<span class="pill">${esc(it.status)}</span>` : ''} ${stars(it.rating)}</div>
          ${paras(it.note)}${link(it.link, 'Find it →')}`;
      case 'project':
        return `<h2 id="card-title">${esc(it.name)}</h2>
          <div class="meta">${esc(it.summary)}</div>${paras(it.body)}${chips(it.tags)}
          <div class="links">${(it.links || []).map((l) => link(l.url, l.label + ' →')).join('')}</div>`;
      case 'thought':
        return `<h2 id="card-title">${esc(it.title)}</h2>
          <div class="meta">${esc(it.date)}</div>${paras(it.body)}${link(it.link, 'Read the whole thing →')}`;
      case 'contact':
        return `<h2 id="card-title">A note, rolled up tight</h2>${paras(it.note)}
          ${it.email ? link('mailto:' + it.email, it.email, 'big-link') : ''}
          <div class="links">${(it.links || []).map((l) => link(l.url, l.label + ' →')).join('')}</div>`;
      case 'resume':
        return `<h2 id="card-title">Résumé</h2>${paras(it.note)}${link(it.url, 'Open the résumé ↓', 'big-link')}`;
      case 'secret':
        return `<h2 id="card-title">${esc(it.title)}</h2>${paras(it.body)}`;
      default: return '';
    }
  }

  // -------------------------------------------------------------- caught
  function save() { try { localStorage.setItem('dock.caught', JSON.stringify([...caught])); } catch (e) { /* ok */ } }
  function markCaught(id) {
    if (caught.has(id)) return false;
    caught.add(id); save(); refreshCount(); refreshLog();
    return true;
  }
  const isCaught = (id) => caught.has(id);
  function refreshCount() {
    const total = creatures.length;
    $('#log-count').textContent = `${[...caught].filter((id) => creatures.some((c) => c.id === id)).length}/${total}`;
  }

  // ---------------------------------------------------------------- card
  function openCard(c, opts) {
    opts = opts || {};
    const wrap = $('#card-wrap');
    const sp = SP.SPECIES[c.kind];
    const pc = SP.portrait(c.kind, c.variant);
    const pic = $('#card-pic');
    pic.width = pc.width; pic.height = pc.height;
    const pg = pic.getContext('2d');
    pg.clearRect(0, 0, pic.width, pic.height);
    pg.drawImage(pc, 0, 0);
    $('#card-new').hidden = !opts.fresh;
    $('#card-species').textContent = SP.speciesName(c.kind, c.variant);
    $('#card-cat').textContent = sp.cat;
    $('#card-body').innerHTML = bodyOf(c);
    $('#card-flavor').textContent = `“${sp.flavor}”`;
    $('#card-when').textContent = opts.when ? `Logged ${opts.when}` : '';
    $('#card-release').textContent = opts.fromLog ? 'Close' : (c.kind === 'boot' || c.kind === 'bottle' ? 'Toss it back ↩' : 'Release ↩');
    wrap.dataset.kind = c.kind;
    wrap.hidden = false;
    wrap.classList.remove('closing');
    void wrap.offsetWidth;
    wrap.classList.add('show');
    card.open = true; card.fromLog = !!opts.fromLog;
    card.lastFocus = document.activeElement;
    $('#card-body').scrollTop = 0;
    setTimeout(() => $('#card-release').focus({ preventScroll: true }), 60);
  }

  function closeCard() {
    if (!card.open) return;
    const wrap = $('#card-wrap');
    card.open = false;
    wrap.classList.remove('show');
    wrap.classList.add('closing');
    setTimeout(() => { if (!card.open) { wrap.hidden = true; wrap.classList.remove('closing'); } }, 220);
    const fromLog = card.fromLog;
    if (card.lastFocus && card.lastFocus.focus) card.lastFocus.focus({ preventScroll: true });
    H.onCardClosed && H.onCardClosed(fromLog);
  }

  // ----------------------------------------------------------------- log
  function openLog() { const el = $('#log'); el.hidden = false; requestAnimationFrame(() => el.classList.add('show')); refreshLog(); $('#log-close').focus({ preventScroll: true }); }
  function closeLog() { const el = $('#log'); el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 220); $('#log-btn').focus({ preventScroll: true }); }
  const logOpen = () => !$('#log').hidden && $('#log').classList.contains('show');

  function refreshLog() {
    const list = $('#log-list');
    if (!list) return;
    list.innerHTML = '';
    const n = creatures.filter((c) => caught.has(c.id)).length;
    $('#log-progress').style.setProperty('--p', creatures.length ? n / creatures.length : 0);
    $('#log-progress-label').textContent = `${n} of ${creatures.length} caught`;
    for (const [cat, label] of CATS) {
      const group = creatures.filter((c) => c.cat === cat);
      if (!group.length) continue;
      const sec = document.createElement('section');
      sec.innerHTML = `<h3>${esc(label)}</h3>`;
      const ul = document.createElement('ul');
      for (const c of group) {
        const got = caught.has(c.id);
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.className = 'entry' + (got ? ' got' : '');
        const icon = SP.portrait(c.kind, c.variant, !got);
        icon.className = 'icon';
        b.appendChild(icon);
        const txt = document.createElement('span');
        txt.className = 'txt';
        if (got) {
          txt.innerHTML = `<b>${esc(titleOf(c))}</b><small>${esc(SP.speciesName(c.kind, c.variant))}</small>`;
        } else {
          const hint = c.kind === 'moonfish' ? 'only surfaces after dark' : 'still in the lake';
          txt.innerHTML = `<b>???</b><small>${hint} · click to cast</small>`;
        }
        b.appendChild(txt);
        b.addEventListener('click', () => {
          closeLog();
          if (got) H.onOpenCaught && H.onOpenCaught(c.id);
          else H.onPick && H.onPick(c.id);
        });
        li.appendChild(b);
        ul.appendChild(li);
      }
      sec.appendChild(ul);
      list.appendChild(sec);
    }
  }

  // ------------------------------------------------------- tips & speech
  function tip(text, sub, x, y) {
    const el = $('#tip');
    if (!text) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;
    const r = el.getBoundingClientRect();
    const px = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2));
    const py = Math.max(8, y - r.height - 6);
    el.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
  }

  let speechAnchor = { x: 0, y: 0 };
  function say(text, ms) {
    const el = $('#speech');
    el.textContent = text;
    el.hidden = false;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    placeSpeech(speechAnchor.x, speechAnchor.y);
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => { el.hidden = true; }, ms || 3200);
  }
  function placeSpeech(x, y) {
    speechAnchor = { x, y };
    const el = $('#speech');
    if (el.hidden) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    // sits up and to the LEFT of the fisherman so it never covers a dangling catch
    const px = Math.max(8, Math.min(innerWidth - w - 8, x - w + 22));
    el.style.transform = `translate(${Math.round(px)}px, ${Math.round(Math.max(8, y - h - 10))}px)`;
    el.style.setProperty('--tail', `${Math.round(Math.max(10, Math.min(w - 16, x - px - 4)))}px`);
  }

  function toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function setHint(text) {
    const el = $('#hint');
    if (el.textContent === text) return;
    el.classList.remove('show');
    setTimeout(() => { el.textContent = text; if (text) el.classList.add('show'); }, 250);
  }

  function setTime(phase) {
    const icons = { dawn: '◒', day: '☀', sunset: '◓', dusk: '☾', night: '☾' };
    const b = $('#time-btn');
    b.querySelector('.ico').textContent = icons[phase] || '☀';
    b.querySelector('.lbl').textContent = phase;
  }

  function setSound(on) {
    const b = $('#sound-btn');
    b.querySelector('.ico').textContent = on ? '♪' : '×';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? 'Sound on (M)' : 'Sound off (M)';
  }

  // ---------------------------------------------------------------- init
  function init(opts) {
    H = opts.handlers || {};
    creatures = opts.creatures;
    document.title = `${SITE.name} · The Dock`;
    $('#title h1').textContent = SITE.name;
    $('#title p').textContent = SITE.tagline || '';

    $('#card-release').addEventListener('click', closeCard);
    $('#card-x').addEventListener('click', closeCard);
    $('#card-wrap').addEventListener('pointerdown', (e) => { if (e.target.id === 'card-wrap') closeCard(); });

    $('#log-btn').addEventListener('click', () => (logOpen() ? closeLog() : openLog()));
    $('#log-close').addEventListener('click', closeLog);
    $('#log-reveal').addEventListener('click', () => {
      creatures.forEach((c) => caught.add(c.id)); save(); refreshCount(); refreshLog();
      toast('Every fish logged. Click any entry to read it.');
      H.onRevealAll && H.onRevealAll();
    });
    $('#log-reset').addEventListener('click', () => {
      caught.clear(); save(); refreshCount(); refreshLog();
      toast('The log is blank again. Happy fishing.');
    });
    $('#time-btn').addEventListener('click', () => H.onTime && H.onTime());
    $('#sound-btn').addEventListener('click', () => H.onSound && H.onSound());

    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { if (card.open) closeCard(); else if (logOpen()) closeLog(); return; }
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'l') { logOpen() ? closeLog() : openLog(); }
      else if (k === 't') H.onTime && H.onTime();
      else if (k === 'm') H.onSound && H.onSound();
      else if (k === ' ' && !card.open && !logOpen() && document.activeElement === document.body) { e.preventDefault(); H.onRandomCast && H.onRandomCast(); }
    });

    refreshCount();
    refreshLog();
  }

  window.UI = {
    init, openCard, closeCard, markCaught, isCaught, tip, say, placeSpeech, toast, setHint, setTime, setSound,
    titleOf, openLog, closeLog,
    get cardOpen() { return card.open; },
    get logOpen() { return logOpen(); }
  };
})();
