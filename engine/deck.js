/* Namma Exams deck engine: shared by every lesson deck. See engine/README.md.
   Needs engine/perfect-freehand.js loaded first (the engine adds it automatically if a deck forgets). */
(() => {
  'use strict';

  const W = 1280, H = 720;      // logical stage size (16:9)
  const BAND_MIN = 52;          // screen px kept free above and below the stage for controls (the stage then fills the width)
  const BAKE_CHUNK = 96, BAKE_OVERLAP = 24;   // live pen strokes: settled points are baked into a path, only the tail is recomputed
  const TAP_BACK = 0.35;        // taps on the left 35% of the stage go back
  const SWIPE_MIN = 60;         // screen px
  const TAP_SLOP = 16;          // screen px a tap may move
  const PALM_MS = 500;          // finger taps this soon after the Pencil lifts are ignored (palm lifting off)
  const PALM_SIZE = 44;         // touch contacts wider than this (CSS px) are palms, never navigation
  const HOLD_MS = 550;          // draw and hold this long to snap a stroke to a shape
  const LASER_MS = 2000;        // laser trail fades over this time
  const INTERACTIVE = 'button, a, input, select, textarea, label, [data-interactive]';
  const TYPES = ['title', 'illustration', 'diagram', 'map', 'blank-map', 'whiteboard', 'image', 'recap', 'end'];
  const PAGE_STYLES = [['white', 'White'], ['lined', 'Lined'], ['grid', 'Grid'], ['dotted', 'Dotted'], ['dark', 'Dark board']];

  const ENGINE = new URL('./', document.currentScript.src);
  const ROOT = new URL('../', ENGINE);
  const LESSON = location.pathname.replace(/[^/]*$/, '');      // lesson folder: key for ink and chapters

  const INK = ['#E3182D', '#1660E8', '#12A150', '#F57C00', '#8E24AA', 'auto'];   // 'auto' = black, or white on a dark page
  const HL = ['#FFE600', '#7CFF4F', '#FF6FD8', '#4FE3FF', '#FFA53D', '#B98CFF'];
  const LASER = ['#FF2D55', '#FFE600', '#38E1FF', '#7CFF4F', '#FF6FD8', '#FFFFFF'];
  const TOOLS = {
    pen: { label: 'Pen', sizes: [3.5, 5.5, 9], colors: INK },
    hl: { label: 'Highlighter', sizes: [16, 28, 44], colors: HL },
    eraser: { label: 'Eraser', sizes: [10, 20, 40] },
    shape: { label: 'Shapes (draw, then hold or lift to snap)', sizes: [3, 5, 9], colors: INK },
    lasso: { label: 'Lasso' },
    text: { label: 'Text', sizes: [32, 44, 60], colors: INK },
    laser: { label: 'Laser pointer', colors: LASER },
  };

  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    pen: svg('<path d="M15.5 4.5l4 4L9 19l-5 1 1-5z"/><path d="M13.5 6.5l4 4"/>'),
    hl: svg('<path d="M9 11l-5 5v4h4l5-5"/><path d="M9 11l6-6 4 4-6 6z"/><path d="M14 20h7" stroke="#FFE600" stroke-width="3"/>'),
    eraser: svg('<path d="M7 20h13"/><path d="M4.5 15.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8z"/><path d="M9 11l5 5"/>'),
    shape: svg('<circle cx="8" cy="15" r="5"/><path d="M12 3h9v9h-9z"/>'),
    lasso: svg('<path d="M7 17c-3-1.5-4-3.5-4-5.5C3 7 7.5 4 12.5 4S21 6.5 21 10s-4 6-9 6c-1.6 0-3-.2-4.3-.6" stroke-dasharray="3 2.6"/><path d="M7 17c0 2 1 3 3 3"/>'),
    text: svg('<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>'),
    laser: svg('<path d="M4 20l7.5-7.5"/><circle cx="14.5" cy="9.5" r="2.5" fill="currentColor"/><path d="M14.5 3v1.5M21 9.5h-1.5M19.2 4.8l-1 1M19.2 14.2l-1-1M9.8 4.8l1 1"/>'),
    hand: svg('<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4L2.4 16a2 2 0 0 1 2.8-2.8L7 15"/>'),
    undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    clear: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'),
    menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    prev: svg('<path d="M15 18l-6-6 6-6"/>'),
    next: svg('<path d="M9 18l6-6-6-6"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    delPage: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9.5 10.5l5 5M14.5 10.5l-5 5"/>'),
    rec: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" fill="#FF3B4E"/></svg>',
    copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  };
  const sizeIcon = w => `<svg viewBox="0 0 24 24"><path d="M5 12h14" stroke="currentColor" stroke-width="${w}" stroke-linecap="round"/></svg>`;

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const now = () => performance.now();

  registerServiceWorker();
  if (document.body.classList.contains('library')) setupLibraryUpdate();
  const deckEl = document.querySelector('.deck');
  if (!deckEl) return;           // library and YouTube pages: only the service worker

  // DOM
  let stage, inkWrap, hlCanvas, inkCanvas, liveCanvas, laserCanvas, bandTop, bandBottom, counterEl, dotsEl, menu, probe;
  let toolbar = {}, bottom = {};
  // Navigation
  let slides = [], cur = -1, step = 0, scale = 1, stageRect = null;
  // Pinch zoom of the whole slide: z (1 = fit), pan x/y in screen px inside the clip box; geom is the fitted stage box.
  const view = { z: 1, x: 0, y: 0 }, ZOOM_MAX = 5;
  let clip = null, pinch = null, geom = null, zoomBtn = null;
  // Ink: pages[pageId] = array of items; hist[pageId] = { undo: [], redo: [] }
  let pages = {}, hist = {}, boards = [], boardCount = 0, saveTimer = 0;
  let live = null, sel = null, textEdit = null, lastPenUp = -1e9, wakeLock = null;
  const touches = new Map();
  const laser = { trails: [] };
  const pathCache = new WeakMap();
  let frame = 0, inkDirty = false, liveDirty = false;
  // Chapter timer
  const chapterKey = 'nammaChapters:' + location.pathname;
  const savedChaptersKey = 'nammaChapters:' + LESSON;
  let rec = null, timerEl, timerTick = 0, msgTimer = 0;   // rec = { start: epoch ms, log: [{ id, t, title }] }

  const pref = loadPrefs();

  init();

  async function init() {
    if (!window.PerfectFreehand) await loadScript(ENGINE + 'perfect-freehand.js');
    if (!window.NammaIntro) await loadScript(ENGINE + 'intro.js');
    if (!window.NammaCta) await loadScript(ENGINE + 'cta.js');
    await includeSvgs();
    slides = [...deckEl.querySelectorAll(':scope > .slide')];
    assignIds();
    const stored = await loadStore();
    if (stored) {
      pages = stored.pages || {};
      boards = stored.boards || [];
      boardCount = stored.boardCount || boards.length;
      boards.forEach(placeBoard);
      slides = [...deckEl.querySelectorAll(':scope > .slide')];
    }
    slides.forEach(prepSlide);
    buildChrome();
    loadChapters();
    layout();
    addEventListener('resize', layout);
    addEventListener('orientationchange', () => setTimeout(layout, 300));
    bindInput();
    go(hashSlide(), 0);
    setupIntro();
    addEventListener('hashchange', () => { const i = hashSlide(); if (i !== cur) go(i, 0); });
    document.fonts?.ready.then(() => { inkDirty = true; requestDraw(); });
    watchForUpdates();
  }

  function loadScript(src) {
    return new Promise(res => { const s = el('script'); s.src = src; s.onload = s.onerror = res; document.head.append(s); });
  }

  /* ---------- Inline SVG maps: <div class="map-frame" data-svg="…svg" data-layers="rivers forest cities"> ----------
     Groups in the file marked data-layer="base" always show. Listed layers switch on one per step, in order
     ("name@0" = shown from the start, "name@3" = at step 3). Unlisted layers are removed. */
  async function includeSvgs() {
    await Promise.all([...deckEl.querySelectorAll('[data-svg]')].map(async box => {
      try {
        const res = await fetch(box.dataset.svg);
        if (!res.ok) throw new Error(res.status);
        box.innerHTML = uniqueIds((await res.text()).replace(/^[\s\S]*?(?=<svg)/, ''));
        const at = {};
        let n = (+box.dataset.layersFrom || 1) - 1;
        for (const tok of (box.dataset.layers || '').split(/[\s,]+/).filter(Boolean)) {
          const [name, s] = tok.split('@');
          if (s === undefined) at[name] = ++n; else { at[name] = +s; n = Math.max(n, +s); }
        }
        box.querySelectorAll('[data-layer]').forEach(g => {
          const name = g.dataset.layer;
          if (name === 'base') return;
          if (!(name in at)) g.remove();
          else if (at[name] > 0) g.dataset.step = at[name];
        });
        // Markers and labels always sit above fills and lines, whatever the file order.
        const svg = box.querySelector('svg');
        box.querySelectorAll('[data-layer]').forEach(g => { if (/^(badges-|hq-|name-|smart-|pins-|labels-)/.test(g.dataset.layer)) svg.append(g); });
      } catch (err) {
        box.innerHTML = `<p class="svg-error">Could not load ${esc(box.dataset.svg)}. Open decks through the local server or GitHub Pages, not as a file.</p>`;
      }
    }));
  }

  // The same map may be inlined several times on one page: prefix its ids so clip paths and <use> links stay separate.
  let svgCount = 0;
  function uniqueIds(text) {
    const uid = 'svg' + (++svgCount) + '-';
    return text.replace(/\bid="([^"]+)"/g, (m, id) => `id="${uid}${id}"`)
      .replace(/url\(#([^)]+)\)/g, (m, id) => `url(#${uid}${id})`)
      .replace(/href="#([^"]+)"/g, (m, id) => `href="#${uid}${id}"`);
  }

  // Stable page ids so saved ink stays with its slide: data-id, else "type:label" (numbered if repeated).
  function assignIds() {
    const seen = {};
    for (const s of slides) {
      if (s.dataset.pageId) continue;
      const base = s.dataset.id || `${slideType(s)}:${slideLabel(s)}`;
      const n = seen[base] = (seen[base] || 0) + 1;
      s.dataset.pageId = n > 1 ? `${base}#${n}` : base;
    }
  }

  function prepSlide(s) {
    if (s._prepped) return;
    s._prepped = true;
    // Every end card gets Like · Subscribe · Share under the channel details; it plays (with soft sounds) on entry.
    if (s.classList.contains('end') && window.NammaCta && !s.querySelector('.cta')) {
      const row = NammaCta.build(s.querySelector('.left') || s);
      row.dataset.noCollapse = '';
      s.addEventListener('deck:enter', () => { if (!stage.classList.contains('layout-checking')) setTimeout(() => NammaCta.play(row, { sound: true }), 500); });
      s.addEventListener('deck:leave', () => row.classList.remove('play'));
    }
    if (!s.querySelector(':scope > .brand-mark')) {
      s.append(el('div', 'brand-mark', `<img src="${ENGINE}icons/mark.png" alt=""><span>Namma Exams <span class="kn">(ನಮ್ಮ ಎಕ್ಸಾಮ್ಸ್)</span></span>`));
    }
    let auto = 0;
    s.querySelectorAll('.step:not([data-step])').forEach(e => { e.dataset.step = ++auto; });
    let max = 0;
    s.querySelectorAll('[data-step], [data-on], [data-off]').forEach(e => {
      for (const k of ['step', 'on', 'off']) if (e.dataset[k]) max = Math.max(max, +e.dataset[k]);
    });
    if (s.dataset.steps) max = Math.max(max, +s.dataset.steps);   // steps driven by scripts (e.g. a 3D scene)
    s._steps = max;
  }

  /* ---------- Navigation ---------- */
  function go(i, n = 0) {
    i = clamp(i | 0, 0, slides.length - 1);
    const s = slides[i];
    if (n === 'end') n = s._steps;
    n = clamp(n, 0, s._steps);
    if (i !== cur || !s.classList.contains('active')) {
      commitText();
      cancelLive();
      sel = null;
      const old = slides[cur];
      if (old && old !== s) { old.classList.remove('active'); old.dispatchEvent(new CustomEvent('deck:leave', { bubbles: true })); old.querySelectorAll('.box-collapsed').forEach(b => b.classList.remove('box-collapsed')); }
      resetView();
      cur = i;
      s.classList.add('active');
      addCollapsers(s);
      inkWrap.classList.toggle('dark', s.classList.contains('dark'));
      inkDirty = liveDirty = true;
      requestDraw();
      s.dispatchEvent(new CustomEvent('deck:enter', { bubbles: true, detail: { step: n } }));
      history.replaceState(null, '', '#' + (i + 1));
      logChapter();
      renderToolbar();
      updatePageButtons();
    }
    step = n;
    s.dataset.at = n;
    s.querySelectorAll('[data-step]').forEach(e => e.classList.toggle('on', +e.dataset.step <= n));
    s.querySelectorAll('[data-on]').forEach(e => e.classList.toggle('on', +e.dataset.on <= n));
    s.querySelectorAll('[data-off]').forEach(e => e.classList.toggle('off', +e.dataset.off <= n));
    s.dispatchEvent(new CustomEvent('deck:step', { bubbles: true, detail: { step: n } }));
    updateCounter();
  }
  function next() { if (step < slides[cur]._steps) go(cur, step + 1); else if (cur < slides.length - 1) go(cur + 1, 0); }
  // Going back to the previous slide starts it from the beginning, ready to build again.
  function prev() { if (step > 0) go(cur, step - 1); else if (cur > 0) go(cur - 1, 0); }
  function hashSlide() { return Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1); }

  window.Deck = {
    go, next, prev,
    get slide() { return cur; }, get step() { return step; },
    get pageId() { return pageId(); },
    get items() { return items().map(it => ({ ...it })); },
    setTool, insertPage,
    checkLayout: () => checkLayout(),
  };

  /* ---------- Collapsible text boxes ----------
     Every caption card on a slide gets a small (–) button: a tap folds the card to a one-line pill (its title), so the
     slide underneath is free for the Pencil; (+) opens it again. Boxes are found by their background or border,
     outermost first; opt in with data-collapse, out with data-no-collapse. Cards open again when the slide is left. */
  const BOX_HINT = '.hud, .side, .legend, .card, .title-card, .title-plate, .tile, .c5, .lf, .word, .cards > *, [data-collapse]';
  function addCollapsers(s) {
    if (s._boxed) return; s._boxed = true;
    const skip = 'svg, .map-frame, .terrain3d, .brand-mark, .guides, .ink-text-edit, .t3-tags, .box-toggle, .box-title, [data-no-collapse]';
    const cell = e => { const p = e.parentElement; if (!p || p.parentElement !== s) return false; const d = getComputedStyle(p).display; return (d === 'grid' || d === 'flex') && e.offsetWidth >= 200 && e.offsetHeight >= 120; };   // a column or card of a layout grid
    const painted = e => { const cs = getComputedStyle(e); return (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0; };
    // a grid cell counts only when it is not itself a group of painted cards (then each card gets its own button)
    const boxy = e => e.matches(BOX_HINT) || painted(e) || (cell(e) && ![...e.children].some(c => painted(c) && c.textContent.trim()));
    const found = [];
    for (const e of s.querySelectorAll('*')) {
      if (e.closest(skip) || e.closest('.slide') !== s) continue;
      if (!e.textContent.trim() || !boxy(e)) continue;
      // a panel that holds a map or a big drawing is not a text box: its caption cards inside get the buttons instead
      if (e.querySelector('.map-frame, .terrain3d, canvas') || [...e.querySelectorAll('svg')].some(v => v.offsetHeight > 120 || v.getBoundingClientRect().height > 120 * scale)) continue;
      const cs = getComputedStyle(e);
      if (cs.display === 'inline' || cs.display === 'contents') continue;
      if (found.some(f => f.contains(e))) continue;          // outermost box only
      if (!e.matches(BOX_HINT) && (e.offsetWidth < 110 || e.offsetHeight < 44)) continue;   // hinted cards may still be empty (step-revealed)
      found.push(e);
    }
    for (const box of found) {
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      const head = box.querySelector('h1, h2, h3, b, .kick, strong');
      const title = (head ? head.textContent : box.textContent).trim().replace(/\s+/g, ' ').slice(0, 28);
      const pill = el('span', 'box-title', title);
      const btn = button('–', 'Collapse this box', () => {
        const c = box.classList.toggle('box-collapsed');
        btn.textContent = c ? '+' : '–'; btn.title = c ? 'Open this box' : 'Collapse this box';
      }, 'box-toggle');
      box.append(pill, btn);
      box.dataset.box = '';   // a finger (or the Pencil in Hand mode) can drag the card anywhere on the slide
    }
  }

  /* ---------- Layout check (menu, or C on the Mac) ----------
     Walks every slide and step and lists text that spills out of its box, leaves the stage, or overlaps other text.
     Offending elements get a red outline until the next check. */
  async function checkLayout() {
    const startSlide = cur, startStep = step, problems = [];
    window.NammaIntro?.skip();
    resetView();
    stage.classList.add('layout-checking');   // hides the collapse buttons, which sit on the corner outside their box
    document.querySelectorAll('.layout-bad').forEach(e => e.classList.remove('layout-bad'));
    const sr = () => stage.getBoundingClientRect();
    const visible = e => { for (let n = e; n && n !== stage; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) return false; } return true; };
    const isBox = e => { const cs = getComputedStyle(e); return (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || parseFloat(cs.borderTopWidth) > 0 || cs.overflow === 'hidden' || e.matches('li, td, th'); };
    const textRect = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const rotated = (e, upto) => { for (let n = e; n; n = n === upto ? null : n.parentElement) { const m = getComputedStyle(n).transform.match(/^matrix\(([^)]+)\)/); if (m && Math.abs(+m[1].split(',')[1]) > .01) return true; } return false; };
    for (let i = 0; i < slides.length; i++) {
      const s = slides[i]; prepSlide(s);
      for (let n = 0; n <= s._steps; n++) {
        go(i, n);
        await new Promise(r => setTimeout(r, 520));
        const R = sr(), k = R.width / W, leaves = [];
        s.querySelectorAll('*').forEach(e => {
          if (e.closest('svg, .brand-mark, .t3-tags, canvas, .box-toggle, .box-title')) return;
          const own = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
          if (!own || !visible(e)) return;
          const t = textRect(e); if (!t.width) return;
          leaves.push({ e, t });
          const where = `slide ${i + 1} step ${n}: "${e.textContent.trim().slice(0, 40)}"`;
          if (t.left < R.left + 8 * k || t.right > R.right - 8 * k || t.top < R.top + 4 * k || t.bottom > R.bottom - 4 * k) { problems.push(where + ' leaves the stage'); e.classList.add('layout-bad'); return; }
          for (let b = e; b && b !== s; b = b.parentElement) {
            if (!isBox(b)) continue;
            const br = b.getBoundingClientRect();
            const vt = t.height * .22;   // glyph boxes are taller than line boxes; allow for that vertically
            if (rotated(e, b)) break;    // a rotated label: its range rect is axis-aligned, so the spill test means nothing
            if (t.left < br.left - 1 || t.right > br.right + 1 || t.top < br.top - vt || t.bottom > br.bottom + vt) { problems.push(where + ' spills out of its box'); e.classList.add('layout-bad'); }
            else if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') { problems.push(where + ' is cut off'); e.classList.add('layout-bad'); }
            break;
          }
        });
        for (let a = 0; a < leaves.length; a++) for (let b = a + 1; b < leaves.length; b++) {
          const A = leaves[a], B = leaves[b];
          if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
          const ox = Math.min(A.t.right, B.t.right) - Math.max(A.t.left, B.t.left), oy = Math.min(A.t.bottom, B.t.bottom) - Math.max(A.t.top, B.t.top);
          if (ox > 3 * k && oy > .35 * Math.min(A.t.height, B.t.height)) { problems.push(`slide ${i + 1} step ${n}: "${A.e.textContent.trim().slice(0, 25)}" overlaps "${B.e.textContent.trim().slice(0, 25)}"`); A.e.classList.add('layout-bad'); B.e.classList.add('layout-bad'); }
        }
      }
    }
    stage.classList.remove('layout-checking'); go(startSlide, startStep);
    const uniq = [...new Set(problems)];
    console.log(uniq.length ? 'Layout problems:\n' + uniq.join('\n') : 'Layout check: no problems');
    return uniq;
  }

  /* ---------- Blank pages inserted while teaching ---------- */
  function boardSlide(b) {
    const s = el('section', `slide whiteboard board ${b.style}`);
    s.dataset.label = 'Board ' + b.n;
    s.dataset.pageId = b.id;
    s.dataset.board = b.style;
    return s;
  }
  function placeBoard(b) {
    const s = boardSlide(b);
    const after = [...deckEl.children].find(x => x.dataset.pageId === b.after);
    if (after) after.after(s);
    else { const end = deckEl.querySelector(':scope > .slide.end'); end ? end.before(s) : deckEl.append(s); }
  }
  function insertPage(style) {
    const b = { id: 'board-' + Date.now().toString(36), after: pageId(), style, n: ++boardCount };
    boards.push(b);
    const s = boardSlide(b);
    slides[cur].after(s);
    prepSlide(s);
    slides = [...deckEl.querySelectorAll(':scope > .slide')];
    saveSoon();
    go(cur + 1, 0);
  }
  function deletePage() {
    const id = pageId(), b = boards.find(x => x.id === id);
    if (!b || !confirm(`Delete ${slideLabel(slides[cur])} and its ink?`)) return;
    boards = boards.filter(x => x !== b);
    boards.forEach(x => { if (x.after === id) x.after = b.after; });
    delete pages[id]; delete hist[id];
    const i = cur;
    slides[i].remove();
    slides = [...deckEl.querySelectorAll(':scope > .slide')];
    cur = -1;
    saveSoon();
    go(Math.max(0, i - 1), 0);
  }

  /* ---------- Chrome: stage, bands, menu ---------- */
  function buildChrome() {
    document.body.classList.add('deck-app');
    stage = el('div', 'stage');
    hlCanvas = el('canvas', 'ink-layer blend');     // highlighter: blended with the slide, so text shows through
    inkCanvas = el('canvas', 'ink-layer');
    liveCanvas = el('canvas', 'ink-layer');
    laserCanvas = el('canvas', 'ink-layer');
    stage.append(deckEl, el('div', 'guides'));
    clip = el('div', 'stage-clip');       // clips the stage when it is pinch-zoomed
    clip.append(stage);
    // Ink canvases sit outside the scaled stage, sized to it in real screen pixels, so strokes are never resampled.
    inkWrap = el('div', 'ink-wrap');
    inkWrap.append(hlCanvas, inkCanvas, liveCanvas, laserCanvas);

    bandTop = el('div', 'band band-top');
    buildToolbar();
    bandBottom = el('div', 'band band-bottom');
    buildBottomBand();

    menu = buildMenu();
    probe = el('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.append(clip, inkWrap, bandTop, bandBottom, menu, probe);
  }

  /* Buttons act on pointerup (finger, Pencil and mouse alike), so they never depend on iOS turning a tap into a click.
     A real click still works (keyboard, accessibility) and is ignored right after a pointer tap. */
  function onTap(node, fn) {
    let down = null;
    node.addEventListener('pointerdown', e => { if (e.button > 0) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    node.addEventListener('pointerup', e => {
      if (!down || down.id !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 30 || node.disabled) return;
      node._tapped = now();
      fn(e);
    });
    node.addEventListener('pointercancel', () => { down = null; });
    node.addEventListener('click', e => {
      if (node.tagName !== 'LABEL') e.preventDefault();
      if (now() - (node._tapped || -1e9) < 800 || node.disabled) return;
      fn(e);
    });
    return node;
  }
  function button(html, label, fn, cls) {
    const b = el('button', cls, html);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    return onTap(b, fn);
  }
  const sep = () => el('span', 'sep');

  function buildToolbar() {
    const tb = el('div', 'toolbar');
    const tools = el('div', 'tb-group');
    for (const t in TOOLS) tools.append(button(ICONS[t], TOOLS[t].label, () => setTool(t), 'tool tool-' + t));
    toolbar.ctx = el('div', 'tb-group ctx');
    toolbar.colors = el('div', 'tb-group colors');
    toolbar.hand = button(ICONS.hand, 'Hand: Pencil taps and swipes change slides', () => { pref.hand = !pref.hand; savePrefs(); renderToolbar(); }, 'hand');
    tb.append(tools, sep(), toolbar.ctx, sep(), toolbar.colors, sep(), toolbar.hand);
    bandTop.append(tb);
  }

  // Context group (sizes, eraser mode, lasso delete) and colours follow the selected tool.
  function renderToolbar() {
    if (!toolbar.ctx) return;
    const t = pref.tool, def = TOOLS[t];
    bandTop.querySelectorAll('.tool').forEach(b => b.classList.toggle('active', b.classList.contains('tool-' + t)));
    toolbar.hand.classList.toggle('active', pref.hand);
    bandTop.classList.toggle('hand-mode', pref.hand);

    toolbar.ctx.replaceChildren();
    if (t === 'eraser') {
      toolbar.ctx.append(
        button('Whole', 'Erase whole strokes', () => { pref.eraseMode = 'stroke'; savePrefs(); renderToolbar(); }, 'txt' + (pref.eraseMode === 'stroke' ? ' active' : '')),
        button('Part', 'Erase part of a stroke', () => { pref.eraseMode = 'partial'; savePrefs(); renderToolbar(); }, 'txt' + (pref.eraseMode === 'partial' ? ' active' : '')));
    }
    if (t === 'lasso') {
      const del = button(ICONS.clear + '<span>Delete</span>', 'Delete selection', deleteSelection, 'txt icon-txt');
      del.disabled = !sel;
      toolbar.ctx.append(del);
      toolbar.del = del;
    }
    if (def.sizes) {
      def.sizes.forEach((w, i) => toolbar.ctx.append(
        button(sizeIcon([1.5, 3.5, 6][i]), `${['Thin', 'Medium', 'Thick'][i]}`, () => { pref.size[t] = i; savePrefs(); renderToolbar(); }, 'size' + (pref.size[t] === i ? ' active' : ''))));
    }
    toolbar.ctx.classList.toggle('empty', !toolbar.ctx.children.length);

    toolbar.colors.replaceChildren();
    toolbar.colors.classList.toggle('off', !def.colors);
    const palette = def.colors || INK;
    for (const c of palette) {
      const b = button(`<span class="swatch${c === 'auto' ? ' auto' : ''}" style="--c:${c === 'auto' ? autoColor() : c}"></span>`,
        c === 'auto' ? 'Black (white on dark pages)' : 'Colour', () => { if (!def.colors) return; pref.color[t] = c; savePrefs(); renderToolbar(); },
        'color' + (def.colors && pref.color[t] === c ? ' active' : ''));
      b.disabled = !def.colors;
      toolbar.colors.append(b);
    }
    // Custom colour: the native colour input sits over the swatch so a tap opens the picker directly.
    const custom = def.colors && !palette.includes(pref.color[t]) ? pref.color[t] : '';
    const lab = el('label', 'color custom' + (custom ? ' active' : ''), `<span class="swatch" style="--c:${custom || 'conic-gradient(#f33, #fd0, #3c3, #39f, #a3f, #f33)'}"></span>`);
    lab.title = 'Custom colour';
    const input = el('input');
    input.type = 'color';
    input.value = /^#[0-9a-f]{6}$/i.test(custom) ? custom : '#00A3A3';
    input.disabled = !def.colors;
    input.addEventListener('input', () => {
      pref.color[t] = input.value;
      savePrefs();
      lab.querySelector('.swatch').style.setProperty('--c', input.value);
      toolbar.colors.querySelectorAll('.color').forEach(b => b.classList.toggle('active', b === lab));
    });
    lab.append(input);
    // Open the picker from pointerup too, in case iOS doesn't turn the tap into a click.
    lab.addEventListener('pointerup', () => { if (!input.disabled && input.showPicker) try { input.showPicker(); lab._opened = now(); } catch (_) {} });
    lab.addEventListener('click', e => { if (now() - (lab._opened || -1e9) < 800) e.preventDefault(); });
    toolbar.colors.append(lab);
  }

  function setTool(t) {
    if (!TOOLS[t]) return;
    commitText();
    if (t !== 'lasso') sel = null;
    pref.tool = t;
    savePrefs();
    liveDirty = true; requestDraw();
    renderToolbar();
  }
  function autoColor() { return slides[cur]?.classList.contains('dark') ? '#FFFFFF' : '#111111'; }
  function colorFor(t) { const c = pref.color[t] || (TOOLS[t].colors || INK)[0]; return c === 'auto' ? autoColor() : c; }
  function sizeFor(t) { const s = TOOLS[t].sizes; return s ? s[clamp(pref.size[t] ?? 1, 0, 2)] : 0; }

  function buildBottomBand() {
    const left = el('div', 'band-side');
    left.append(button(ICONS.menu, 'Menu', openMenu));
    const yt = el('a', 'band-link yt-link', 'YouTube');
    yt.href = 'youtube.html';
    yt.hidden = true;
    fetch(yt.href, { method: 'HEAD' }).then(r => { yt.hidden = !r.ok; }).catch(() => {});
    onTap(yt, () => { saveNow(); location.href = yt.href; });
    bottom.add = button(ICONS.plus, 'Insert a blank page after this slide', () => bandBottom.classList.add('choosing'), 'add-page');
    bottom.del = button(ICONS.delPage, 'Delete this blank page', deletePage, 'del-page');
    bottom.update = button('↻ Update', 'A new version is published: reload', () => { saveNow().finally(() => location.reload()); }, 'band-link update');
    bottom.update.hidden = true;
    left.append(yt, bottom.add, bottom.del, bottom.update);

    const mid = el('div', 'nav');
    const ctr = el('div', 'counter-wrap');
    counterEl = el('div', 'counter');
    dotsEl = el('div', 'dots');
    ctr.append(counterEl, dotsEl);
    zoomBtn = button('1×', 'Zoomed in: tap to fit the slide again', resetView, 'band-link zoom');
    zoomBtn.hidden = true;
    // Band arrows jump whole slides (screen taps and swipes step through reveals).
    mid.append(button(ICONS.prev, 'Previous slide', () => go(cur - 1, 0)), ctr, button(ICONS.next, 'Next slide', () => go(cur + 1, 0)), zoomBtn);

    const right = el('div', 'band-side right');
    bottom.undo = button(ICONS.undo, 'Undo', undoInk);
    bottom.redo = button(ICONS.redo, 'Redo', redoInk);
    timerEl = el('div', 'timer-time');
    right.append(bottom.undo, bottom.redo, button(ICONS.clear, 'Clear page', clearPage), sep(),
      button(ICONS.rec + '<span>Start</span>', 'Start chapter timer', startTimer, 'timer-start'), timerEl,
      button(ICONS.copy, 'Copy chapters', copyChapters, 'timer-copy'));

    const chooser = el('div', 'page-chooser');
    chooser.append(el('span', 'chooser-label', 'New page'));
    for (const [style, name] of PAGE_STYLES) {
      chooser.append(button(`<i class="page-swatch ${style}"></i><span>${name}</span>`, `Insert a ${name.toLowerCase()} page`,
        () => { bandBottom.classList.remove('choosing'); insertPage(style); }, 'page-opt'));
    }
    chooser.append(button('Cancel', 'Cancel', () => bandBottom.classList.remove('choosing'), 'txt'));
    bandBottom.append(left, mid, right, chooser);
  }

  function updatePageButtons() {
    if (!bottom.del) return;
    bottom.del.hidden = !slides[cur]?.classList.contains('board');
    const h = hist[pageId()];
    bottom.undo.disabled = !h?.undo.length;
    bottom.redo.disabled = !h?.redo.length;
    if (toolbar.del) toolbar.del.disabled = !sel;
  }

  function layout() {
    const cs = getComputedStyle(probe);
    const sa = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
    const vw = innerWidth, vh = innerHeight;
    const availW = vw - sa.l - sa.r, availH = vh - sa.t - sa.b - 2 * BAND_MIN;
    scale = Math.max(0.1, Math.min(availW / W, availH / H));
    const sw = W * scale, sh = H * scale;
    const dpr = devicePixelRatio || 1, px = v => Math.round(v * dpr) / dpr;    // align to device pixels
    const x = px(sa.l + (availW - sw) / 2);
    const y = px(sa.t + BAND_MIN + (availH - sh) / 2);
    Object.assign(clip.style, { left: x + 'px', top: y + 'px', width: sw + 'px', height: sh + 'px' });
    bandTop.style.height = y + 'px';
    bandBottom.style.top = (y + sh) + 'px';
    bandBottom.style.height = (vh - y - sh) + 'px';
    for (const b of [bandTop, bandBottom]) { b.style.paddingLeft = Math.max(x, 8) + 'px'; b.style.paddingRight = Math.max(vw - x - sw, 8) + 'px'; }
    // One canvas pixel per device pixel: the canvas is drawn at screen size, not scaled by CSS.
    const cw = Math.round(sw * dpr), ch = Math.round(sh * dpr);
    Object.assign(inkWrap.style, { left: x + 'px', top: y + 'px', width: cw / dpr + 'px', height: ch / dpr + 'px' });
    for (const c of [hlCanvas, inkCanvas, liveCanvas, laserCanvas]) { c.width = cw; c.height = ch; }
    geom = { sw, sh, cw, ch, dpr };
    applyView();
  }

  /* ---------- Pinch zoom of the slide ----------
     The stage scales inside its clip box; the ink canvases stay at screen size and map stage coordinates through the
     same zoom and pan, so strokes stay crisp and aligned at every zoom. */
  function applyView() {
    if (!geom) return;
    const { sw, sh, cw, ch, dpr } = geom, z = view.z;
    view.x = clamp(view.x, sw - sw * z, 0);
    view.y = clamp(view.y, sh - sh * z, 0);
    stage.style.transform = `translate(${view.x}px, ${view.y}px) scale(${scale * z})`;
    for (const c of [hlCanvas, inkCanvas, liveCanvas, laserCanvas]) c.getContext('2d').setTransform(cw / W * z, 0, 0, ch / H * z, view.x * dpr, view.y * dpr);
    if (zoomBtn) { zoomBtn.hidden = z === 1; zoomBtn.textContent = z.toFixed(1).replace(/\.0$/, '') + '×'; }
    stageRect = null;
    inkDirty = liveDirty = true;
    requestDraw();
  }
  function resetView() { if (view.z === 1 && !view.x && !view.y) return; view.z = 1; view.x = view.y = 0; applyView(); }
  // Zoom to factor z keeping the screen point (cx, cy) (clip coordinates) over the same spot of the slide.
  function zoomAt(z, cx, cy) {
    z = clamp(z, 1, ZOOM_MAX);
    if (z < 1.04) { resetView(); return; }
    view.x = cx - (cx - view.x) * z / view.z;
    view.y = cy - (cy - view.y) * z / view.z;
    view.z = z;
    applyView();
  }
  function clipPoint(e) { const r = clip.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function onWheel(e) {
    if (e.target.closest('[data-orbit]')) return;    // the 3D viewer zooms itself
    e.preventDefault();
    const [cx, cy] = clipPoint(e);
    if (e.ctrlKey || e.metaKey) zoomAt(view.z * Math.exp(-e.deltaY * 0.01), cx, cy);   // trackpad pinch arrives as ctrl+wheel
    else if (view.z > 1) { view.x -= e.deltaX; view.y -= e.deltaY; applyView(); }
  }

  function updateCounter() {
    counterEl.textContent = `${cur + 1} / ${slides.length}`;
    const n = slides[cur]._steps;
    dotsEl.innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < step ? 'on' : ''}"></i>`).join('');
  }

  function slideType(s) { return TYPES.find(t => s.classList.contains(t)) || 'slide'; }
  function slideLabel(s) { return s.dataset.label || s.querySelector('h1, h2')?.textContent.trim().replace(/\s+/g, ' ') || slideType(s); }

  function buildMenu() {
    const m = el('div', 'deck-menu');
    const actions = el('div', 'menu-actions');
    const act = (text, fn) => { const b = button(text, text, () => fn(b)); actions.append(b); return b; };
    act('✕ Close', closeMenu);
    act('Library', () => { saveNow(); location.href = new URL('index.html', ROOT).href; });
    const de = document.documentElement;
    if ((de.requestFullscreen || de.webkitRequestFullscreen) && !navigator.standalone) act('Full screen', () => { closeMenu(); toggleFullscreen(); });
    act('Safe-zone guides', b => { stage.classList.toggle('show-guides'); b.classList.toggle('on', stage.classList.contains('show-guides')); });
    act('Play intro', () => { closeMenu(); window.NammaIntro?.play(); });
    act('Intro at start: ' + (pref.intro === false ? 'off' : 'on'), b => { pref.intro = pref.intro === false; savePrefs(); b.textContent = 'Intro at start: ' + (pref.intro ? 'on' : 'off'); });
    act('Reset chapter timer', () => { if (!rec || confirm('Reset the chapter timer?')) { closeMenu(); resetTimer(); } });
    act('Clear all ink in this lesson', () => {
      if (!confirm('Clear the ink on every page of this lesson? This cannot be undone.')) return;
      pages = {}; hist = {}; sel = null;
      saveNow(); inkDirty = liveDirty = true; requestDraw(); updatePageButtons(); closeMenu();
    });
    act('Reload latest version', () => forceRefresh());
    act('Check layout', async () => { closeMenu(); const p = await checkLayout(); alert(p.length ? p.length + ' layout problems (outlined in red):\n\n' + p.slice(0, 15).join('\n') : 'Layout check: no problems found.'); });
    m._grid = el('div', 'menu-slides');
    const tip = el('div', 'menu-tip', 'Pencil writes with the selected tool · finger taps: right = next, left = back · swipe left/right · Hand button: Pencil taps change slides<br>Pen, highlighter or shapes: draw and hold to snap to a line, arrow, circle or rectangle<br>Pinch with two fingers to zoom the slide, drag to move it, tap the ×-button to fit · (–) on a caption card folds it away<br>Mac: the mouse acts as the Pencil · ← → keys · P H E S L T K tools · Z undo · Y redo · G guides · M menu · F full screen · ctrl+wheel or + − 0 zoom');
    m.append(actions, m._grid, tip);
    return m;
  }
  function openMenu() {
    commitText();
    menu._grid.replaceChildren(...slides.map((s, i) => {
      const b = button(`<b>${i + 1}</b><span>${esc(slideLabel(s))}</span><small>${s.classList.contains('board') ? 'blank page' : slideType(s)}</small>`,
        slideLabel(s), () => { closeMenu(); go(i, 0); }, i === cur ? 'current' : '');
      return b;
    }));
    menu.classList.add('open');
  }
  function closeMenu() { menu.classList.remove('open'); }
  function toggleFullscreen() {
    const d = document, de = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (de.requestFullscreen || de.webkitRequestFullscreen)?.call(de);
  }

  /* ---------- Input ----------
     Only a pointerdown ON THE STAGE can start drawing or navigation; the bands handle their own buttons.
     Pencil (and the Mac mouse) use the selected tool; fingers only navigate. Hand mode: Pencil/mouse navigate too. */
  function bindInput() {
    stage.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onCancel);
    stage.addEventListener('contextmenu', e => e.preventDefault());
    stage.addEventListener('gesturestart', e => e.preventDefault());
    clip.addEventListener('wheel', onWheel, { passive: false });
    addEventListener('keydown', onKey);
    addEventListener('pagehide', () => { saveChapters(); saveNow(); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { saveChapters(); saveNow(); }
      else wakeLock = null;
    });
  }

  function onDown(e) {
    keepAwake();
    if (e.target.closest('.ink-text-edit, .box-toggle')) return;
    if (e.pointerType === 'touch') return touchDown(e);
    if (e.button > 0) return;
    if (pref.hand) return navDown(e);
    if (live) return;
    e.preventDefault();
    commitText();
    for (const g of touches.values()) g.ignore = true;     // a palm already resting
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    stageRect = stage.getBoundingClientRect();
    startTool(e, point(e));
  }

  function touchDown(e) {
    const palm = (live && live.type === 'pen') || e.width > PALM_SIZE || e.height > PALM_SIZE;
    navDown(e, { ignore: palm, noTap: now() - lastPenUp < PALM_MS });
    if (touches.size > 1) for (const g of touches.values()) g.multi = true;
    // Two fingers on the slide (not on a 3D scene, which zooms itself): pinch to zoom the slide, drag to pan it.
    if (touches.size === 2 && ![...touches.values()].some(g => g.target.closest?.('[data-orbit]'))) {
      const [a, b] = [...touches.values()].map(g => [g.cx, g.cy]);
      const [cx, cy] = clipPoint({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 });
      pinch = { ids: [...touches.keys()], d0: Math.hypot(a[0] - b[0], a[1] - b[1]), z0: view.z, sx: (cx - view.x) / view.z, sy: (cy - view.y) / view.z };
    } else pinch = null;
  }
  function navDown(e, o = {}) {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, t: now(), target: e.target, ...o });
  }

  function onMove(e) {
    const g = touches.get(e.pointerId);
    if (g) {
      g.cx = e.clientX; g.cy = e.clientY;
      if (pinch && pinch.ids.includes(e.pointerId) && pinch.ids.every(id => touches.has(id))) {
        const [a, b] = pinch.ids.map(id => touches.get(id)).map(t => [t.cx, t.cy]);
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const [cx, cy] = clipPoint({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 });
        const z = clamp(pinch.z0 * d / Math.max(1, pinch.d0), 1, ZOOM_MAX);
        if (z < 1.04) resetView();
        else { view.z = z; view.x = cx - pinch.sx * z; view.y = cy - pinch.sy * z; applyView(); }
        return;
      }
      // One finger on a caption card moves the card (a tap still turns the page or collapses it)
      const box = !live && touches.size === 1 && !g.ignore && !g.multi && g.target.closest?.('[data-box]');
      if (box && !g.target.closest('.box-toggle')) {
        if (g.drag || Math.hypot(e.clientX - g.x, e.clientY - g.y) > TAP_SLOP) {
          const k = scale * view.z;
          if (!g.drag) {
            const t = (box.style.translate || '0px 0px').split(' ').map(parseFloat), sr = stage.getBoundingClientRect(), br = box.getBoundingClientRect();
            const x0 = t[0] || 0, y0 = t[1] || 0, l = (br.left - sr.left) / k - x0, tp = (br.top - sr.top) / k - y0;   // the card's own place, in stage px
            g.drag = { box, x0, y0, min: [-l, -tp], max: [W - l - br.width / k, H - tp - br.height / k] };          // keep it on the stage
          }
          const d = g.drag;
          box.style.translate = `${clamp(d.x0 + (e.clientX - g.x) / k, d.min[0], d.max[0])}px ${clamp(d.y0 + (e.clientY - g.y) / k, d.min[1], d.max[1])}px`;
        }
        return;
      }
      // One finger on a zoomed slide pans it (a tap still turns the page)
      if (!live && view.z > 1 && touches.size === 1 && !g.ignore && !g.target.closest?.('[data-orbit]')) {
        if (g.panned || Math.hypot(e.clientX - g.x, e.clientY - g.y) > TAP_SLOP) {
          const lx = g.lx ?? g.x, ly = g.ly ?? g.y;
          view.x += e.clientX - lx; view.y += e.clientY - ly; applyView();
          g.lx = e.clientX; g.ly = e.clientY; g.panned = true;
        }
        return;
      }
    }
    if (!live || e.pointerId !== live.pid) return;
    const list = e.getCoalescedEvents?.() || [];
    for (const ev of list.length ? list : [e]) toolMove(point(ev), ev);
    const pred = e.getPredictedEvents?.() || [];
    live.pred = pred.map(ev => pressurePoint(point(ev), ev));
    liveDirty = true;
    requestDraw();
  }

  function onUp(e) {
    if (live && e.pointerId === live.pid) {
      if (live.type === 'pen') lastPenUp = now();
      finishTool(e);
      return;
    }
    const g = touches.get(e.pointerId);
    if (!g) return;
    touches.delete(e.pointerId);
    if (pinch && pinch.ids.includes(e.pointerId)) pinch = null;
    if (g.ignore || g.multi || g.panned || g.drag || (live && live.type === 'pen')) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (g.target.closest?.('[data-orbit]') && Math.hypot(dx, dy) > TAP_SLOP) return;   // a drag on a 3D scene turns it
    if (Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > 1.5 * Math.abs(dy)) { dx < 0 ? next() : prev(); return; }
    if (g.noTap || Math.hypot(dx, dy) > TAP_SLOP || now() - g.t > 700) return;
    if (g.target.closest?.(INTERACTIVE)) return;
    const r = stage.getBoundingClientRect();
    (e.clientX - r.left) / r.width < TAP_BACK ? prev() : next();
  }

  function onCancel(e) {
    if (live && e.pointerId === live.pid) finishTool(e);
    touches.delete(e.pointerId);
  }

  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.target.closest?.('textarea, input')) return;
    if (menu.classList.contains('open')) { if (e.key === 'Escape' || e.key === 'm') closeMenu(); return; }
    const toolKeys = { p: 'pen', h: 'hl', e: 'eraser', s: 'shape', l: 'lasso', t: 'text', k: 'laser' };
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case ' ': case 'PageDown': case 'Enter': next(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': prev(); break;
      case 'Home': go(0, 0); break;
      case 'End': go(slides.length - 1, 'end'); break;
      case 'Backspace': case 'Delete': if (sel) deleteSelection(); else prev(); break;
      case 'Escape': sel = null; liveDirty = true; requestDraw(); renderToolbar(); break;
      case 'g': stage.classList.toggle('show-guides'); break;
      case '0': resetView(); break;
      case '=': case '+': zoomAt(view.z * 1.25, geom.sw / 2, geom.sh / 2); break;
      case '-': zoomAt(view.z / 1.25, geom.sw / 2, geom.sh / 2); break;
      case 'c': checkLayout(); break;
      case 'm': openMenu(); break;
      case 'f': toggleFullscreen(); break;
      case 'z': undoInk(); break;
      case 'y': case 'Z': redoInk(); break;
      default:
        if (toolKeys[e.key]) setTool(toolKeys[e.key]); else return;
    }
    e.preventDefault();
  }

  async function keepAwake() {
    if (wakeLock || !navigator.wakeLock) return;
    try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } catch (_) {}
  }

  function point(e) {
    const r = stageRect || stage.getBoundingClientRect();
    const s = r.width / W;
    return [Math.round((e.clientX - r.left) / s * 10) / 10, Math.round((e.clientY - r.top) / s * 10) / 10];
  }
  function pressurePoint(p, e) {
    return [p[0], p[1], e.pointerType === 'pen' ? Math.round(clamp(e.pressure || 0.5, 0.05, 1) * 100) / 100 : 0.5];
  }

  /* ---------- Tools ---------- */
  function startTool(e, p) {
    const t = pref.tool;
    live = { pid: e.pointerId, type: e.pointerType, tool: t, start: p, pred: [] };
    if (t === 'pen' || t === 'hl' || t === 'shape') {
      live.item = { t: t === 'hl' ? 'hl' : 'pen', c: colorFor(t), w: sizeFor(t), p: [pressurePoint(p, e)] };
      if (e.pointerType !== 'pen' || t === 'shape') live.item.sim = true;
      live.still = p;
      armHold();
    } else if (t === 'eraser') {
      live.before = items();
      live.at = p;
      eraseAt(p);
    } else if (t === 'lasso') {
      const box = sel && selBox();
      if (box && dist(p, [box[2], box[3]]) < 30) {
        live.mode = 'scale'; live.before = items(); live.orig = sel.map(i => items()[i]);
        live.anchor = [box[0], box[1]]; live.d0 = Math.max(10, dist(live.anchor, p));
      } else if (box && p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3]) {
        live.mode = 'move'; live.before = items(); live.orig = sel.map(i => items()[i]);
      } else {
        sel = null; live.mode = 'lasso'; live.path = [p];
        renderToolbar();
      }
    } else if (t === 'laser') {
      laserAdd(p, true);
    }
    liveDirty = true;
    requestDraw();
  }

  function toolMove(p, e) {
    const t = live.tool;
    if (live.item || live.snap) {
      if (live.snap) { live.snap = resizeSnap(live.snap, p); return; }
      const pts = live.item.p, q = pts[pts.length - 1];
      if (dist(p, q) >= 0.6) pts.push(pressurePoint(p, e));
      if (dist(p, live.still) > 5) { live.still = p; armHold(); }
    } else if (t === 'eraser') {
      // interpolate so fast eraser moves don't skip strokes
      const a = live.at, n = Math.ceil(dist(a, p) / 6);
      for (let i = 1; i <= n; i++) eraseAt([a[0] + (p[0] - a[0]) * i / n, a[1] + (p[1] - a[1]) * i / n]);
      live.at = p;
    } else if (t === 'lasso') {
      if (live.mode === 'lasso') live.path.push(p);
      else {
        const f = live.mode === 'move'
          ? (dx => dy => q => [q[0] + dx, q[1] + dy])(p[0] - live.start[0])(p[1] - live.start[1])
          : (s => q => [live.anchor[0] + (q[0] - live.anchor[0]) * s, live.anchor[1] + (q[1] - live.anchor[1]) * s])(Math.max(0.1, dist(live.anchor, p) / live.d0));
        const s = live.mode === 'scale' ? Math.max(0.1, dist(live.anchor, p) / live.d0) : 1;
        const arr = live.before.slice();
        sel.forEach((idx, k) => { arr[idx] = transformItem(live.orig[k], f, s); });
        pages[pageId()] = arr;
        live.moved = true;
        inkDirty = true;
      }
    } else if (t === 'laser') {
      laserAdd(p);
    }
  }

  function finishTool(e) {
    const L = live;
    live = null;
    clearTimeout(L.hold);
    stageRect = null;
    const t = L.tool;
    if (L.item) {
      let item = L.snap || L.item;
      if (t === 'shape' && !L.snap) { const s = recognize(L.item.p, 'shape'); if (s) item = shapeItem(s, L.item); }
      addItem(item);
    } else if (t === 'eraser') {
      if (L.changed) record(pageId(), L.before), saveSoon();
    } else if (t === 'lasso') {
      if (L.mode === 'lasso') selectInside(L.path);
      else if (L.moved) { record(pageId(), L.before); saveSoon(); }
      renderToolbar();
    } else if (t === 'text') {
      if (e.type !== 'pointercancel' && dist(point(e), L.start) < 12) openText(L.start);
    } else if (t === 'laser') {
      laserEnd();
    }
    liveDirty = inkDirty = true;
    requestDraw();
    updatePageButtons();
  }

  function cancelLive() {
    if (!live) return;
    clearTimeout(live.hold);
    live = null;
    liveDirty = true;
  }

  // Draw and hold: snap the stroke so far to a line, arrow, circle or rectangle.
  function armHold() {
    clearTimeout(live.hold);
    const L = live;
    L.hold = setTimeout(() => {
      if (live !== L || L.snap || !L.item) return;
      const s = recognize(L.item.p, L.tool);
      if (!s) return;
      L.snap = L.tool === 'hl' ? { ...L.item, p: [s.a.concat(0.5), s.b.concat(0.5)] } : shapeItem(s, L.item);
      L.snap.kind = s.kind;
      liveDirty = true;
      requestDraw();
    }, HOLD_MS);
  }
  function shapeItem(s, from) { return { t: 'shape', kind: s.kind, a: s.a, b: s.b, c: from.c, w: from.w }; }
  // After a snap, keep holding and move to adjust the end of a straight line; other shapes stay as snapped.
  function resizeSnap(it, p) {
    if (it.t === 'hl') return { ...it, p: [it.p[0], [p[0], p[1], 0.5]] };
    return it.kind === 'line' ? { ...it, b: p } : it;
  }

  /* Shape recognition. Returns { kind, a, b } or null.
     line/arrow: a = start, b = end (tip). circle/ellipse/rect: a, b = opposite corners of the box. */
  function recognize(raw, tool) {
    const P = raw.map(q => [q[0], q[1]]);
    if (P.length < 3) return null;
    const xs = P.map(q => q[0]), ys = P.map(q => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = x1 - x0, h = y1 - y0, diag = Math.hypot(w, h);
    if (diag < 20) return null;
    const S = P[0], E = P[P.length - 1];
    const devFrom = (pts, a, b) => Math.max(...pts.map(q => segDist(q, a, b)));
    // straight line
    if (dist(S, E) > 25 && devFrom(P, S, E) < Math.max(7, 0.07 * dist(S, E))) return { kind: 'line', a: S, b: E };
    if (tool === 'hl') return null;
    // arrow drawn in one stroke: straight shaft to the tip, then a short head near the tip
    let ti = 0;
    P.forEach((q, i) => { if (dist(S, q) > dist(S, P[ti])) ti = i; });
    const tip = P[ti], shaft = dist(S, tip);
    if (shaft > 50 && ti < P.length - 3) {
      const head = P.slice(ti);
      let headLen = 0;
      for (let i = 1; i < head.length; i++) headLen += dist(head[i - 1], head[i]);
      if (devFrom(P.slice(0, ti + 1), S, tip) < Math.max(9, 0.08 * shaft) && headLen > 0.12 * shaft &&
        head.every(q => dist(q, tip) < 0.45 * shaft)) return { kind: 'arrow', a: S, b: tip };
    }
    // closed shapes
    if (dist(S, E) < 0.3 * diag && w > 20 && h > 20) {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      let eErr = 0, rErr = 0;
      for (const q of P) {
        const u = (q[0] - cx) / (w / 2), v = (q[1] - cy) / (h / 2);
        eErr += Math.abs(Math.hypot(u, v) - 1);
        rErr += 1 - Math.max(Math.abs(u), Math.abs(v));
      }
      eErr /= P.length; rErr /= P.length;
      const a = [x0, y0], b = [x1, y1];
      if (rErr < eErr && rErr < 0.14) return { kind: 'rect', a, b };
      if (eErr < 0.2) {
        if (Math.max(w, h) / Math.min(w, h) < 1.2) {            // nearly round: make it a circle
          const d = (w + h) / 2;
          return { kind: 'circle', a: [cx - d / 2, cy - d / 2], b: [cx + d / 2, cy + d / 2] };
        }
        return { kind: 'ellipse', a, b };
      }
    }
    return null;
  }

  function addItem(item) {
    const id = pageId();
    record(id, items());
    pages[id] = items().concat([item]);
    // Draw just the new item onto the kept ink, instead of redrawing the whole page at every pen lift.
    if (!inkDirty) drawItem((item.t === 'hl' ? hlCanvas : inkCanvas).getContext('2d'), item);
    saveSoon();
  }

  /* ---------- Eraser ---------- */
  function eraseAt(p) {
    const r = sizeFor('eraser'), arr = items();
    let changed = false;
    const out = [];
    for (const it of arr) {
      const b = bounds(it);
      if (p[0] < b[0] - r || p[0] > b[2] + r || p[1] < b[1] - r || p[1] > b[3] + r || !hitItem(it, p, r)) { out.push(it); continue; }
      changed = true;
      if (pref.eraseMode === 'partial' && it.t !== 'text') out.push(...splitItem(it, p, r));
    }
    if (changed) { pages[pageId()] = out; live.changed = true; inkDirty = true; }
  }
  // Partial eraser: cut the stroke where the eraser touches it. Shapes become plain polylines first.
  function splitItem(it, p, r) {
    const lines = it.t === 'shape' ? shapeLines(it) : [it.p];
    const base = it.t === 'shape' ? { t: 'poly', c: it.c, w: it.w } : { ...it };
    delete base.p;
    const rr = r + it.w * (it.t === 'hl' ? 0.25 : 0.4);
    const out = [];
    for (const line of lines) {
      let run = [];
      for (const q of densify(line, 3)) {
        if (dist(q, p) <= rr) { if (run.length > 1) out.push({ ...base, p: run }); run = []; }
        else run.push(q);
      }
      if (run.length > 1) out.push({ ...base, p: run });
    }
    return out;
  }
  function densify(line, step) {
    const out = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], n = Math.ceil(dist(a, b) / step);
      for (let k = 1; k <= n; k++) {
        const f = k / n, q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        if (a.length > 2) q.push(a[2] + (b[2] - a[2]) * f);
        out.push(q);
      }
    }
    return out;
  }

  /* ---------- Lasso ---------- */
  function selectInside(path) {
    sel = null;
    if (path.length < 3) return;
    const arr = items(), idx = [];
    arr.forEach((it, i) => {
      const pts = samplePoints(it);
      const inside = pts.filter(q => inPoly(q, path)).length;
      if (inside >= Math.max(1, pts.length * 0.5)) idx.push(i);
    });
    if (idx.length) sel = idx;
  }
  function selBox() {
    const arr = items();
    let b = null;
    for (const i of sel) {
      if (!arr[i]) continue;
      const q = bounds(arr[i]);
      b = b ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : q;
    }
    return b && [b[0] - 10, b[1] - 10, b[2] + 10, b[3] + 10];
  }
  function deleteSelection() {
    if (!sel) return;
    const id = pageId(), drop = new Set(sel);
    record(id, items());
    pages[id] = items().filter((_, i) => !drop.has(i));
    sel = null;
    inkDirty = liveDirty = true;
    requestDraw();
    saveSoon();
    renderToolbar();
    updatePageButtons();
  }
  function transformItem(it, f, s) {
    switch (it.t) {
      case 'text': { const [x, y] = f([it.x, it.y]); return { ...it, x, y, size: it.size * s }; }
      case 'shape': return { ...it, a: f(it.a), b: f(it.b), w: it.w * Math.sqrt(s) };
      default: return { ...it, w: it.w * Math.sqrt(s), p: it.p.map(q => { const r = f(q); return q.length > 2 ? [r[0], r[1], q[2]] : r; }) };
    }
  }
  function inPoly(q, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  /* ---------- Text ---------- */
  const font = size => `600 ${size}px Poppins, "Noto Sans Kannada", sans-serif`;
  function openText(p) {
    const arr = items();
    let index = -1;
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i].t === 'text' && inBox(p, bounds(arr[i]), 6)) { index = i; break; }
    const it = index >= 0 ? arr[index] : { t: 'text', x: p[0], y: p[1] - sizeFor('text') * 0.6, size: sizeFor('text'), c: colorFor('text'), text: '' };
    const ta = el('textarea', 'ink-text-edit');
    ta.value = it.text;
    ta.setAttribute('autocapitalize', 'sentences');
    Object.assign(ta.style, { left: it.x - 6 + 'px', top: it.y - 4 + 'px', fontSize: it.size + 'px', color: it.c });
    textEdit = { ta, index, it };
    const fit = () => {
      const ctx = inkCanvas.getContext('2d');
      ctx.font = font(it.size);
      const lines = ta.value.split('\n');
      ta.style.width = Math.max(it.size * 4, ...lines.map(l => ctx.measureText(l).width)) + it.size + 'px';
      ta.style.height = lines.length * it.size * 1.25 + 12 + 'px';
    };
    ta.addEventListener('input', fit);
    ta.addEventListener('blur', () => commitText());
    ta.addEventListener('keydown', e => { if (e.key === 'Escape') ta.blur(); });
    fit();
    stage.append(ta);
    inkDirty = true;
    requestDraw();
    ta.focus();
  }
  function commitText() {
    if (!textEdit) return;
    const { ta, index, it } = textEdit;
    textEdit = null;
    const text = ta.value.replace(/\s+$/, '');
    ta.remove();
    inkDirty = true;
    requestDraw();
    if (text === it.text) return;
    const id = pageId(), arr = items().slice();
    record(id, items());
    if (index >= 0) { if (text) arr[index] = { ...it, text }; else arr.splice(index, 1); }
    else arr.push({ ...it, text });
    pages[id] = arr;
    saveSoon();
    updatePageButtons();
  }

  /* ---------- Laser pointer: glowing trail that fades, never saved ---------- */
  /* The trail is smoothed once, as the Pencil moves (quadratic curves through the midpoints of its samples), so its
     shape never changes afterwards: the tail just shortens as each part reaches 2 seconds, and the end fades out. */
  function laserAdd(p, startStroke) {
    const t = now();
    if (startStroke || !laser.trails.length) laser.trails.push({ raw: [], pts: [] });
    const tr = laser.trails[laser.trails.length - 1], raw = tr.raw;
    raw.push([p[0], p[1], t]);
    const n = raw.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    if (n === 1) tr.pts.push(raw[0]);
    else if (n === 2) laserLine(tr, raw[0], mid(raw[0], raw[1]));
    else {
      const a = mid(raw[n - 3], raw[n - 2]), c = raw[n - 2], b = mid(raw[n - 2], raw[n - 1]);
      const steps = Math.max(1, Math.ceil((dist(a, c) + dist(c, b)) / 2));
      for (let k = 1; k <= steps; k++) {
        const u = k / steps, v = 1 - u;
        tr.pts.push([v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1], a[2] + (b[2] - a[2]) * u]);
      }
    }
    laser.down = true;
    laser.color = colorFor('laser');
    requestDraw();
  }
  function laserLine(tr, a, b) {
    const steps = Math.max(1, Math.ceil(dist(a, b) / 2));
    for (let k = 1; k <= steps; k++) tr.pts.push([a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps, a[2] + (b[2] - a[2]) * k / steps]);
  }
  function laserEnd() {
    const tr = laser.trails[laser.trails.length - 1];
    if (tr && tr.raw.length > 1) {
      const r = tr.raw, last = r[r.length - 1];
      laserLine(tr, [(r[r.length - 2][0] + last[0]) / 2, (r[r.length - 2][1] + last[1]) / 2, (r[r.length - 2][2] + last[2]) / 2], last);
    }
    laser.down = false;
    requestDraw();
  }
  function drawLaser() {
    const ctx = wipe(laserCanvas), t = now();
    // Cut each trail where it turns 2 seconds old (interpolated, so the tail moves smoothly).
    laser.trails = laser.trails.filter((tr, i) => {
      const pts = tr.pts, live = laser.down && i === laser.trails.length - 1;
      let k = 0;
      while (k < pts.length && t - pts[k][2] >= LASER_MS) k++;
      if (k >= pts.length) { tr.pts = live ? pts.slice(-1) : []; return live; }
      if (k > 0) {
        const a = pts[k - 1], b = pts[k], u = (t - LASER_MS - a[2]) / Math.max(1, b[2] - a[2]);
        tr.pts = [[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, t - LASER_MS]].concat(pts.slice(k));
      }
      return true;
    });
    if (!laser.trails.length) return false;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const tr of laser.trails) {
      const pts = tr.pts;
      if (!pts.length) continue;
      // fade the whole trail out over its last half second
      ctx.globalAlpha = clamp((LASER_MS - (t - pts[pts.length - 1][2])) / 500, 0, 1);
      for (const pass of [{ w: 11, blur: 16, c: laser.color }, { w: 4, blur: 0, c: '#FFFFFF' }]) {
        ctx.lineWidth = pass.w; ctx.shadowBlur = pass.blur; ctx.shadowColor = laser.color; ctx.strokeStyle = pass.c;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        if (pts.length === 1) ctx.lineTo(pts[0][0] + 0.01, pts[0][1]);
        ctx.stroke();
      }
    }
    if (laser.down) {
      const tr = laser.trails[laser.trails.length - 1], q = tr.raw[tr.raw.length - 1];
      ctx.globalAlpha = 1; ctx.shadowBlur = 22; ctx.fillStyle = laser.color;
      ctx.beginPath(); ctx.arc(q[0], q[1], 9, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return true;
  }

  // Centripetal Catmull-Rom curve through the Pencil's samples, resampled every `step` px, so fast strokes stay
  // round without overshooting. A third value (pressure, or time for the laser) is interpolated linearly.
  function smoothPoints(P, step = 1.5) {
    if (P.length < 3) return P;
    const out = [P[0]], n = P.length;
    const ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
    const lerp = (a, b, ta, tb, t) => { const u = (t - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
    for (let i = 0; i < n - 1; i++) {
      const p1 = P[i], p2 = P[i + 1];
      const p0 = i > 0 ? P[i - 1] : ext(p1, p2), p3 = i < n - 2 ? P[i + 2] : ext(p2, p1);
      const t0 = 0, t1 = t0 + Math.max(1e-4, Math.sqrt(dist(p0, p1)));
      const t2 = t1 + Math.max(1e-4, Math.sqrt(dist(p1, p2))), t3 = t2 + Math.max(1e-4, Math.sqrt(dist(p2, p3)));
      const segs = Math.max(1, Math.ceil(dist(p1, p2) / step));
      for (let k = 1; k <= segs; k++) {
        const t = t1 + (t2 - t1) * k / segs;
        const a1 = lerp(p0, p1, t0, t1, t), a2 = lerp(p1, p2, t1, t2, t), a3 = lerp(p2, p3, t2, t3, t);
        const q = lerp(lerp(a1, a2, t0, t2, t), lerp(a2, a3, t1, t3, t), t1, t2, t);
        if (p1.length > 2) q.push(p1[2] + (p2[2] - p1[2]) * k / segs);
        out.push(q);
      }
    }
    return out;
  }

  /* ---------- Rendering (one requestAnimationFrame per screen refresh) ---------- */
  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function render() {
    frame = 0;
    if (cur < 0) return;
    if (inkDirty) { inkDirty = false; drawInk(); }
    if (liveDirty) { liveDirty = false; drawLive(); }
    if (drawLaser() || laser.down) requestDraw();
  }
  function wipe(c) {
    const ctx = c.getContext('2d');
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.restore();
    return ctx;
  }
  function drawInk() {
    const hctx = wipe(hlCanvas), ctx = wipe(inkCanvas), arr = items(), skip = textEdit && textEdit.index >= 0 ? arr[textEdit.index] : null;
    for (const it of arr) if (it !== skip) drawItem(it.t === 'hl' ? hctx : ctx, it);
  }
  function drawLive() {
    const ctx = wipe(liveCanvas);
    liveCanvas.classList.toggle('blend', !!live && (live.snap || live.item)?.t === 'hl');
    if (live?.snap) drawItem(ctx, live.snap);
    else if (live?.item) {
      const it = live.item;
      if (it.t === 'pen') bakeLive(live);
      const b = live.bake, from = b ? Math.max(0, b.n - BAKE_OVERLAP) : 0;
      const pts = (from ? it.p.slice(from) : it.p).concat(live.pred);
      ctx.save();
      ctx.fillStyle = it.c;
      if (b) ctx.fill(b.path);
      ctx.fill(outlinePath(PerfectFreehand.getStroke(smoothPoints(pts), freehandOptions(it, false))));
      ctx.restore();
    }
    if (live?.tool === 'eraser') {
      ctx.save();
      ctx.beginPath(); ctx.arc(live.at[0], live.at[1], sizeFor('eraser'), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    }
    if (live?.mode === 'lasso' && live.path.length > 1) {
      ctx.save();
      ctx.setLineDash([8, 6]); ctx.lineWidth = 2; ctx.strokeStyle = '#1660E8'; ctx.fillStyle = 'rgba(22,96,232,.06)';
      ctx.beginPath(); live.path.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    const box = sel && selBox();
    if (box) {
      ctx.save();
      ctx.setLineDash([8, 6]); ctx.lineWidth = 2; ctx.strokeStyle = '#1660E8';
      ctx.strokeRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      ctx.setLineDash([]); ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(box[2], box[3], 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // Long live strokes: fold the settled part into one path so each frame only recomputes the newest points.
  function bakeLive(L) {
    const p = L.item.p, b = L.bake || (L.bake = { n: 0, path: new Path2D() });
    if (p.length - b.n < BAKE_CHUNK) return;
    const to = p.length - BAKE_OVERLAP, from = Math.max(0, b.n - BAKE_OVERLAP);
    b.path.addPath(outlinePath(PerfectFreehand.getStroke(smoothPoints(p.slice(from, to + 1)), freehandOptions(L.item, false))));
    b.n = to;
  }

  function drawItem(ctx, it, cache = true) {
    ctx.save();
    if (it.t === 'pen' || it.t === 'hl') {
      let path = cache && pathCache.get(it);
      if (!path) {
        path = outlinePath(PerfectFreehand.getStroke(smoothPoints(it.p), freehandOptions(it, cache)));
        if (cache) pathCache.set(it, path);
      }
      ctx.fillStyle = it.c;
      ctx.fill(path);
    } else if (it.t === 'poly' || it.t === 'shape') {
      ctx.strokeStyle = it.c; ctx.lineWidth = it.w; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const line of it.t === 'poly' ? [it.p] : shapeLines(it)) line.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
      ctx.stroke();
    } else if (it.t === 'text') {
      ctx.fillStyle = it.c; ctx.font = font(it.size); ctx.textBaseline = 'top';
      it.text.split('\n').forEach((l, i) => ctx.fillText(l, it.x, it.y + i * it.size * 1.25));
    }
    ctx.restore();
  }
  function freehandOptions(it, last) {
    return it.t === 'hl'
      ? { size: it.w, thinning: 0, smoothing: 0.6, streamline: 0.35, simulatePressure: false, last }
      // low streamline: the line stays under the Pencil tip instead of trailing it; gentle thinning: light pressure still writes
      : { size: it.w, thinning: 0.4, smoothing: 0.5, streamline: 0.12, simulatePressure: !!it.sim, last, start: { cap: true, taper: 0 }, end: { cap: true, taper: 0 } };
  }
  function outlinePath(pts) {
    const p = new Path2D();
    if (!pts.length) return p;
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    p.closePath();
    return p;
  }

  // Geometry shared by drawing, erasing and the lasso.
  function shapeLines(it) {
    const [ax, ay] = it.a, [bx, by] = it.b;
    if (it.kind === 'line') return [[it.a, it.b]];
    if (it.kind === 'arrow') {
      const ang = Math.atan2(by - ay, bx - ax), len = Math.max(22, it.w * 4.5), sp = 0.5;
      const h1 = [bx - len * Math.cos(ang - sp), by - len * Math.sin(ang - sp)];
      const h2 = [bx - len * Math.cos(ang + sp), by - len * Math.sin(ang + sp)];
      return [[it.a, it.b], [h1, it.b, h2]];
    }
    if (it.kind === 'rect') return [[[ax, ay], [bx, ay], [bx, by], [ax, by], [ax, ay]]];
    const cx = (ax + bx) / 2, cy = (ay + by) / 2, rx = Math.abs(bx - ax) / 2, ry = Math.abs(by - ay) / 2, pts = [];
    for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    return [pts];
  }
  function textBox(it) {
    const ctx = inkCanvas.getContext('2d');
    ctx.font = font(it.size);
    const lines = it.text.split('\n');
    return [it.x, it.y, it.x + Math.max(...lines.map(l => ctx.measureText(l).width)), it.y + lines.length * it.size * 1.25];
  }
  function samplePoints(it) {
    if (it.t === 'text') { const b = textBox(it); return [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]]; }
    return it.t === 'shape' ? shapeLines(it).flat() : it.p;
  }
  function bounds(it) {
    if (it.t === 'text') return textBox(it);
    const pts = samplePoints(it), pad = it.w / 2;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
  }
  function inBox(p, b, pad = 0) { return p[0] >= b[0] - pad && p[0] <= b[2] + pad && p[1] >= b[1] - pad && p[1] <= b[3] + pad; }
  function hitItem(it, p, r) {
    if (it.t === 'text') return inBox(p, textBox(it), r);
    const rr = r + it.w / 2;
    for (const line of it.t === 'shape' ? shapeLines(it) : [it.p]) {
      if (line.length === 1 && dist(line[0], p) <= rr) return true;
      for (let i = 1; i < line.length; i++) if (segDist(p, line[i - 1], line[i]) <= rr) return true;
    }
    return false;
  }
  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
    const t = len ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len, 0, 1) : 0;
    return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
  }

  /* ---------- Undo / redo / clear (per page) ---------- */
  function pageId() { return slides[cur]?.dataset.pageId || ''; }
  function items() { return pages[pageId()] || []; }
  function record(id, before) {
    const h = hist[id] || (hist[id] = { undo: [], redo: [] });
    h.undo.push(before);
    if (h.undo.length > 100) h.undo.shift();
    h.redo.length = 0;
    updatePageButtons();
  }
  function undoInk() { stepHistory('undo', 'redo'); }
  function redoInk() { stepHistory('redo', 'undo'); }
  function stepHistory(from, to) {
    commitText();
    const id = pageId(), h = hist[id];
    if (!h?.[from].length) return;
    h[to].push(items());
    pages[id] = h[from].pop();
    sel = null;
    inkDirty = liveDirty = true;
    requestDraw();
    saveSoon();
    updatePageButtons();
    renderToolbar();
  }
  function clearPage() {
    commitText();
    if (!items().length) return;
    record(pageId(), items());
    pages[pageId()] = [];
    sel = null;
    inkDirty = liveDirty = true;
    requestDraw();
    saveSoon();
    renderToolbar();
  }

  /* ---------- Saving: ink and blank pages per lesson, in IndexedDB on this device ---------- */
  function openDb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('namma-exams', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('lessons');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function loadStore() {
    try {
      const db = await openDb();
      return await new Promise((res, rej) => {
        const r = db.transaction('lessons').objectStore('lessons').get(LESSON);
        r.onsuccess = () => res(r.result || null);
        r.onerror = () => rej(r.error);
      });
    } catch (_) { return null; }
  }
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
  async function saveNow() {
    clearTimeout(saveTimer);
    const keep = {};
    for (const id in pages) if (pages[id].length) keep[id] = pages[id];
    try {
      const db = await openDb();
      await new Promise((res, rej) => {
        const tx = db.transaction('lessons', 'readwrite');
        tx.objectStore('lessons').put({ v: 1, pages: keep, boards, boardCount, saved: Date.now() }, LESSON);
        tx.oncomplete = res;
        tx.onerror = () => rej(tx.error);
      });
    } catch (_) {}
  }

  function loadPrefs() {
    const d = { tool: 'pen', hand: false, eraseMode: 'stroke', size: { pen: 1, hl: 1, eraser: 1, shape: 1, text: 0 },
      color: { pen: INK[0], hl: HL[0], shape: INK[1], text: 'auto', laser: LASER[0] } };
    try {
      const s = JSON.parse(localStorage.getItem('nammaPrefs'));
      if (s) return { ...d, ...s, size: { ...d.size, ...s.size }, color: { ...d.color, ...s.color }, tool: TOOLS[s.tool] ? s.tool : 'pen' };
    } catch (_) {}
    return d;
  }
  function savePrefs() { try { localStorage.setItem('nammaPrefs', JSON.stringify(pref)); } catch (_) {} }

  /* ---------- Intro: the 45-second opener (engine/intro.js) ----------
     The deck opens on its cold-open frame when it starts at slide 1 and the intro is switched on. The first tap on the
     stage, or the chapter timer's Start, plays it; the title slide then enters afresh. It logs as the chapter "Intro". */
  function setupIntro() {
    if (!window.NammaIntro) return;
    NammaIntro.setup({
      stage, band: bandBottom, button,
      auto: hashSlide() === 0 && pref.intro !== false,
      lessonTitle: () => { const h = slides[0]?.querySelector('h1'); return h ? h.innerHTML : esc(document.title); },
      onStart: logIntro,
      onEnd: () => { const s = slides[cur]; if (!s) return; logChapter(); s.dispatchEvent(new CustomEvent('deck:enter', { bubbles: true, detail: { step } })); },
    });
  }

  function logIntro() {
    if (!rec || rec.log.some(c => c.id === 'intro')) return;
    rec.log.push({ id: 'intro', t: Math.round((Date.now() - rec.start) / 1000), title: 'Intro' });
    saveChapters();
  }

  /* ---------- Chapter timer: tap Start when recording begins; logs when each page first appears ---------- */
  function startTimer() {
    rec = { start: Date.now(), log: [] };
    const intro = window.NammaIntro;
    if (intro?.armed) intro.play();           // Start also plays the intro, which logs itself at 0:00
    else if (intro?.busy) logIntro();         // already playing (tapped on the stage first): it still opens the chapters
    else logChapter();
    showTimer();
  }
  function resetTimer() { rec = null; try { sessionStorage.removeItem(chapterKey); } catch (_) {} showTimer(); }
  function logChapter() {
    const id = pageId();
    if (!rec || !id || rec.log.some(c => c.id === id) || window.NammaIntro?.busy) return;
    rec.log.push({ id, t: Math.round((Date.now() - rec.start) / 1000), title: chapterTitle(slides[cur]) });
    try { sessionStorage.setItem(chapterKey, JSON.stringify(rec)); } catch (_) {}
    saveChapters();
  }
  function saveChapters() {
    if (!rec) return;
    const list = chapters();
    try {
      localStorage.setItem(savedChaptersKey, JSON.stringify({
        text: list.map(c => `${clock(c.t)} ${c.title}`).join('\n'), count: list.length,
        recorded: rec.start, saved: Date.now(), deck: document.title }));
    } catch (_) {}
    return list;
  }
  function loadChapters() {
    try {
      const r = JSON.parse(sessionStorage.getItem(chapterKey));
      if (r && r.start && Array.isArray(r.log) && r.log.every(c => c.id)) rec = r;
    } catch (_) {}
    showTimer();
  }
  function showTimer(msg) {
    bandBottom.classList.toggle('recording', !!rec);
    clearInterval(timerTick);
    clearTimeout(msgTimer);
    let n = 0;
    const tick = () => {
      timerEl.textContent = msg || (rec ? '● ' + clock((Date.now() - rec.start) / 1000) : '');
      if (rec && ++n % 10 === 0) saveChapters();     // keep the saved end time current
    };
    tick();
    if (msg) msgTimer = setTimeout(() => showTimer(), 2500);
    else if (rec) timerTick = setInterval(tick, 1000);
  }
  function clock(sec) {
    sec = Math.floor(sec);
    const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(sec % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  }

  // YouTube rules: first chapter at 0:00, at least 3 chapters, each at least 10 s long.
  function chapters() {
    const end = Math.round((Date.now() - rec.start) / 1000);
    const list = rec.log.slice().sort((a, b) => a.t - b.t).map(c => ({ t: c.t, title: c.title }));
    if (list.length) list[0].t = 0;
    for (let i = 0; i < list.length;) {
      const dur = (i + 1 < list.length ? list[i + 1].t : end) - list[i].t;
      if (dur >= 10 || list.length === 1) { i++; continue; }
      if (i === 0) { list[1].t = 0; list.shift(); }     // too-short opening: the next chapter starts at 0:00
      else list.splice(i, 1);                           // too short: merge into the previous chapter
      i = Math.max(0, i - 1);
    }
    return list;
  }
  function chapterTitle(s) { return (s.dataset.chapter || slideLabel(s)).replace(/\s+/g, ' '); }

  async function copyChapters() {
    if (!rec) return showTimer('Tap Start first');
    const list = saveChapters();
    const text = list.map(c => `${clock(c.t)} ${c.title}`).join('\n');
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      const ta = el('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }
    if (!ok) return showTimer('Copy failed');
    showTimer(list.length < 3 ? `Copied ${list.length}: YouTube needs 3+` : `Copied ${list.length} chapters`);
  }
  Object.assign(window.Deck, { chapters: () => rec ? chapters() : [] });

  /* ---------- Updates: notice a newly published version and offer a reload ---------- */
  function watchForUpdates() {
    if (!/^https?:$/.test(location.protocol)) return;
    const urls = [location.pathname, ENGINE + 'deck.js', ENGINE + 'deck.css', ENGINE + 'intro.js'];
    const stamp = u => fetch(u, { method: 'HEAD', cache: 'no-store' })
      .then(r => r.ok ? (r.headers.get('etag') || r.headers.get('last-modified') || '') : '').catch(() => '');
    let base = null;
    const check = async () => {
      const s = await Promise.all(urls.map(stamp));
      if (!base) { base = s; return; }
      if (s.some((v, i) => v && base[i] && v !== base[i])) bottom.update.hidden = false;
      navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {});
    };
    window.Deck.checkForUpdate = check;
    check();
    setInterval(check, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  }
  async function forceRefresh() {
    await saveNow();
    try {
      for (const r of await navigator.serviceWorker?.getRegistrations() || []) await r.unregister();
      for (const k of await caches.keys()) await caches.delete(k);
    } catch (_) {}
    location.reload();
  }

  /* ---------- Library: one button refreshes every lesson for offline use ----------
     Fetches the latest copy of the app files and of every lesson linked from the library (its page, YouTube page,
     youtube.md, thumbnail and every same-origin file the lesson loads); the service worker stores each one.
     Ink lives in IndexedDB and is never touched. */
  function setupLibraryUpdate() {
    if (!/^https?:$/.test(location.protocol)) return;
    const head = document.querySelector('.library header');
    if (!head) return;
    const box = el('div', 'lib-update');
    const btn = el('button', 'lib-update-btn', '↻ Update all lessons');
    btn.type = 'button';
    const note = el('div', 'lib-update-note');
    box.append(btn, note);
    head.append(box);
    const last = localStorage.getItem('nammaLibraryUpdated');
    note.textContent = last ? 'Last updated ' + new Date(+last).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Downloads the latest version of every lesson';
    let busy = false;
    const run = async () => {
      if (busy) return; busy = true;
      btn.disabled = true; btn.classList.remove('done', 'fail');
      const base = new URL('./', location.href);
      const core = ['', 'index.html', 'manifest.webmanifest', 'sw.js', 'engine/deck.css', 'engine/deck.js', 'engine/perfect-freehand.js', 'engine/youtube.js',
        'engine/terrain3d.js', 'engine/intro.js', 'engine/intro.css', 'engine/cta.js', 'engine/cta.css', 'assets/brand/logo.png', 'assets/brand/yunus.png', 'assets/brand/book-cover.jpg', 'assets/brand/kas-2026-prelims.png', 'engine/icons/mark.png', 'engine/icons/icon-180.png', 'engine/icons/icon-512.png',
        'assets/maps/karnataka.svg', 'assets/maps/india.svg', 'assets/maps/karnataka-features.js', 'assets/maps/karnataka-relief.bin', 'assets/maps/karnataka-districts.js'];
      const queue = new Set(core.map(u => new URL(u, base).href));
      const lessons = new Set();
      document.querySelectorAll('.lesson-actions a[href]').forEach(a => {
        const u = new URL(a.getAttribute('href'), location.href);
        const folder = new URL('./', u).href;
        lessons.add(folder);
        for (const f of ['', 'index.html', 'youtube.html', 'youtube.md', 'thumbnail.png']) queue.add(new URL(f, folder).href);
      });
      const done = new Set();
      let ok = 0, failed = 0;
      const show = () => { btn.textContent = `Updating… ${done.size} / ${queue.size}`; };
      try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch (_) {}
      const grab = async url => {
        done.add(url);
        try {
          const res = await fetch(url, { cache: 'reload' });
          if (!res.ok) { if (!/thumbnail\.png$|youtube\.(md|html)$/.test(url)) failed++; return; }
          ok++;
          // follow what a lesson page loads (scripts, styles, maps), so new assets are stored too
          const isPage = lessons.has(url) || [...lessons].some(f => url === f + 'index.html');
          if (isPage) {
            const html = await res.text();
            for (const m of html.matchAll(/(?:src|href|data-svg)="([^"#?]+)"/g)) {
              const u = new URL(m[1], url);
              if (u.origin === location.origin && !/\/$/.test(u.pathname)) queue.add(u.href);
            }
          }
        } catch (_) { failed++; }
        show();
      };
      show();
      while (done.size < queue.size) {
        const next = [...queue].filter(u => !done.has(u)).slice(0, 6);
        await Promise.all(next.map(grab));
      }
      busy = false; btn.disabled = false;
      if (failed && !ok) { btn.textContent = '↻ Update all lessons'; btn.classList.add('fail'); note.textContent = 'Could not reach the server. Connect to the internet and try again.'; return; }
      localStorage.setItem('nammaLibraryUpdated', String(Date.now()));
      btn.textContent = failed ? `✓ Updated (${failed} files failed)` : '✓ All lessons updated';
      btn.classList.add('done');
      note.textContent = `${lessons.size} lessons · ${ok} files · ready to use offline`;
      setTimeout(() => location.reload(), 1800);
    };
    btn.addEventListener('pointerup', e => { if (e.button > 0) return; run(); });
    btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
  }

  /* ---------- Offline ---------- */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register(new URL('sw.js', ROOT).href, { scope: ROOT.pathname }).catch(() => {});
  }
})();
