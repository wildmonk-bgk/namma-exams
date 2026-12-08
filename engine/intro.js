/* Namma Exams intro: a 45-second motion-graphics opener about the teacher, played before the first slide of every
   lesson. Loaded by deck.js, which calls NammaIntro.setup(). The deck opens on a still "cold open" frame; the first
   tap on the stage (or the chapter timer's Start button) plays the intro with soft music, then the lesson's title
   slide appears. Band: "Play intro" / "Skip intro". Menu: play again, switch the intro off.
   Music: assets/brand/intro-music.mp3 if that file exists, otherwise a soft pad synthesised with Web Audio (no file,
   no licence). Audio can only start from a tap, which is why the intro waits for one. */
(() => {
  'use strict';
  const ENGINE = new URL('./', document.currentScript.src);
  const BRAND = new URL('../assets/brand/', ENGINE).href;
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: ENGINE + 'intro.css' }));

  const END = 45.6;              // seconds: when the last scene starts fading to the title slide
  let api = null, root = null, state = 'idle';    // idle | armed | playing
  let t0 = 0, raf = 0, cues = [], music = null, parts = null, playBtn = null, skipBtn = null, musicFile = null;
  const $ = (sel, from = root) => from.querySelector(sel);
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const letters = s => [...s].map((c, i) => c === ' ' ? ' ' : `<span style="--d:${(.6 + i * .05).toFixed(2)}s">${c}</span>`).join('');

  function build() {
    const r = document.createElement('div');
    r.className = 'intro';
    r.hidden = true;
    r.innerHTML = `
      <div class="ib"><i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i></div>
      <canvas class="ip" width="1280" height="720"></canvas>
      <div class="poster"><img src="${BRAND}logo.png" alt=""><b>Namma Exams</b><span>ನಮ್ಮ ಎಕ್ಸಾಮ್ಸ್</span></div>

      <section class="sc sA">
        <div class="logo-wrap"><i class="ring r1"></i><i class="ring r2"></i><img class="logo" src="${BRAND}logo.png" alt=""></div>
        <h1 class="wm">${letters('Namma Exams')}</h1>
        <div class="wmk kn in" style="--d:1.4s">ನಮ್ಮ ಎಕ್ಸಾಮ್ಸ್</div>
        <div class="tag in" style="--d:2s">Classes for KAS · KPSC · UPSC<i></i></div>
      </section>

      <section class="sc sB">
        <i class="halo"></i>
        <div class="photo"><img src="${BRAND}yunus.png" alt=""></div>
        <div class="txt">
          <div class="kick in" style="--d:.3s">Your teacher<span class="kn">ನಿಮ್ಮ ಶಿಕ್ಷಕ</span></div>
          <h1 class="name wipe" style="--d:.5s">Mohammed Yunus</h1>
          <div class="knn kn in" style="--d:1s">ಮೊಹಮ್ಮದ್ ಯೂನುಸ್</div>
          <div class="line in" style="--d:1.4s"><b class="num" data-to="6">0</b>years teaching UPSC &amp; KAS aspirants</div>
          <div class="chips">
            <span class="in pop" style="--d:2.6s">General Studies expert</span><span class="in pop" style="--d:2.9s">Economics</span><span class="in pop" style="--d:3.15s">Ecology</span><span class="in pop" style="--d:3.4s">Ethics</span><span class="in pop" style="--d:3.65s">Geography</span><span class="in pop" style="--d:3.9s">+ more</span>
          </div>
        </div>
      </section>

      <section class="sc sC">
        <div class="kick in">My own journey<span class="kn">ನನ್ನ ಪ್ರಯಾಣ</span></div>
        <svg class="path" viewBox="0 0 1280 720"><path d="M 250 296 C 400 296, 480 296, 640 296 S 880 296, 1030 296"/></svg>
        <div class="ms m1 in" style="--d:.5s"><b>UPSC Mains</b><span>attempted 3 times</span></div>
        <div class="ms m2 in" style="--d:1.2s"><b>KAS Interview</b><span>2017 · 2024</span></div>
        <div class="ms m3 in" style="--d:1.9s"><b>KAS 2026–27 Mains</b><span>writing now</span></div>
        <div class="score in" style="--d:3.6s">
          <div class="st">KAS 2026 Prelims · my marks</div>
          <img class="row" src="${BRAND}kas-2026-prelims.png" alt="">
          <div class="nums">
            <div><small>Paper I</small><b class="num" data-to="112">0</b></div>
            <div><small>Paper II</small><b class="num" data-to="120.5" data-dec="1">0</b></div>
            <div class="tot"><small>Total</small><b class="num" data-to="232.5" data-dec="1">0</b></div>
          </div>
        </div>
      </section>

      <section class="sc sD">
        <div class="kick in">My students<span class="kn">ನನ್ನ ವಿದ್ಯಾರ್ಥಿಗಳು</span></div>
        <div class="air in pop" style="--d:.3s"><small>All India Rank</small><b class="num" data-to="707">0</b><span>Swapnil Dongare · Civil Services 2022</span></div>
        <div class="tiles">
          <div class="tile in from-r" style="--d:1.5s"><b class="num" data-to="6">0</b><span>writing the KAS 2026–27 Mains</span></div>
          <div class="tile in from-r" style="--d:2.1s"><b class="num" data-to="2">0</b><span>in the UPSC Interview 2026</span></div>
          <div class="tile in from-r" style="--d:2.7s"><b class="word">Many</b><span>cleared UPSC &amp; KAS Mains, IB, CAPF</span></div>
        </div>
      </section>

      <section class="sc sE">
        <div class="txt">
          <div class="kick in" style="--d:.2s">Author<span class="kn">ಲೇಖಕ</span></div>
          <h2 class="in" style="--d:.6s">History of Modern India<span>and India since Independence · for the UPSC Mains</span></h2>
          <ul>
            <li class="in from-l" style="--d:1.5s">Question-and-answer format</li>
            <li class="in from-l" style="--d:1.9s">Critical evaluation of events</li>
            <li class="in from-l" style="--d:2.3s">Also for the History optional</li>
          </ul>
          <div class="amz in" style="--d:3.2s">On Amazon.in · link in the description</div>
        </div>
        <div class="book"><div class="bk"><img src="${BRAND}book-cover.jpg" alt=""><i class="shine"></i></div></div>
      </section>

      <section class="sc sF">
        <div class="kick in">Today's class<span class="kn">ಇಂದಿನ ಪಾಠ</span></div>
        <h1 class="lesson in" style="--d:.3s"></h1>
        <div class="go in" style="--d:.9s">Let's begin · ಪ್ರಾರಂಭಿಸೋಣ</div>
      </section>

      <div class="host"><img src="${BRAND}yunus.png" alt=""><span>Mohammed Yunus</span></div>
      <button type="button" class="skipcue">Skip intro <b>⏭</b><small>on YouTube: tap the next chapter</small></button>
      <i class="wb wb2"></i><i class="wb wb1"></i>
      <div class="imark"><img src="${ENGINE}icons/mark.png" alt="">Namma Exams <span class="kn">(ನಮ್ಮ ಎಕ್ಸಾಮ್ಸ್)</span></div>`;
    return r;
  }

  /* ---------- timeline ---------- */
  function scene(name, tIn, tOut) {
    const s = $('.' + name);
    at(tIn, () => { s.classList.remove('out'); s.classList.add('on'); chime(); });
    at(tOut, () => s.classList.add('out'));
    at(tOut + .9, () => s.classList.remove('on', 'out'));
  }
  function at(t, fn) { cues.push({ t, fn }); }
  function count(b, dur = 1.1) {
    const to = +b.dataset.to, dec = +b.dataset.dec || 0, s = performance.now();
    (function f() {
      const k = Math.min(1, (performance.now() - s) / 1000 / dur), e = 1 - Math.pow(1 - k, 3);
      b.textContent = (to * e).toFixed(dec);
      if (k < 1 && state === 'playing') requestAnimationFrame(f);
    })();
  }
  function plan() {
    cues = [];
    scene('sA', 0, 5.2);
    scene('sB', 6.1, 14.8);
    at(7.6, () => count($('.sB .num'), .9));
    at(16, () => $('.host').classList.add('on'));
    scene('sC', 15.7, 24.8);
    at(20, () => $('.sC .nums').querySelectorAll('.num').forEach(b => count(b, 1.3)));
    scene('sD', 25.7, 33.9);
    at(26.1, () => { count($('.sD .air .num'), 1.4); parts.burst(90); });
    at(27.4, () => count($('.sD .tiles .num'), .8));
    at(28, () => count($('.sD .tiles .tile:nth-child(2) .num'), .8));
    scene('sE', 34.8, 42.4);
    at(42.2, () => $('.host').classList.remove('on'));
    scene('sF', 43.3, END + 1);
    at(END, () => finish());
    cues.sort((a, b) => a.t - b.t);
  }

  /* ---------- drifting light (canvas) ---------- */
  function particles(canvas) {
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    const COLORS = ['#FFD000', '#9CE39F', '#7FD8FF', '#FFFFFF'];
    const sprites = {};
    for (const c of COLORS) {      // one soft disc per colour, drawn with drawImage (cheap on the iPad)
      const sp = document.createElement('canvas'); sp.width = sp.height = 64;
      const sc = sp.getContext('2d'), g = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
      const [r, gg, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
      g.addColorStop(0, `rgba(${r},${gg},${b},1)`); g.addColorStop(.35, `rgba(${r},${gg},${b},.45)`); g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      sc.fillStyle = g; sc.fillRect(0, 0, 64, 64);
      sprites[c] = sp;
    }
    const ps = [];
    const make = (fast) => ({ x: Math.random() * W, y: fast ? H + 20 : Math.random() * H, r: fast ? 4 + Math.random() * 8 : 8 + Math.random() * 30,
      vy: fast ? -(2.5 + Math.random() * 4) : -(.12 + Math.random() * .3), vx: (Math.random() - .5) * .25, a: fast ? .9 : .07 + Math.random() * .14,
      c: COLORS[Math.random() * COLORS.length | 0], life: fast ? 1 : Infinity, fast });
    for (let i = 0; i < 32; i++) ps.push(make(false));
    return {
      burst(n) { for (let i = 0; i < n; i++) { const p = make(true); p.y = H * .55 + Math.random() * H * .5; p.x = 60 + Math.random() * 560; ps.push(p); } },
      draw() {
        ctx.clearRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = ps.length - 1; i >= 0; i--) {
          const p = ps[i];
          p.x += p.vx; p.y += p.vy;
          if (p.fast) { p.life -= .012; p.vy *= .985; if (p.life <= 0) { ps.splice(i, 1); continue; } }
          else if (p.y < -p.r) { p.y = H + p.r; p.x = Math.random() * W; }
          ctx.globalAlpha = p.a * (p.fast ? p.life : 1);
          ctx.drawImage(sprites[p.c], p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      },
    };
  }

  /* ---------- music ----------
     A soft ambient pad in D major: slow chords, a quiet plucked arpeggio with a little echo, a gentle bass. */
  function makeMusic() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ac = new AC();
    const master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = .4; lp.connect(master);
    const delay = ac.createDelay(1); delay.delayTime.value = .375;
    const fb = ac.createGain(); fb.gain.value = .34; const wet = ac.createGain(); wet.gain.value = .4;
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const note = (midi, t, dur, { type = 'sine', gain = .08, detune = 0, attack = .01, release = .3, echo = false } = {}) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = hz(midi); o.detune.value = detune;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + attack);
      g.gain.setValueAtTime(gain, Math.max(t + attack, t + dur - release));
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(lp); if (echo) g.connect(delay);
      o.start(t); o.stop(t + dur + .05);
    };
    // D, Bm7, Gmaj7, Asus4-A, then again with a lift, ending on D
    const CH = [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 62, 64, 69], [62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 67], [57, 61, 64, 69]];
    const ARP = [0, 1, 2, 3, 2, 1, 3, 2];
    let chimeAt = null;
    return {
      start() {
        const t = ac.currentTime + .05;
        master.gain.setValueAtTime(0, t);
        master.gain.linearRampToValueAtTime(.55, t + 1.8);
        master.gain.setValueAtTime(.55, t + END - 2.6);
        master.gain.linearRampToValueAtTime(0, t + END + .4);
        [...CH, ...CH.slice(0, 4)].forEach((ch, i) => {      // 12 chords × 4 s cover the 45 s
          const c0 = t + i * 4;
          ch.forEach(m => { note(m - 12, c0, 4.6, { type: 'triangle', gain: .05, detune: -5, attack: 1.4, release: 1.6 }); note(m - 12, c0, 4.6, { type: 'triangle', gain: .05, detune: 6, attack: 1.4, release: 1.6 }); });
          note(ch[0] - 24, c0, 3.9, { type: 'sine', gain: .14, attack: .4, release: .8 });
          ARP.forEach((k, j) => note(ch[k] + 12, c0 + j * .5, 1.1, { type: 'triangle', gain: .045, attack: .006, release: .8, echo: true }));
        });
        note(74, t + END - .2, 2.6, { type: 'sine', gain: .08, attack: .02, release: 2.2, echo: true });   // closing bell
        chimeAt = () => { const c = ac.currentTime; note(86, c, 1.4, { type: 'sine', gain: .05, release: 1.2, echo: true }); note(93, c + .07, 1.2, { type: 'sine', gain: .03, release: 1 }); };
      },
      chime() { chimeAt?.(); },
      stop(fast) {
        const c = ac.currentTime;
        master.gain.cancelScheduledValues(c);
        master.gain.setValueAtTime(master.gain.value, c);
        master.gain.linearRampToValueAtTime(0, c + (fast ? .25 : .8));
        setTimeout(() => ac.close().catch(() => {}), fast ? 400 : 1000);
      },
      resume() { return ac.resume?.(); },
    };
  }
  // Optional: a music file of the teacher's own (assets/brand/intro-music.mp3) plays instead of the synth pad.
  function fileMusic(url) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const audio = new Audio(url); audio.preload = 'auto';
    let ac = null, g = null;
    return {
      start() {
        if (AC) { ac = new AC(); g = ac.createGain(); g.gain.value = 0; ac.createMediaElementSource(audio).connect(g); g.connect(ac.destination); ac.resume?.(); }
        audio.currentTime = 0;
        audio.play().catch(() => {});
        if (g) { const t = ac.currentTime; g.gain.linearRampToValueAtTime(1, t + 1.5); g.gain.setValueAtTime(1, t + END - 2.6); g.gain.linearRampToValueAtTime(0, t + END + .4); }
      },
      chime() {},
      stop(fast) { if (g) { const c = ac.currentTime; g.gain.cancelScheduledValues(c); g.gain.setValueAtTime(g.gain.value, c); g.gain.linearRampToValueAtTime(0, c + .3); } setTimeout(() => { audio.pause(); ac?.close().catch(() => {}); }, fast ? 350 : 900); },
      resume() {},
    };
  }
  function chime() { if (state === 'playing') music?.chime(); }

  /* ---------- play / stop ---------- */
  function arm() {
    if (state !== 'idle') return;
    state = 'armed';
    root.hidden = false;
    root.classList.add('armed');
    root.classList.remove('fade');
    document.body.classList.add('intro-on');
    showButtons();
    if (!parts) parts = particles($('.ip'));
    loop();
  }
  function play() {
    if (state === 'playing') return;
    if (state === 'idle') { root.hidden = false; document.body.classList.add('intro-on'); if (!parts) parts = particles($('.ip')); }
    root.classList.remove('armed', 'fade');
    root.classList.add('playing');
    root.querySelectorAll('.sc').forEach(s => s.classList.remove('on', 'out'));
    root.querySelectorAll('.num').forEach(b => { b.textContent = '0'; });
    $('.host').classList.remove('on');
    $('.sF .lesson').innerHTML = api.lessonTitle();
    state = 'playing';
    music = musicFile ? fileMusic(musicFile) : makeMusic();
    try { music?.resume?.(); music?.start(); } catch (_) { music = null; }
    plan();
    t0 = performance.now();
    showButtons();
    api.onStart?.();
    if (!raf) loop();
  }
  function finish() {
    if (state !== 'playing') return;
    end(false);
  }
  function skip() { if (state === 'playing') end(true); else if (state === 'armed') { state = 'idle'; hide(); api.onEnd?.(); } }
  function end(fast) {
    state = 'idle';
    root.classList.remove('playing');
    try { music?.stop(fast); } catch (_) {}
    music = null;
    showButtons();
    if (fast) { root.classList.add('fade'); setTimeout(hide, 450); api.onEnd?.(); return; }
    // Hand-off: a brand wipe sweeps over the last scene, the title slide is readied behind it, and the wipe leaves.
    const bars = root.querySelectorAll('.wb');
    bars.forEach(b => b.classList.add('cover'));
    setTimeout(() => { if (state !== 'idle') return; root.classList.add('cleared'); api.onEnd?.(); bars.forEach(b => b.classList.add('leave')); }, 750);
    setTimeout(hide, 1600);
  }
  function hide() {
    if (state !== 'idle') return;
    root.hidden = true;
    root.classList.remove('fade', 'armed', 'cleared', 'playing');
    root.querySelectorAll('.wb').forEach(b => b.classList.remove('cover', 'leave'));
    root.querySelectorAll('.sc').forEach(s => s.classList.remove('on', 'out'));
    document.body.classList.remove('intro-on');
    if (raf) cancelAnimationFrame(raf); raf = 0;
  }
  function loop() {
    raf = 0;
    if (state === 'idle') return;
    if (state === 'playing') {
      const t = (performance.now() - t0) / 1000;
      while (cues.length && cues[0].t <= t) cues.shift().fn();
    }
    parts.draw();
    raf = requestAnimationFrame(loop);
  }
  function showButtons() {
    if (!playBtn) return;
    playBtn.hidden = state !== 'armed';
    skipBtn.hidden = state !== 'playing';
  }

  window.NammaIntro = {
    /* api: { stage, band, button(html, label, fn, cls), lessonTitle(), auto, onStart(), onEnd() } */
    setup(a) {
      api = a;
      root = build();
      a.stage.append(root);
      // The first tap on the stage plays the intro; while it plays, taps do nothing (the band has Skip).
      root.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.button > 0) return; if (state === 'armed') { e.preventDefault(); play(); } });
      root.addEventListener('pointerup', e => { e.stopPropagation(); if (e.target.closest('.skipcue') && state === 'playing') skip(); });
      addEventListener('keydown', e => {
        if (state === 'idle' || e.metaKey || e.ctrlKey) return;
        const nav = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', ' ', 'Enter', 'PageDown', 'PageUp', 'Home', 'End', 'Backspace'];
        if (state === 'armed' && ['ArrowRight', 'ArrowDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); play(); return; }
        if (e.key === 'Escape') { e.stopImmediatePropagation(); skip(); return; }
        if (nav.includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); }
      }, true);
      const nav = a.band.querySelector('.nav');
      playBtn = a.button('▶ Play intro', 'Play the 45-second intro (or tap the stage)', play, 'intro-btn');
      skipBtn = a.button('Skip intro', 'Skip the intro (Esc)', skip, 'intro-btn skip');
      nav.append(playBtn, skipBtn);
      playBtn.hidden = skipBtn.hidden = true;
      fetch(BRAND + 'intro-music.mp3', { method: 'HEAD' }).then(r => { if (r.ok && /audio/.test(r.headers.get('content-type') || '')) musicFile = BRAND + 'intro-music.mp3'; }).catch(() => {});
      if (a.auto) arm();
    },
    play, skip, arm,
    get state() { return state; },
    get busy() { return state !== 'idle'; },
    get armed() { return state === 'armed'; },
  };
})();
