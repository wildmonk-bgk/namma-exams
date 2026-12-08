/* Namma Exams call-to-action: Like · Subscribe · Share with soft sounds (engine/cta.css).
   NammaCta.build(parent) adds the three pills; NammaCta.play(el, { sound, exit }) runs the sequence (tap sounds at
   1.0 s, 2.3 s and 3.8 s, synthesised with Web Audio: no files); NammaCta.seek(el, ms) freezes it at one moment for
   frame rendering. deck.js puts one on every end card. */
(() => {
  'use strict';
  const ENGINE = new URL('./', document.currentScript.src);
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: ENGINE + 'cta.css' }));

  const ICON = {
    like: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11v9H3.5a.5.5 0 0 1-.5-.5v-8a.5.5 0 0 1 .5-.5z"/><path d="M7 11l4.2-7.4A1.8 1.8 0 0 1 14.5 5v4.5h4.6a2 2 0 0 1 2 2.4l-1.3 6.5a2 2 0 0 1-2 1.6H7"/></svg>',
    sub: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><path d="M12 3v2"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5l6 5.5-6 5.5V13c-5 0-8.5 1.5-11 5 1-5.5 4.5-9.5 11-10z"/></svg>',
  };

  function build(parent, { labels = ['Like', 'Subscribe', 'Share'] } = {}) {
    const row = document.createElement('div');
    row.className = 'cta';
    row.innerHTML = `
      <div class="cta-pill like"><i class="ic">${ICON.like}</i><span>${labels[0]}</span><b class="plus">+1</b><i class="tap"></i></div>
      <div class="cta-pill sub"><i class="ic">${ICON.sub}</i><span>${labels[1]}</span><i class="tick">✓</i><i class="tap"></i></div>
      <div class="cta-pill share"><i class="ic">${ICON.share}</i><span>${labels[2]}</span><i class="tap"></i></div>`;
    parent?.append(row);
    return row;
  }

  /* ---------- sounds: a soft click, a small bell, a short whoosh ---------- */
  let ac = null;
  function ctx() { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; if (!ac) ac = new AC(); ac.resume?.(); return ac; }
  function click(t, vol = .5) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1600, t); o.frequency.exponentialRampToValueAtTime(500, t + .04);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .07);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .08);
  }
  function bell(t, vol = .22) {
    [[2093, 1], [2637, .6], [3136, .3]].forEach(([f, k]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(vol * k, t); g.gain.exponentialRampToValueAtTime(.001, t + .7);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .75);
    });
  }
  function whoosh(t, vol = .35) {
    const n = Math.floor(ac.sampleRate * .45), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(2600, t + .3);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .12); g.gain.linearRampToValueAtTime(0, t + .42);
    src.connect(bp); bp.connect(g); g.connect(ac.destination); src.start(t); src.stop(t + .45);
  }

  function play(row, { sound = true, exit = false } = {}) {
    row.classList.remove('play', 'exit');
    void row.offsetWidth;                       // restart the keyframes
    row.classList.add('play'); if (exit) row.classList.add('exit');
    if (sound && ctx()) { const t = ac.currentTime + .02; click(t + 1); click(t + 2.3, .4); bell(t + 2.42); click(t + 3.8, .4); whoosh(t + 3.85); }
  }
  function seek(row, ms) {
    row.classList.add('play');
    for (const a of row.getAnimations({ subtree: true })) { a.pause(); a.currentTime = ms; }
  }

  window.NammaCta = { build, play, seek };
})();
