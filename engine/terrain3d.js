/* Namma Exams 3D terrain viewer (shared engine file). Works offline: WebGL, no libraries.
   Usage in a deck (after deck.js):
     <div class="terrain3d" data-scene="regions" data-orbit></div>
     <script src="../../assets/maps/karnataka-features.js"></script>
     <script src="../../engine/terrain3d.js"></script>
     <script> Terrain3D.add('regions', { cam: {...}, steps: {1: {...}}, labels: [...] }); </script>
   One WebGL canvas is shared by every scene and moves into the active slide.
   Fingers drag to orbit and pinch to zoom (a finger tap still advances the slide); on the Mac, Hand mode + mouse drag, wheel zooms.
   Relief: assets/maps/karnataka-relief.bin, USGS GMTED2010 elevations (public domain) on a 1.5 km grid; named summits at official heights. */
(() => {
  'use strict';
  const ROOT = new URL('../', document.currentScript.src);
  const F = window.KA_FEATURES || { peaks: [], hills: [], passes: [], coast: [], places: [], rivers: [], crest: [] };
  const scenes = {};
  const rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);   // smootherstep: gentle start and stop
  const fmt = n => n.toLocaleString('en-IN');

  /* ---------- Survey of India LCC (same as assets/maps/tools/build-maps.py) ---------- */
  const A = 6378137, FI = 298.257223563, E2 = 2 / FI - 1 / FI ** 2, E = Math.sqrt(E2);
  const P1 = rad(12.472944), P2 = rad(35.172806), P0 = rad(24), L0 = rad(80);
  const mm = p => Math.cos(p) / Math.sqrt(1 - E2 * Math.sin(p) ** 2);
  const tt = p => Math.tan(Math.PI / 4 - p / 2) / ((1 - E * Math.sin(p)) / (1 + E * Math.sin(p))) ** (E / 2);
  const NN = (Math.log(mm(P1)) - Math.log(mm(P2))) / (Math.log(tt(P1)) - Math.log(tt(P2)));
  const FF = mm(P1) / (NN * tt(P1) ** NN), RHO0 = A * FF * tt(P0) ** NN;
  let OX = 0, OY = 0;
  function km(lon, lat) {
    const rho = A * FF * tt(rad(lat)) ** NN, th = NN * (rad(lon) - L0);
    return [(4e6 + rho * Math.sin(th) - OX) / 1000, (OY - (4e6 + RHO0 - rho * Math.cos(th))) / 1000];
  }

  /* ---------- feature lookup: 'peak:mullayanagiri', 'hill:nandi', 'coast:karwar', 'place:agumbe', 'pass:agumbe' ---------- */
  function feature(ref) {
    if (Array.isArray(ref)) return { at: ref };
    const [kind, id] = ref.split(':');
    const list = { peak: F.peaks, hill: F.hills, coast: F.coast, place: F.places, pass: F.passes }[kind] || [];
    const f = list.find(x => x.id === id);
    if (!f) { console.warn('Terrain3D: unknown feature', ref); return { at: [76, 14] }; }
    return kind === 'pass' ? { ...f, at: f.via } : f;
  }

  /* ---------- relief grid ---------- */
  let NX, NY, CELL, HG, VB = [799, 933];
  function hAt(x, z) {        // metres, bilinear; sea < 0
    const fx = clamp(x / CELL, 0, NX - 1.001), fz = clamp(z / CELL, 0, NY - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * NX + i;
    const a = Math.max(HG[k], 0), b = Math.max(HG[k + 1], 0), c = Math.max(HG[k + NX], 0), d = Math.max(HG[k + NX + 1], 0);
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }

  /* ---------- small matrix helpers ---------- */
  function persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), r = 1 / (n - f);
    return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (n + f) * r, -1, 0, 0, 2 * n * f * r, 0];
  }
  function lookAt(e, c, u) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
  }
  function mul(a, b) {
    const o = new Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s;
    }
    return o;
  }

  /* ---------- styles for overlays ---------- */
  const css = document.createElement('style');
  css.textContent = `
  :where(.terrain3d) { position: relative; }
  .terrain3d { overflow: hidden; background: linear-gradient(#9CC8EE, #D9ECF8 60%, #EEF5FA); touch-action: none; }
  .terrain3d.night { background: linear-gradient(#0B1626, #1D3550 70%, #2C4A68); }
  canvas.t3-gl, canvas.t3-ov { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .t3-tags { position: absolute; inset: 0; pointer-events: none; }
  .t3-tag { position: absolute; left: 0; top: 0; transform: translate(-50%, -100%); white-space: nowrap; pointer-events: none;
    background: #fff; color: #14213D; border-radius: 9px; padding: 3px 10px 4px; font: 700 18px/1.15 var(--font); box-shadow: 0 3px 10px rgba(0,0,0,.28);
    opacity: 0; transition: opacity .45s ease; text-align: center; }
  .t3-tag.on { opacity: 1; }
  .t3-tag small { display: block; font-size: 15px; font-weight: 600; color: #46546B; }
  .t3-tag.peak { border-bottom: 4px solid #8D6E63; }
  .t3-tag.top { background: #FFD000; border-bottom: 4px solid #D32F2F; }
  .t3-tag.coast { border-bottom: 4px solid #1E88E5; }
  .t3-tag.pass { border-bottom: 4px solid #7B1FA2; }
  .t3-tag.hill { border-bottom: 4px solid #E65100; }
  .t3-tag.region { font-size: 22px; padding: 5px 14px; }
  .t3-tag.region.karavali { background: #1E88E5; color: #fff; }
  .t3-tag.region.malnad { background: #2E7D32; color: #fff; }
  .t3-tag.region.maidan { background: #C98A2E; color: #fff; }
  .t3-tag.region small { color: rgba(255,255,255,.9); }
  .t3-tag.quiz { background: #FFD000; font-size: 24px; padding: 5px 14px; }
  .t3-tag.plain { background: rgba(255,255,255,.92); }
  .t3-tag.sea { background: transparent; box-shadow: none; color: #fff; font-size: 22px; text-shadow: 0 2px 6px rgba(0,0,0,.5); }
  .t3-hint { position: absolute; left: 50%; transform: translateX(-50%); bottom: 40px; white-space: nowrap; font: 600 14px var(--font); color: rgba(20,33,61,.6); pointer-events: none; animation: t3hint 5s ease forwards; }
  @keyframes t3hint { 0%, 70% { opacity: 1; } 100% { opacity: 0; } }
  .terrain3d.night .t3-hint { color: rgba(255,255,255,.5); }`;
  document.head.append(css);

  /* ---------- GL setup (one shared canvas) ---------- */
  let gl, canvas, ov, octx, ready = false, progT, progW, progP, progL, progN, names = null, lineInner = null, lineOuter = null, meshBuf, idxBuf, idxCount, idxType, wallBuf, partBuf;
  const tex = { a: null, b: null, cache: {} };
  let svgText = null;

  const VS_T = `attribute vec2 a_xz; attribute float a_h; attribute vec2 a_g;
    uniform mat4 u_mvp; uniform float u_exag; uniform vec2 u_vb;
    varying vec2 v_uv; varying float v_h; varying vec3 v_n; varying vec3 v_p;
    void main(){ float y = max(a_h, 0.0) * u_exag; vec3 p = vec3(a_xz.x, y, a_xz.y);
      v_uv = a_xz / u_vb; v_h = a_h; v_n = vec3(-a_g.x * u_exag, 1.0, -a_g.y * u_exag); v_p = p; gl_Position = u_mvp * vec4(p, 1.0); }`;
  const FS_T = `precision highp float;
    uniform sampler2D u_ta, u_tb; uniform float u_mix, u_time, u_cut, u_fogN, u_fogF; uniform vec3 u_sun, u_eye, u_fog;
    varying vec2 v_uv; varying float v_h; varying vec3 v_n; varying vec3 v_p;
    void main(){
      if (v_p.z > u_cut) discard;
      vec3 n = normalize(v_n);
      vec3 col;
      if (v_h <= 0.0) {
        float w = sin(v_p.x * 0.31 + u_time * 1.1) * sin(v_p.z * 0.27 - u_time * 0.8) + 0.5 * sin((v_p.x + v_p.z) * 0.9 + u_time * 2.0);
        col = mix(vec3(0.09, 0.33, 0.60), vec3(0.17, 0.50, 0.78), 0.5 + 0.25 * w);
      } else {
        vec3 base = mix(texture2D(u_ta, v_uv).rgb, texture2D(u_tb, v_uv).rgb, u_mix);
        float diff = max(dot(n, u_sun), 0.0);
        float sky = 0.5 + 0.5 * n.y;
        col = base * (0.22 + 1.05 * diff + 0.14 * sky);
        float rock = smoothstep(1.62, 1.93, v_h) * 0.45 + smoothstep(0.45, 0.8, 1.0 - n.y) * 0.22;
        col = mix(col, vec3(0.50, 0.46, 0.42) * (0.4 + 0.8 * diff), clamp(rock, 0.0, 0.6));
      }
      float f = smoothstep(u_fogN, u_fogF, length(v_p - u_eye));
      gl_FragColor = vec4(mix(col, u_fog, f * 0.9), 1.0);
    }`;
  const VS_W = `attribute vec3 a_p; attribute float a_top; uniform mat4 u_mvp; uniform float u_exag;
    varying float v_d; varying float v_sea; varying vec3 v_p;
    void main(){ float top = max(a_top, 0.0) * u_exag; float y = mix(-46.0, top, a_p.y); v_d = top - y; v_sea = a_top <= 0.0 ? 1.0 : 0.0;
      vec3 p = vec3(a_p.x, y, a_p.z); v_p = p; gl_Position = u_mvp * vec4(p, 1.0); }`;
  const FS_W = `precision highp float; varying float v_d; varying float v_sea; varying vec3 v_p;
    void main(){ vec3 c;
      if (v_sea > 0.5 && v_p.y > -5.0) c = vec3(0.12, 0.42, 0.72);
      else if (v_sea < 0.5 && v_d < 0.7) c = vec3(0.42, 0.30, 0.18);
      else { float b = fract(v_p.y * 0.35 + sin(v_p.x * 0.05) * 0.4); c = b < 0.33 ? vec3(0.62, 0.55, 0.52) : b < 0.66 ? vec3(0.70, 0.62, 0.57) : vec3(0.55, 0.49, 0.47); }
      gl_FragColor = vec4(c, 1.0); }`;
  const VS_P = `attribute vec3 a_p; attribute vec2 a_k; uniform mat4 u_mvp; uniform float u_px; varying vec2 v_k;
    void main(){ gl_Position = u_mvp * vec4(a_p, 1.0); v_k = a_k; gl_PointSize = clamp((a_k.x > 0.5 ? 15000.0 : 2400.0) * u_px / gl_Position.w, 2.0, 400.0); }`;
  const FS_P = `precision mediump float; varying vec2 v_k;
    void main(){ vec2 c = gl_PointCoord - 0.5; float a;
      if (v_k.x > 0.5) { a = smoothstep(0.5, 0.1, length(c)) * 0.6 * v_k.y; gl_FragColor = vec4(vec3(0.97), a); }
      else { a = smoothstep(0.07, 0.0, abs(c.x)) * (0.5 - c.y) * 0.9 * v_k.y; gl_FragColor = vec4(0.62, 0.78, 1.0, a); } }`;

  const VS_L = `attribute vec3 a_p; attribute vec3 a_q; attribute vec2 a_se; uniform mat4 u_mvp; uniform float u_exag, u_w, u_asp;
    varying float v_z;
    void main(){ vec4 cp = u_mvp * vec4(a_p.x, a_p.y * u_exag + 0.04 * u_exag, a_p.z, 1.0);
      vec4 cq = u_mvp * vec4(a_q.x, a_q.y * u_exag + 0.04 * u_exag, a_q.z, 1.0);
      v_z = a_p.z;
      vec2 sp = cp.xy / max(cp.w, 0.001), sq = cq.xy / max(cq.w, 0.001);
      vec2 d = (sq - sp) * vec2(u_asp, 1.0); float l = length(d); d = l > 0.0 ? d / l : vec2(1.0, 0.0);
      if (a_se.y > 0.5) d = -d;
      vec2 n = vec2(-d.y, d.x); n.x /= u_asp;
      cp.xy += n * a_se.x * u_w * cp.w;
      gl_Position = cp; }`;
  const FS_L = `precision mediump float; uniform vec4 u_col; uniform float u_cut; varying float v_z;
    void main(){ if (v_z > u_cut) discard; gl_FragColor = u_col; }`;

  const VS_N = `attribute vec2 a_xz; attribute float a_h; attribute vec2 a_uv; uniform mat4 u_mvp; uniform float u_exag;
    varying vec2 v_uv; varying float v_z;
    void main(){ v_uv = a_uv; v_z = a_xz.y; gl_Position = u_mvp * vec4(a_xz.x, a_h * u_exag + 0.05 * u_exag, a_xz.y, 1.0); }`;
  const FS_N = `precision mediump float; uniform sampler2D u_tex; uniform float u_cut, u_alpha; varying vec2 v_uv; varying float v_z;
    void main(){ if (v_z > u_cut) discard; vec4 c = texture2D(u_tex, v_uv); if (c.a < 0.02) discard; gl_FragColor = vec4(c.rgb, c.a * u_alpha); }`;

  function compile(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const loc = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), m = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i).name; loc[u] = gl.getUniformLocation(p, u); }
    for (let i = 0; i < m; i++) { const a = gl.getActiveAttrib(p, i).name; loc[a] = gl.getAttribLocation(p, a); }
    return { p, loc };
  }

  let loading = null;
  function init() {
    if (loading) return loading;
    loading = (async () => {
      canvas = document.createElement('canvas'); canvas.className = 't3-gl';
      ov = document.createElement('canvas'); ov.className = 't3-ov'; octx = ov.getContext('2d');
      gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false });
      if (!gl) throw new Error('WebGL not available');
      const ext = gl.getExtension('OES_element_index_uint');
      const [bin, svg] = await Promise.all([fetch(new URL('assets/maps/karnataka-relief.bin', ROOT)).then(r => r.arrayBuffer()),
        fetch(new URL('assets/maps/karnataka.svg', ROOT)).then(r => r.text())]);
      svgText = svg;
      const vbm = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); if (vbm) VB = [+vbm[1], +vbm[2]];
      const dv = new DataView(bin);
      NX = dv.getUint16(4, true); NY = dv.getUint16(6, true); CELL = dv.getFloat32(8, true);
      OX = dv.getFloat64(12, true); OY = dv.getFloat64(20, true);
      HG = new Int16Array(bin, 28, NX * NY);
      // vertices: x, z, h(km), gx, gz
      const v = new Float32Array(NX * NY * 5);
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const k = j * NX + i, h = HG[k];
        const hl = Math.max(HG[j * NX + Math.max(i - 1, 0)], 0), hr = Math.max(HG[j * NX + Math.min(i + 1, NX - 1)], 0);
        const hu = Math.max(HG[Math.max(j - 1, 0) * NX + i], 0), hd = Math.max(HG[Math.min(j + 1, NY - 1) * NX + i], 0);
        const o = k * 5;
        v[o] = i * CELL; v[o + 1] = j * CELL; v[o + 2] = h <= 0 ? -0.05 : h / 1000;
        v[o + 3] = (hr - hl) / 1000 / (2 * CELL); v[o + 4] = (hd - hu) / 1000 / (2 * CELL);
      }
      meshBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      const big = NX * NY > 65535 && ext;
      const step = big ? 1 : 2;   // without 32-bit indices, render a half-resolution mesh
      const cols = Math.floor((NX - 1) / step), rows = Math.floor((NY - 1) / step);
      const idx = big ? new Uint32Array(cols * rows * 6) : new Uint16Array(0);
      if (!big) throw new Error('Device lacks 32-bit mesh indices');
      let q = 0;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
        idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
      }
      idxBuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      idxCount = q; idxType = gl.UNSIGNED_INT;
      wallBuf = gl.createBuffer(); partBuf = gl.createBuffer();
      progT = compile(VS_T, FS_T); progW = compile(VS_W, FS_W); progP = compile(VS_P, FS_P);
      tex.a = gl.createTexture(); tex.b = gl.createTexture();
      progL = compile(VS_L, FS_L);
      if (!window.KA_DISTRICTS) await new Promise(res => { const sc = document.createElement('script'); sc.src = new URL('assets/maps/karnataka-districts.js', ROOT); sc.onload = sc.onerror = res; document.head.append(sc); });
      buildDistrictLines();
      progN = compile(VS_N, FS_N);
      await buildDistrictNames();
      ready = true;
    })();
    return loading;
  }

  /* ---------- district boundaries: ribbons a fixed number of pixels wide, following the relief ---------- */
  function buildDistrictLines() {
    const D = window.KA_DISTRICTS; if (!D) return;
    const mk = outerOnly => {
      const v = [], idx = [];
      const sg = D.segs;
      for (let k = 0; k < sg.length; k += 6) {
        const outer = sg[k + 4] === 0 || sg[k + 5] === 0;
        if (outer !== outerOnly) continue;
        const x1 = sg[k], z1 = sg[k + 1], x2 = sg[k + 2], z2 = sg[k + 3];
        const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.2));
        for (let i = 0; i < n; i++) {
          const ax = x1 + (x2 - x1) * i / n, az = z1 + (z2 - z1) * i / n, bx = x1 + (x2 - x1) * (i + 1) / n, bz = z1 + (z2 - z1) * (i + 1) / n;
          const ah = hAt(ax, az) / 1000, bh = hAt(bx, bz) / 1000, base = v.length / 8;
          v.push(ax, ah, az, bx, bh, bz, -1, 0, ax, ah, az, bx, bh, bz, 1, 0, bx, bh, bz, ax, ah, az, -1, 1, bx, bh, bz, ax, ah, az, 1, 1);
          idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
      return { vb, ib, n: idx.length };
    };
    lineInner = mk(false); lineOuter = mk(true);
  }
  /* District names etched on the relief: one crisp texture atlas, each name a mesh lying on the terrain (north-up),
     sized to fit inside its district. They turn and zoom with the map and never move, fade or hide. */
  async function buildDistrictNames() {
    const D = window.KA_DISTRICTS; if (!D) return;
    try { await document.fonts?.load('700 80px Poppins'); } catch (_) {}
    const FONT = 80, ROW = 112, ATW = 2048, ATH = 4096;
    const cv = document.createElement('canvas'); cv.width = ATW; cv.height = ATH;
    const c = cv.getContext('2d');
    c.font = `700 ${FONT}px Poppins, "Noto Sans Kannada", sans-serif`; c.textBaseline = 'middle'; c.lineJoin = 'round';
    // segments of each district's boundary, for fitting the name inside it
    const segsOf = D.order.map(() => []);
    for (let k = 0; k < D.segs.length; k += 6) for (const id of [D.segs[k + 4], D.segs[k + 5]]) if (id) segsOf[id - 1].push(D.segs.slice(k, k + 4));
    const spans = (id, z) => {   // inside-intervals of the district along row z
      const xs = [];
      for (const [x1, z1, x2, z2] of segsOf[id]) if ((z1 <= z && z < z2) || (z2 <= z && z < z1)) xs.push(x1 + (z - z1) * (x2 - x1) / (z2 - z1));
      xs.sort((a, b) => a - b);
      const out = []; for (let k = 0; k + 1 < xs.length; k += 2) out.push([xs[k], xs[k + 1]]);
      return out;
    };
    const fits = (id, x, z, hh, asp) => {
      const ww = hh * asp;
      return [z - hh * .32, z, z + hh * .32].every(zz => spans(id, zz).some(([L, R]) => x - ww / 2 >= L + .8 && x + ww / 2 <= R - .8));
    };
    // the position and size where a name of aspect asp is largest inside its district (cartographic placement)
    const place = (id, ax, az, asp) => {
      let zs = segsOf[id].flatMap(sg => [sg[1], sg[3]]);
      const z0 = Math.min(...zs), z1 = Math.max(...zs);
      let best = { x: ax, z: az, h: 0 };
      for (let z = z0 + 2; z < z1 - 2; z += 2.5) {
        for (const [L, R] of spans(id, z)) {
          const x = (L + R) / 2;
          if (fits(id, x, z, best.h + .25, asp)) {
            let lo = best.h, hi = 14;
            if (fits(id, x, z, hi, asp)) lo = hi;
            else for (let it = 0; it < 7; it++) { const mid = (lo + hi) / 2; if (fits(id, x, z, mid, asp)) lo = mid; else hi = mid; }
            const nearer = Math.hypot(x - ax, z - az) < Math.hypot(best.x - ax, best.z - az);
            if (lo > best.h * 1.08 || (lo > best.h * .95 && nearer)) best = { x, z, h: lo };
          }
        }
      }
      if (best.h < 4) best = { x: ax, z: az, h: 4 };   // tiny district: keep the 2D anchor and a readable minimum
      return best;
    };
    const v = [], idx = [];
    D.labels.forEach(([name, ax0, az0], i) => {
      let ax = ax0, az = az0;
      const tw = c.measureText(name).width, pad = 22, wpx = tw + pad * 2;
      const row = i * ROW;
      c.lineWidth = 11; c.strokeStyle = 'rgba(255,255,255,.9)'; c.strokeText(name, pad, row + ROW / 2);
      c.fillStyle = '#20164A'; c.fillText(name, pad, row + ROW / 2);
      const asp = wpx / ROW;
      const pl = place(i, ax, az, asp);
      ax = pl.x; az = pl.z;
      const hk = pl.h, wk = hk * asp;
      const nxs = Math.max(2, Math.ceil(wk / .9) + 1), nzs = Math.max(2, Math.ceil(hk / .9) + 1);
      const base = v.length / 5;
      for (let j = 0; j < nzs; j++) for (let q = 0; q < nxs; q++) {
        const u = q / (nxs - 1), t = j / (nzs - 1);
        const x = ax - wk / 2 + u * wk, z = az - hk / 2 + t * hk;
        // follow a broadly smoothed version of the land, so the letters stay flat and clean over ridges
        const r = Math.max(4, hk * 1.2);
        let sum = 0;
        for (let sx = -2; sx <= 2; sx++) for (let sz = -2; sz <= 2; sz++) sum += hAt(x + sx * r / 2, z + sz * r / 2);
        v.push(x, z, sum / 25 / 1000, (u * wpx) / ATW, (row + t * ROW) / ATH);
      }
      for (let j = 0; j < nzs - 1; j++) for (let q = 0; q < nxs - 1; q++) {
        const a = base + j * nxs + q, b = a + 1, cc = a + nxs, d = cc + 1;
        idx.push(a, cc, b, b, cc, d);
      }
    });
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    names = { vb, ib, n: idx.length, tex: t };
  }
  function drawNames(MVP, alpha) {
    if (!names) return;
    const P = progN; gl.useProgram(P.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, names.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, names.ib);
    gl.enableVertexAttribArray(P.loc.a_xz); gl.vertexAttribPointer(P.loc.a_xz, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(P.loc.a_h); gl.vertexAttribPointer(P.loc.a_h, 1, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(P.loc.a_uv); gl.vertexAttribPointer(P.loc.a_uv, 2, gl.FLOAT, false, 20, 12);
    gl.uniformMatrix4fv(P.loc.u_mvp, false, MVP); gl.uniform1f(P.loc.u_exag, cam.exag); gl.uniform1f(P.loc.u_cut, cutZ); gl.uniform1f(P.loc.u_alpha, alpha);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, names.tex); gl.uniform1i(P.loc.u_tex, 0);
    gl.drawElements(gl.TRIANGLES, names.n, gl.UNSIGNED_INT, 0);
    gl.disableVertexAttribArray(P.loc.a_h); gl.disableVertexAttribArray(P.loc.a_uv);
  }

  function drawLines(L, MVP, w, h, px, col) {
    if (!L || !L.n) return;
    const P = progL; gl.useProgram(P.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, L.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.ib);
    gl.enableVertexAttribArray(P.loc.a_p); gl.vertexAttribPointer(P.loc.a_p, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(P.loc.a_q); gl.vertexAttribPointer(P.loc.a_q, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(P.loc.a_se); gl.vertexAttribPointer(P.loc.a_se, 2, gl.FLOAT, false, 32, 24);
    gl.uniformMatrix4fv(P.loc.u_mvp, false, MVP); gl.uniform1f(P.loc.u_exag, cam.exag);
    gl.uniform1f(P.loc.u_w, px / h); gl.uniform1f(P.loc.u_asp, w / h); gl.uniform1f(P.loc.u_cut, cutZ);
    gl.uniform4f(P.loc.u_col, ...col);
    gl.drawElements(gl.TRIANGLES, L.n, gl.UNSIGNED_INT, 0);
    gl.disableVertexAttribArray(P.loc.a_q); gl.disableVertexAttribArray(P.loc.a_se);
  }

  /* ---------- drapes: map layers painted onto the relief ----------
     spec tokens joined by '+': cover (natural colours) · grey · regions · only:<karavali|malnad|maidan|maidan-north|maidan-south>
     · soil · districts · outline · rivers · karnataka (dim the neighbours) */
  const COVER = { karavali: '#5E9E44', malnad: '#2F6B2C', 'maidan-north': '#B59A63', 'maidan-south': '#A49E5E' };
  const REGION = { karavali: '#1E88E5', malnad: '#2E9D46', 'maidan-north': '#D9A441', 'maidan-south': '#F2C46B' };
  function svgImage(keep, style) {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    doc.querySelectorAll('[data-layer]').forEach(g => { if (!keep.includes(g.getAttribute('data-layer'))) g.remove(); });
    const st = doc.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = style; doc.documentElement.prepend(st);
    doc.documentElement.setAttribute('width', 2048); doc.documentElement.setAttribute('height', Math.round(2048 * VB[1] / VB[0]));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => { URL.revokeObjectURL(url); res(im); }; im.onerror = rej; im.src = url; });
  }
  let noiseCanvas = null;
  function noise() {
    if (noiseCanvas) return noiseCanvas;
    noiseCanvas = document.createElement('canvas'); noiseCanvas.width = noiseCanvas.height = 256;
    const c = noiseCanvas.getContext('2d'), d = c.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 145; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    c.putImageData(d, 0, 0);
    return noiseCanvas;
  }
  async function drape(spec) {
    if (tex.cache[spec]) return tex.cache[spec];
    const tok = spec.split('+');
    const Wd = 2048, Hd = Math.round(2048 * VB[1] / VB[0]);
    const cv = document.createElement('canvas'); cv.width = Wd; cv.height = Hd;
    const c = cv.getContext('2d');
    const regs = ['karavali', 'malnad', 'maidan-north', 'maidan-south'];
    const only = (tok.find(t => t.startsWith('only:')) || '').slice(5);
    const grey = tok.includes('grey');
    // base: neighbours and Karnataka land
    const nb = tok.includes('karnataka') ? '#C9C6BC' : '#9DA889';
    c.drawImage(await svgImage(['base'], `#neighbour-states path{fill:${nb};stroke:none} #karnataka-land{fill:#A8A060}`), 0, 0, Wd, Hd);
    const sty = [];
    for (const r of regs) {
      let col = grey ? '#B9B4A6' : COVER[r];
      if (tok.includes('soil')) col = r === 'maidan-north' ? '#5E554B' : r === 'maidan-south' ? '#B4623E' : col;
      if (only) {
        const hit = r === only || (only === 'maidan' && r.startsWith('maidan'));
        col = hit ? REGION[r] : '#BDB8AA';
      } else if (tok.includes('regions')) col = REGION[r];
      sty.push(`[data-layer="region-${r}"] path{fill:${col};fill-opacity:1}`);
    }
    const regImg = await svgImage(regs.map(r => 'region-' + r), sty.join(''));
    if (tok.includes('regions') || only) c.drawImage(regImg, 0, 0, Wd, Hd);
    else {   // natural colours blend softly from one region to the next
      const sm = document.createElement('canvas'); sm.width = 160; sm.height = Math.round(160 * Hd / Wd);
      const sc = sm.getContext('2d'); sc.drawImage(regImg, 0, 0, sm.width, sm.height);
      c.save(); c.beginPath(); c.drawImage(await svgImage(['base'], '#neighbour-states{display:none} #karnataka-land{fill:#000}'), 0, 0, Wd, Hd);
      c.restore();
      const soft = document.createElement('canvas'); soft.width = Wd; soft.height = Hd;
      const so = soft.getContext('2d'); so.imageSmoothingQuality = 'high'; so.drawImage(sm, 0, 0, Wd, Hd);
      so.globalCompositeOperation = 'destination-in'; so.drawImage(await svgImage(['base'], '#neighbour-states{display:none} #karnataka-land{fill:#000}'), 0, 0, Wd, Hd);
      c.drawImage(await svgImage(['base'], `#neighbour-states path{fill:${nb};stroke:none} #karnataka-land{fill:#A8A060}`), 0, 0, Wd, Hd);
      c.drawImage(soft, 0, 0);
    }
    // texture
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = .35;
    c.fillStyle = c.createPattern(noise(), 'repeat'); c.fillRect(0, 0, Wd, Hd);
    c.globalAlpha = .22; c.save(); c.scale(7, 7); c.fillStyle = c.createPattern(noise(), 'repeat'); c.fillRect(0, 0, Wd / 7, Hd / 7); c.restore();
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (tok.includes('rivers')) {
      const s = Wd / VB[0];
      c.lineCap = c.lineJoin = 'round';
      for (const rv of F.rivers) {
        c.strokeStyle = '#1E6FD0'; c.lineWidth = (rv.size === 3 ? 3.2 : rv.size === 2 ? 2.6 : 2) * s;
        c.beginPath(); rv.path.forEach((p, i) => { const [x, z] = km(...p); i ? c.lineTo(x * s, z * s) : c.moveTo(x * s, z * s); }); c.stroke();
      }
    }
    const lines = [];
    if (tok.includes('outline')) lines.push('outline');
    if (lines.length) c.drawImage(await svgImage(lines, `[data-layer="districts"]{stroke:#FFFFFF;stroke-width:1.1;stroke-opacity:.85;opacity:1} [data-layer="outline"]{stroke:#14213D;stroke-width:2.4}`), 0, 0, Wd, Hd);
    tex.cache[spec] = cv;
    return cv;
  }
  function upload(t, cv) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* ---------- scene state ---------- */
  let host = null, scene = null, step = 0, raf = 0, last = 0, time = 0;
  const cam = { x: 400, z: 470, d: 900, yaw: 0, pitch: 45, exag: 8 };
  let namesA = 1;
  let tween = null, mix = 1, curSpec = null, pendingSpec = null, idle = 0, cutZ = 1e9, cutGoal = 1e9;
  let tags = [], rain = null, userMoved = false;

  function camGoal(c) {
    const f = c.at ? feature(c.at) : null;
    const [x, z] = f ? km(...f.at) : [cam.x, cam.z];
    return { x, z, d: c.dist ?? cam.d, yaw: c.yaw ?? cam.yaw, pitch: c.pitch ?? cam.pitch, exag: c.exag ?? cam.exag };
  }
  function stateAt(n) {   // cumulative settings up to step n
    const s = { cam: { ...scene.cam }, drape: scene.drape || 'cover+outline', districts: scene.districts, rain: !!scene.rain, cut: scene.cut ?? null, spin: scene.spin ?? 0, flows: scene.flows || [], roads: [] };
    for (let i = 1; i <= n; i++) {
      const st = scene.steps?.[i]; if (!st) continue;
      if (st.cam) s.cam = { ...s.cam, ...st.cam };
      for (const k of ['drape', 'rain', 'cut', 'spin', 'flows', 'districts', 'districtNames']) if (st[k] !== undefined) s[k] = st[k];
    }
    s.roads = (scene.roads || []).filter(r => (r.step ?? 0) <= n);
    return s;
  }
  function apply(n, instant) {
    step = n;
    const s = stateAt(n);
    const g = camGoal(s.cam);
    if (instant) { Object.assign(cam, g); tween = null; }
    else {
      // a flight: duration grows with the distance travelled and the zoom change; long hops rise in an arc
      const travel = Math.hypot(g.x - cam.x, g.z - cam.z), zoom = Math.abs(Math.log(g.d / cam.d));
      const turn = Math.abs(((g.yaw - cam.yaw + 540) % 360) - 180) / 90;
      const dur = s.cam.dur ?? clamp(1.5 + .55 * Math.log2(1 + travel / 40) + .45 * zoom + .3 * turn, 1.7, 4.2);
      const arc = clamp(travel / (cam.d + g.d) * 1.1, 0, .7);
      tween = { from: { ...cam }, to: g, t: 0, dur, arc };
    }
    userMoved = false; idle = 0; vel.yaw = vel.pitch = 0; zoomGoal = 0;
    setDrape(s.drape, instant);
    cutGoal = s.cut == null ? 1e9 : km(76, s.cut)[1];
    if (instant || s.cut == null) cutZ = cutGoal;
    else if (cutZ > 5e8) cutZ = 0;   // the cut sweeps in from the north
    rain = s.rain ? (rain || makeRain()) : null;
    scene._s = s;
    tags.forEach(t => {
      const on = (t.def.step ?? 0) <= n && (t.def.until == null || n < t.def.until);
      t.el.classList.toggle('on', on); t.on = on;
    });
  }
  let drapeDone = Promise.resolve();
  async function setDrape(spec, instant) {
    pendingSpec = spec;
    let fin; drapeDone = new Promise(r => { fin = r; });
    try { await setDrape2(spec, instant); } finally { fin(); }
  }
  async function setDrape2(spec, instant) {
    if (spec === curSpec) return;
    const cv = await drape(spec);
    if (pendingSpec !== spec) return;
    if (instant || !curSpec) { upload(tex.a, cv); upload(tex.b, cv); mix = 1; }
    else {
      // current picture to A, new to B, fade
      const prev = tex.cache[curSpec]; upload(tex.a, prev); upload(tex.b, cv); mix = 0;
    }
    curSpec = spec;
  }

  /* ---------- rain and clouds (windward side of the crest) ---------- */
  function makeRain() {
    const crest = F.crest.filter(p => p[1] > 11.9 && p[1] < 15.9).map(p => km(p[0], p[1]));
    const N = 1600, C = 40;
    const drops = [];
    const at = () => { const k = Math.random() * (crest.length - 1), i = Math.floor(k), u = k - i;
      return [crest[i][0] + (crest[i + 1][0] - crest[i][0]) * u, crest[i][1] + (crest[i + 1][1] - crest[i][1]) * u]; };
    for (let i = 0; i < N; i++) { const [cx, cz] = at(); drops.push({ x: cx - Math.random() * 38 - 2, z: cz + (Math.random() - .5) * 10, y: Math.random(), v: .6 + Math.random() * .6 }); }
    const clouds = [];
    for (let i = 0; i < C; i++) { const [cx, cz] = at(); clouds.push({ x0: cx, z: cz + (Math.random() - .5) * 16, off: -160 + Math.random() * 170, sp: 9 + Math.random() * 7, a: .5 + Math.random() * .5 }); }
    return { drops, clouds, buf: new Float32Array((N + C) * 5) };
  }

  /* ---------- labels ---------- */
  function buildTags() {
    host.querySelector('.t3-tags')?.remove();
    const box = document.createElement('div'); box.className = 't3-tags'; host.append(box);
    tags = (scene.labels || []).map(def => {
      const f = def.ref ? feature(def.ref) : { at: def.at };
      const el = document.createElement('div');
      el.className = 't3-tag ' + (def.kind || (def.ref?.startsWith('peak') ? 'peak' : def.ref?.startsWith('hill') ? 'hill' : def.ref?.startsWith('coast') ? 'coast' : def.ref?.startsWith('pass') ? 'pass' : 'plain'));
      const text = def.text ?? f.name ?? '';
      const sub = def.sub !== undefined ? def.sub : (f.h && !f.noHeight && (def.ref || '').match(/^(peak|hill)/) ? fmt(f.h) + ' m' : '');
      el.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
      box.append(el);
      const [x, z] = km(...f.at);
      return { def, el, x, z, h: def.h ?? null, on: false, stem: def.stem ?? (def.kind === 'sea' || def.kind === 'region' ? 0 : 44) };
    });
  }

  /* ---------- frame ---------- */
  function resize() {
    const r = host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; ov.width = w; ov.height = h; }
    return { w, h, css: host.offsetWidth / r.width, dpr };
  }
  function frame(t) {
    raf = 0;
    if (!host || !ready) return;
    const fs0 = performance.now();
    const dt = Math.min(.25, (t - (last || t)) / 1000); last = t; time += dt;
    const s = scene._s;
    if (tween) {
      tween.t += dt / tween.dur; const u = Math.min(1, tween.t), e = ease(u);
      for (const k of ['x', 'z', 'pitch', 'exag']) cam[k] = tween.from[k] + (tween.to[k] - tween.from[k]) * e;
      // zoom changes at an even pace (log scale), lifting a little in the middle of long hops
      cam.d = Math.exp(Math.log(tween.from.d) + (Math.log(tween.to.d) - Math.log(tween.from.d)) * e) * (1 + (tween.arc || 0) * Math.sin(Math.PI * e));
      let dy = ((tween.to.yaw - tween.from.yaw + 540) % 360) - 180; cam.yaw = tween.from.yaw + dy * e;
      if (tween.t >= 1) tween = null;
    } else if (s.spin && !userMoved) { spinV += (s.spin - spinV) * Math.min(1, dt * 1.2); cam.yaw += spinV * dt; }
    if (!ptrs.size && (Math.abs(vel.yaw) > .01 || Math.abs(vel.pitch) > .01)) {   // glide after a finger drag
      cam.yaw += vel.yaw * dt; cam.pitch = clamp(cam.pitch + vel.pitch * dt, 6, 88);
      const k = Math.exp(-dt * 4); vel.yaw *= k; vel.pitch *= k;
    }
    if (zoomGoal) { cam.d += (zoomGoal - cam.d) * Math.min(1, dt * 8); if (Math.abs(zoomGoal - cam.d) < .5) zoomGoal = 0; }
    if (mix < 1) mix = Math.min(1, mix + dt / .9);
    if (cutZ !== cutGoal) cutZ += (cutGoal - cutZ) * Math.min(1, dt * 1.6);

    const { w, h, css, dpr } = resize();
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const ty = hAt(cam.x, cam.z) / 1000 * cam.exag;
    const cp = rad(cam.pitch), cy = rad(cam.yaw);
    const eye = [cam.x + cam.d * Math.sin(cy) * Math.cos(cp), ty + cam.d * Math.sin(cp), cam.z + cam.d * Math.cos(cy) * Math.cos(cp)];
    const P = persp(rad(34), w / h, Math.max(1, cam.d / 60), cam.d * 6 + 2000);
    const V = lookAt(eye, [cam.x, ty, cam.z], [0, 1, 0]);
    const MVP = mul(P, V);
    const night = host.classList.contains('night');
    const fog = night ? [0.17, 0.29, 0.41] : [0.86, 0.92, 0.97];

    // terrain
    const T = progT; gl.useProgram(T.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.enableVertexAttribArray(T.loc.a_xz); gl.vertexAttribPointer(T.loc.a_xz, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(T.loc.a_h); gl.vertexAttribPointer(T.loc.a_h, 1, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(T.loc.a_g); gl.vertexAttribPointer(T.loc.a_g, 2, gl.FLOAT, false, 20, 12);
    gl.uniformMatrix4fv(T.loc.u_mvp, false, MVP);
    gl.uniform1f(T.loc.u_exag, cam.exag); gl.uniform2f(T.loc.u_vb, VB[0], VB[1]);
    gl.uniform1f(T.loc.u_mix, mix); gl.uniform1f(T.loc.u_time, time); gl.uniform1f(T.loc.u_cut, cutZ);
    const sl = Math.hypot(-0.82, 0.48, -0.18); gl.uniform3f(T.loc.u_sun, -0.82 / sl, 0.48 / sl, -0.18 / sl);
    gl.uniform3f(T.loc.u_eye, ...eye); gl.uniform3f(T.loc.u_fog, ...fog);
    gl.uniform1f(T.loc.u_fogN, cam.d * 0.8); gl.uniform1f(T.loc.u_fogF, cam.d * 2.4 + 200);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.a); gl.uniform1i(T.loc.u_ta, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.b); gl.uniform1i(T.loc.u_tb, 1);
    gl.drawElements(gl.TRIANGLES, idxCount, idxType, 0);
    gl.disableVertexAttribArray(T.loc.a_h); gl.disableVertexAttribArray(T.loc.a_g);

    // district boundaries (on by default; scene option districts: false hides them)
    if (scene.districts !== false && s.districts !== false) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -8); gl.depthMask(false);
      drawLines(lineInner, MVP, w, h, 3.6 * dpr, [0.08, 0.13, 0.24, 0.45]);
      drawLines(lineInner, MVP, w, h, 1.7 * dpr, [1, 1, 1, 0.95]);
      drawLines(lineOuter, MVP, w, h, 4.2 * dpr, [1, 1, 1, 0.7]);
      drawLines(lineOuter, MVP, w, h, 2.6 * dpr, [0.08, 0.13, 0.24, 1]);
      namesA += ((scene.districtNames !== false && s.districtNames !== false ? 1 : 0) - namesA) * Math.min(1, dt * 4);
      if (namesA > .01) { gl.disable(gl.DEPTH_TEST); drawNames(MVP, namesA * .88); gl.enable(gl.DEPTH_TEST); }   // names always stay visible
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    }

    // cut face
    if (cutZ < 5e8) {
      const n = NX, d = new Float32Array(n * 2 * 4);
      for (let i = 0; i < n; i++) {
        const x = i * CELL, hh = HG[Math.min(NY - 1, Math.floor(cutZ / CELL)) * NX + i];
        const top = hh <= 0 ? -0.05 : hAt(x, cutZ) / 1000;
        d.set([x, 0, cutZ, top, x, 1, cutZ, top], i * 8);
      }
      const W_ = progW; gl.useProgram(W_.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, wallBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(W_.loc.a_p); gl.vertexAttribPointer(W_.loc.a_p, 3, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(W_.loc.a_top); gl.vertexAttribPointer(W_.loc.a_top, 1, gl.FLOAT, false, 16, 12);
      gl.uniformMatrix4fv(W_.loc.u_mvp, false, MVP); gl.uniform1f(W_.loc.u_exag, cam.exag);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
      gl.disableVertexAttribArray(W_.loc.a_top);
    }

    // rain and clouds
    if (rain) {
      const b = rain.buf; let q = 0;
      const cloudY = 2.4 * cam.exag;
      for (const p of rain.drops) {
        p.y -= p.v * dt * 1.4; if (p.y < 0) p.y += 1;
        const g = hAt(p.x, p.z) / 1000 * cam.exag;
        b.set([p.x, g + (cloudY - g) * p.y, p.z, 0, Math.min(1, p.y * 4)], q); q += 5;
      }
      for (const c of rain.clouds) {
        c.off += c.sp * dt; if (c.off > 25) c.off = -170;
        const fade = c.off > 0 ? Math.max(0, 1 - c.off / 25) : Math.min(1, (c.off + 170) / 30);
        b.set([c.x0 + c.off, cloudY + 1.5, c.z, 1, c.a * fade], q); q += 5;
      }
      const Pp = progP; gl.useProgram(Pp.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, partBuf); gl.bufferData(gl.ARRAY_BUFFER, b, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(Pp.loc.a_p); gl.vertexAttribPointer(Pp.loc.a_p, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(Pp.loc.a_k); gl.vertexAttribPointer(Pp.loc.a_k, 2, gl.FLOAT, false, 20, 12);
      gl.uniformMatrix4fv(Pp.loc.u_mvp, false, MVP); gl.uniform1f(Pp.loc.u_px, h / 900);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, q / 5);
      gl.depthMask(true); gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(Pp.loc.a_k);
    }

    // overlay: projected roads, river flows, label stems
    const proj = (x, y, z) => {
      const v = [x, y, z, 1], o = [0, 0, 0, 0];
      for (let r = 0; r < 4; r++) o[r] = MVP[r] * v[0] + MVP[4 + r] * v[1] + MVP[8 + r] * v[2] + MVP[12 + r];
      if (o[3] <= 0) return null;
      return [(o[0] / o[3] * .5 + .5) * w, (1 - (o[1] / o[3] * .5 + .5)) * h, o[3]];
    };
    octx.clearRect(0, 0, w, h);
    octx.lineCap = octx.lineJoin = 'round';
    const path3 = (pts, lift) => {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = km(...pts[i]), [bx, bz] = km(...pts[i + 1]);
        const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5));
        for (let k = 0; k < n; k++) { const u = k / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u; if (z > cutZ) continue; out.push(proj(x, hAt(x, z) / 1000 * cam.exag + lift, z)); }
      }
      return out.filter(Boolean);
    };
    for (const id of s.flows || []) {
      const rv = F.rivers.find(r => r.id === id); if (!rv) continue;
      const pts = path3(rv.path, .25);
      octx.beginPath(); pts.forEach((p, i) => i ? octx.lineTo(p[0], p[1]) : octx.moveTo(p[0], p[1]));
      octx.strokeStyle = 'rgba(255,255,255,.95)'; octx.lineWidth = 9 * dpr; octx.setLineDash([]); octx.stroke();
      octx.strokeStyle = '#1E88E5'; octx.lineWidth = 5 * dpr; octx.stroke();
      octx.strokeStyle = '#BFE3FF'; octx.lineWidth = 2.5 * dpr; octx.setLineDash([14 * dpr, 18 * dpr]); octx.lineDashOffset = -time * 40 * dpr; octx.stroke();
      octx.setLineDash([]);
    }
    for (const r of s.roads) {
      const p = F.passes.find(x => x.id === r.id); if (!p) continue;
      const pts = path3([p.from, p.via, p.to], .2);
      if (pts.length < 2) continue;
      const age = Math.min(1, ((r._t = (r._t ?? 0) + dt)) / 1.6);
      const nShow = Math.max(2, Math.floor(pts.length * age));
      octx.beginPath(); for (let i = 0; i < nShow; i++) i ? octx.lineTo(pts[i][0], pts[i][1]) : octx.moveTo(pts[i][0], pts[i][1]);
      octx.strokeStyle = '#fff'; octx.lineWidth = 8 * dpr; octx.stroke();
      octx.strokeStyle = '#7B1FA2'; octx.lineWidth = 4.5 * dpr; octx.stroke();
      if (age >= 1) {   // a vehicle climbing the ghat road
        const k = ((time * .18 + (r.phase || 0)) % 1) * (pts.length - 1), i = Math.floor(k);
        const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)], u = k - i;
        octx.beginPath(); octx.arc(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 6 * dpr, 0, 7);
        octx.fillStyle = '#FFD000'; octx.fill(); octx.lineWidth = 2 * dpr; octx.strokeStyle = '#14213D'; octx.stroke();
      }
    }
    // tags: project, avoid overlaps, draw stems
    const vis = [];
    for (const tg of tags) {
      if (!tg.on) { tg.el.style.visibility = 'hidden'; continue; }
      if (tg.z > cutZ + 3) { tg.el.style.visibility = 'hidden'; continue; }
      const gy = (tg.h != null ? tg.h : hAt(tg.x, tg.z)) / 1000 * cam.exag;
      const p = proj(tg.x, gy, tg.z);
      if (!p || p[0] < -50 || p[0] > w + 50 || p[1] < -50 || p[1] > h + 50) { tg.el.style.visibility = 'hidden'; continue; }
      vis.push({ tg, x: p[0], y: p[1], ty: p[1] - tg.stem * dpr, wpx: tg.el.offsetWidth / css * dpr, hpx: tg.el.offsetHeight / css * dpr });
    }
    vis.sort((a, b) => b.y - a.y);
    // keep-out boxes: caption cards that sit over the scene (in canvas pixels)
    const hr = host.getBoundingClientRect(), k2 = w / hr.width;
    const slideEl = host.closest('.slide') || host.parentElement;
    const keep = [...slideEl.querySelectorAll('.hud, .side, .title-card')].filter(e => getComputedStyle(e).opacity > .05)
      .map(e => { const r = e.getBoundingClientRect(); return { l: (r.left - hr.left) * k2 - 8 * dpr, r: (r.right - hr.left) * k2 + 8 * dpr, t: (r.top - hr.top) * k2 - 8 * dpr, b: (r.bottom - hr.top) * k2 + 8 * dpr }; });
    const placed = [];
    for (const v of vis) {
      let guard = 0;
      while (guard++ < 30) {
        const hit = placed.find(o => Math.abs(o.x - v.x) < (o.wpx + v.wpx) / 2 + 6 * dpr && Math.abs(o.ty - v.ty) < (o.hpx + v.hpx) / 2 + 4 * dpr && true);
        if (!hit) break;
        v.ty = hit.ty - (hit.hpx + v.hpx) / 2 - 6 * dpr;
      }
      v.ty = Math.max(v.hpx + 4 * dpr, v.ty);
      // the tag box (centred on x, bottom at ty) stays inside the frame and clear of caption cards
      const m = 10 * dpr;
      v.tx = clamp(v.x, v.wpx / 2 + m, w - v.wpx / 2 - m);
      for (const o of keep) {
        const L = v.tx - v.wpx / 2, R = v.tx + v.wpx / 2, Tt = v.ty - v.hpx, B = v.ty;
        if (R > o.l && L < o.r && B > o.t && Tt < o.b) {
          const left = o.l - v.wpx / 2, right = o.r + v.wpx / 2;
          v.tx = (Math.abs(left - v.x) < Math.abs(right - v.x) && left > v.wpx / 2 + m) || right > w - v.wpx / 2 - m ? left : right;
        }
      }
      placed.push(v);
    }
    for (const v of placed) {
      const top = v.ty;   // bottom edge of the tag
      if (v.tg.stem) {
        octx.beginPath(); octx.moveTo(v.x, v.y); octx.lineTo(v.tx, top);
        octx.strokeStyle = 'rgba(20,33,61,.85)'; octx.lineWidth = 2 * dpr; octx.stroke();
        octx.beginPath(); octx.arc(v.x, v.y, 4.5 * dpr, 0, 7); octx.fillStyle = '#fff'; octx.fill(); octx.lineWidth = 2 * dpr; octx.stroke();
      }
      v.tg.el.style.visibility = 'visible';
      v.tg.el.style.left = (v.tx / dpr * css) + 'px';
      v.tg.el.style.top = (top / dpr * css + (v.tg.stem ? 0 : v.hpx / 2 / dpr * css)) + 'px';
    }
    stats.ms = performance.now() - fs0;
    raf = requestAnimationFrame(frame);
  }
  const stats = { ms: 0 };

  /* ---------- interaction ---------- */
  const ptrs = new Map();
  let spinV = 0, zoomGoal = 0; const vel = { yaw: 0, pitch: 0, t: 0 };
  function handMode() { return !!document.querySelector('.band-top.hand-mode'); }
  function onDown(e) {
    if (!host || e.currentTarget !== host) return;
    if (e.pointerType !== 'touch' && !handMode()) return;
    vel.yaw = vel.pitch = 0; vel.t = performance.now();
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function onMove(e) {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const r = host.getBoundingClientRect();
    if (ptrs.size === 1) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(dx, dy) < 2) return;
      if (e.shiftKey || e.buttons === 4) { pan(dx, dy, r); p.x = e.clientX; p.y = e.clientY; return; }   // Mac: shift-drag (or middle button) moves the scene
      const dyaw = -dx / r.width * 220, dpitch = dy / r.height * 90, now = performance.now(), dts = Math.max(.008, (now - (vel.t || now - 16)) / 1000);
      cam.yaw += dyaw; cam.pitch = clamp(cam.pitch + dpitch, 6, 88);
      vel.yaw = vel.yaw * .6 + (dyaw / dts) * .4; vel.pitch = vel.pitch * .6 + (dpitch / dts) * .4; vel.t = now;
      tween = null; userMoved = true; zoomGoal = 0; spinV = 0;
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d0 = Math.hypot(a.x - b.x, a.y - b.y), m0 = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      p.x = e.clientX; p.y = e.clientY;
      const [a2, b2] = [...ptrs.values()];
      const d1 = Math.hypot(a2.x - b2.x, a2.y - b2.y), m1 = [(a2.x + b2.x) / 2, (a2.y + b2.y) / 2];
      if (d0 > 0 && d1 > 0) { cam.d = clamp(cam.d * d0 / d1, 25, 1600); zoomGoal = 0; }
      pan(m1[0] - m0[0], m1[1] - m0[1], r);      // two fingers together: move the scene sideways and up/down
      tween = null; userMoved = true;
      return;
    }
    p.x = e.clientX; p.y = e.clientY;
  }
  // Slide the camera target over the ground so the scene follows the fingers (dx, dy in screen px of host rect r).
  function pan(dx, dy, r) {
    const kpp = 2 * cam.d * Math.tan(rad(17)) / r.height;    // km per screen pixel at the target (34° vertical fov)
    const cy = rad(cam.yaw), fore = Math.max(.25, Math.sin(rad(cam.pitch)));
    const rx = Math.cos(cy), rz = -Math.sin(cy), fx = -Math.sin(cy), fz = -Math.cos(cy);   // right and forward on the ground
    cam.x -= (rx * dx - fx * dy / fore) * kpp; cam.z -= (rz * dx - fz * dy / fore) * kpp;
    cam.x = clamp(cam.x, 0, (NX - 1) * CELL); cam.z = clamp(cam.z, 0, (NY - 1) * CELL);
    tween = null; userMoved = true; spinV = 0; vel.yaw = vel.pitch = 0;
  }
  function onUp(e) { if (ptrs.has(e.pointerId) && performance.now() - vel.t > 80) { vel.yaw = vel.pitch = 0; } ptrs.delete(e.pointerId); }
  addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);

  /* ---------- deck integration ---------- */
  async function mount(el, n) {
    const sc = scenes[el.dataset.scene]; if (!sc) return;
    await init();
    if (host && host !== el) unmount();
    host = el; scene = sc;
    el.prepend(canvas); el.append(ov);
    if (!el.querySelector('.t3-hint') && el.hasAttribute('data-orbit')) { const hnt = document.createElement('div'); hnt.className = 't3-hint'; hnt.textContent = 'drag to turn · pinch to zoom · two fingers to move'; el.append(hnt); }
    if (!el._t3) { el._t3 = true; el.addEventListener('pointerdown', onDown); el.addEventListener('wheel', e => { e.preventDefault(); zoomGoal = clamp((zoomGoal || cam.d) * (1 + e.deltaY * .0015), 25, 1600); tween = null; userMoved = true; }, { passive: false }); }
    buildTags();
    (scene.roads || []).forEach(r => { r._t = 0; });
    curSpec = null; cutZ = 1e9;
    apply(n, true);
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    // prepare every drape this scene will use, so a later step never waits on one
    const specs = [...new Set([scene.drape, ...Object.values(scene.steps || {}).map(x => x.drape)].filter(Boolean))];
    (async () => { for (const sp of specs) { if (scene !== sc) return; await drape(sp); await new Promise(r => setTimeout(r, 30)); } })();
  }
  function unmount() {
    if (raf) cancelAnimationFrame(raf); raf = 0;
    host?.querySelector('.t3-tags')?.remove();
    host = null; scene = null; ptrs.clear();
  }
  document.addEventListener('deck:enter', e => {
    const el = e.target.querySelector?.('.terrain3d');
    if (el) mount(el, e.detail?.step || 0); else unmount();
  });
  document.addEventListener('deck:step', e => {
    if (!host || !e.target.contains(host)) return;
    if (e.detail.step !== step) {
      const prev = step;
      (scene.roads || []).forEach(r => { if ((r.step ?? 0) > prev && (r.step ?? 0) <= e.detail.step) r._t = 0; });
      apply(e.detail.step, false);
    }
  });
  document.addEventListener('deck:leave', e => { if (host && e.target.contains(host)) unmount(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; } else if (!document.hidden && host && !raf) raf = requestAnimationFrame(frame); });

  window.Terrain3D = {
    add(id, cfg) { scenes[id] = cfg; const act = document.querySelector('.slide.active .terrain3d[data-scene="' + id + '"]'); if (act && !host) mount(act, +(act.closest('.slide').dataset.at || 0)); },
    mount, unmount, km, hAt, feature,
    init,   // load the relief (and the projection origin km() needs) without showing a scene; resolves when ready
    show(el, n = 0) { return mount(el, n); },   // standalone pages (thumbnails, notes)
    get ready() { return ready; }, stats,
    renderNow() { if (host) frame(performance.now()); },
    /* Render a scene into still images inside el (for the notes PDF): several figures on one page, one at a time. */
    async capture(el, n = 0) {
      await mount(el, n); await drapeDone; mix = 1;
      for (let i = 0; i < 3; i++) frame(performance.now());
      const a = new Image(), b = new Image();
      a.src = canvas.toDataURL('image/png'); b.src = ov.toDataURL('image/png');
      for (const im of [a, b]) { im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; }
      const tagsEl = el.querySelector('.t3-tags'), keepTags = tagsEl && tagsEl.cloneNode(true);
      unmount(); canvas.remove(); ov.remove(); el.querySelector('.t3-hint')?.remove();
      el.prepend(a); a.after(b); if (keepTags) el.append(keepTags);
      await Promise.all([a, b].map(im => im.decode().catch(() => {})));
    },
    settle() { if (!host) return; if (tween) { Object.assign(cam, tween.to); tween = null; } mix = 1; cutZ = cutGoal; (scene.roads || []).forEach(r => { r._t = 9; }); frame(performance.now()); },
  };
})();
