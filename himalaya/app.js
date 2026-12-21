/* The Unfolded Himalaya — 3D explorer of the Hindu Kush Himalaya.
   Data: Copernicus DEM GLO-90 (our calculation), NASA Blue Marble, ICIMOD HKH outline,
   HydroRIVERS, Natural Earth. See data/*.json for sources. */
import * as THREE from '/sand-to-thought/vendor/three.module.min.js';

THREE.ColorManagement.enabled = false;
let dirty = true, raf = 0;
const invalidate = () => { dirty = true; if (!raf) raf = requestAnimationFrame(t => frame(t)); };
const $ = (s, r = document) => r.querySelector(s);
const fmt = n => n.toLocaleString('en-US');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px)').matches;

/* ── geography → scene (1 unit = 100 km) ─────────────────────────────── */
const LON0 = 60, LON1 = 106, LAT0 = 15, LAT1 = 40, LATC = 27.5;
const KX = Math.cos(LATC * Math.PI / 180) * 111.32, KY = 110.57, S = 0.01;
const WU = (LON1 - LON0) * KX * S, HU = (LAT1 - LAT0) * KY * S;
const toScene = (lon, lat) => [(lon - (LON0 + LON1) / 2) * KX * S, -(lat - (LAT0 + LAT1) / 2) * KY * S];
const toLonLat = (x, z) => [x / (KX * S) + (LON0 + LON1) / 2, -z / (KY * S) + (LAT0 + LAT1) / 2];

/* ── load data ───────────────────────────────────────────────────────── */
const j = p => fetch('data/' + p).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
const bitmap = (p, flip) => fetch('data/' + p).then(r => r.blob()).then(b => createImageBitmap(b, {
  imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
const pixels = bm => { const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };

const canvas = $('#gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
catch (e) { $('#loading').innerHTML = '<p>This explorer needs WebGL, which isn’t available in this browser.</p>'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

const [meta, stats, places, rivers, boundary, italy, hBm, fBmRaw, swBm, poBm, mapTex] = await Promise.all([
  j('terrain.json'), j('stats.json'), j('places.json'), j('rivers.json'), j('boundary.json'), j('italy.json'),
  bitmap('height.png', false), bitmap('fold.png', false), bitmap('swell.png', false), bitmap('pour.png', false),
  new THREE.TextureLoader().loadAsync('data/' + (small ? 'terrain-2k.jpg' : 'terrain-4k.jpg')),
]);

/* heights (km) and inside-mask from height.png: metres = R*256 + G, B = inside */
const [MW, MH] = meta.mesh;
const hp = pixels(hBm);
const H = new Float32Array(MW * MH), IN = new Uint8Array(MW * MH);
for (let i = 0; i < MW * MH; i++) { H[i] = (hp[i * 4] * 256 + hp[i * 4 + 1]) / 1000; IN[i] = hp[i * 4 + 2] > 127 ? 1 : 0; }
const fp = pixels(fBmRaw); const [FW, FH] = meta.fold.size;
const foldAt = (lon, lat) => {
  const i = Math.floor((meta.fold.lat0 - lat) / meta.fold.step), jx = Math.floor((lon - meta.fold.lon0) / meta.fold.step);
  if (i < 0 || jx < 0 || i >= FH || jx >= FW) return null;
  const k = (i * FW + jx) * 4; return fp[k + 3] > 0 ? fp[k] / 4 : null;
};
/* swell: displacement (km) on the 0.1 deg grid; x = east, y = south */
const SW = meta.swell, [SWW, SWH] = SW.size, spx = pixels(swBm);
const SX = new Float32Array(SWW * SWH), SY = new Float32Array(SWW * SWH);
for (let i = 0; i < SWW * SWH; i++) {
  SX[i] = ((spx[i * 4] * 256 + spx[i * 4 + 1]) / 65535 - 0.5) * 2 * SW.scale_km;
  SY[i] = ((spx[i * 4 + 2] * 256 + spx[i * 4 + 3]) / 65535 - 0.5) * 2 * SW.scale_km;
}
const swellAt = (lon, lat) => {      // bilinear, km [east, south]
  const fx = (lon - SW.lon0) / SW.step - 0.5, fy = (SW.lat0 - lat) / SW.step - 0.5;
  if (fx < 0 || fy < 0 || fx > SWW - 1 || fy > SWH - 1) return [0, 0];
  const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(x0 + 1, SWW - 1), y1 = Math.min(y0 + 1, SWH - 1), tx = fx - x0, ty = fy - y0;
  const bl = A => (A[y0 * SWW + x0] * (1 - tx) + A[y0 * SWW + x1] * tx) * (1 - ty) + (A[y1 * SWW + x0] * (1 - tx) + A[y1 * SWW + x1] * tx) * ty;
  return [bl(SX), bl(SY)];
};
/* pour: cumulative plains area (km²) reached when each 0.05 deg cell is covered; -1 = not plains */
const PO = meta.pour, [POW, POH] = PO.size, ppx = pixels(poBm), PC = new Float32Array(POW * POH);
for (let i = 0; i < POW * POH; i++) { const v = ppx[i * 4] * 256 + ppx[i * 4 + 1]; PC[i] = v ? (v - 1) / 65534 * PO.cum_max_km2 : -1; }
const pourTex = new THREE.DataTexture(PC, POW, POH, THREE.RedFormat, THREE.FloatType);
pourTex.flipY = false; pourTex.needsUpdate = true;   // row 0 = north; sampled with v flipped
const heightAtLL = (lon, lat) => {     // bilinear, km
  const fx = (lon - LON0) / (LON1 - LON0) * (MW - 1), fy = (LAT1 - lat) / (LAT1 - LAT0) * (MH - 1);
  if (fx < 0 || fy < 0 || fx > MW - 1 || fy > MH - 1) return 0;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(x0 + 1, MW - 1), y1 = Math.min(y0 + 1, MH - 1), tx = fx - x0, ty = fy - y0;
  const a = H[y0 * MW + x0], b = H[y0 * MW + x1], c = H[y1 * MW + x0], d = H[y1 * MW + x1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
};
const insideLL = (lon, lat) => {
  const x = Math.round((lon - LON0) / (LON1 - LON0) * (MW - 1)), y = Math.round((LAT1 - lat) / (LAT1 - LAT0) * (MH - 1));
  return x >= 0 && y >= 0 && x < MW && y < MH && IN[y * MW + x] === 1;
};

/* ── overlay canvases: rivers, boundary ──────────────────────────────── */
const OW = small ? 2300 : 3680, OH = Math.round(OW * (LAT1 - LAT0) / (LON1 - LON0));
const px = (lon, lat) => [(lon - LON0) / (LON1 - LON0) * OW, (LAT1 - lat) / (LAT1 - LAT0) * OH];
function overlay(draw) { const c = document.createElement('canvas'); c.width = OW; c.height = OH; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
const sc = OW / 3680;
const rivTex = overlay(ctx => {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const widths = [0.9, 1.4, 2.2, 3.2, 4.6], alphas = [0.55, 0.7, 0.85, 0.95, 1];
  for (let k = 0; k < 5; k++) {
    ctx.strokeStyle = `rgba(52, 116, 186, ${alphas[k]})`; ctx.lineWidth = widths[k] * sc * 1.15;
    ctx.beginPath();
    for (const l of rivers.lines) if (l.k === k) l.c.forEach(([lo, la], i) => { const [x, y] = px(lo, la); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
  }
});
const lineTex = overlay(ctx => {
  const path = () => { ctx.beginPath(); for (const r of boundary.rings) r.forEach(([lo, la], i) => { const [x, y] = px(lo, la); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); };
  path(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 4.5 * sc; ctx.stroke();
  path(); ctx.strokeStyle = 'rgba(43,76,126,.95)'; ctx.lineWidth = 1.8 * sc; ctx.stroke();
});
const foldTex = new THREE.Texture(fBmRaw);  // row 0 = north, matches fuv.y = 0 at lat0
foldTex.flipY = false; foldTex.needsUpdate = true;
mapTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

/* ── terrain mesh with shader displacement and layer mixing ──────────── */
const step = small ? 2 : 1, gw = Math.ceil(MW / step), gh = Math.ceil(MH / step);
const geo = new THREE.PlaneGeometry(WU, HU, gw - 1, gh - 1); geo.rotateX(-Math.PI / 2);
const aH = new Float32Array(gw * gh);
for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) aH[y * gw + x] = H[Math.min(y * step, MH - 1) * MW + Math.min(x * step, MW - 1)];
geo.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
const aSw = new Float32Array(gw * gh * 2);
for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
  const lon = LON0 + x / (gw - 1) * (LON1 - LON0), lat = LAT1 - y / (gh - 1) * (LAT1 - LAT0), d = swellAt(lon, lat);
  aSw[(y * gw + x) * 2] = d[0] * S; aSw[(y * gw + x) * 2 + 1] = d[1] * S;
}
geo.setAttribute('aSwell', new THREE.BufferAttribute(aSw, 2));
const U = {
  uMap: { value: mapTex }, uFold: { value: foldTex }, uRiv: { value: rivTex }, uLines: { value: lineTex },
  uScale: { value: 0.15 }, uFoldMix: { value: 0 }, uRivMix: { value: 1 },
  uSwell: { value: 0 }, uPourTex: { value: pourTex }, uPour: { value: 0 }, uHidden: { value: PO.hidden_km2 },
  uFoldBox: { value: new THREE.Vector4(meta.fold.lon0, meta.fold.lat0, meta.fold.step * FW, meta.fold.step * FH) },
};
const mat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `attribute float aH; attribute vec2 aSwell; uniform float uScale, uSwell; varying vec2 vUv;
    void main(){ vUv = uv; vec3 p = position; p.y = aH * uScale; p.xz += aSwell * uSwell;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform sampler2D uMap, uFold, uRiv, uLines, uPourTex; uniform float uFoldMix, uRivMix, uPour, uHidden; uniform vec4 uFoldBox; varying vec2 vUv;
    vec3 ramp(float e){
      vec3 c0=vec3(.93,.90,.82), c1=vec3(.89,.77,.55), c2=vec3(.77,.47,.27), c3=vec3(.47,.20,.20), c4=vec3(.17,.30,.49);
      if(e<5.) return mix(c0,c1,e/5.); if(e<15.) return mix(c1,c2,(e-5.)/10.); if(e<30.) return mix(c2,c3,(e-15.)/15.);
      return mix(c3,c4,clamp((e-30.)/15.,0.,1.)); }
    void main(){
      vec3 col = texture2D(uMap, vUv).rgb;
      float lon = ${LON0.toFixed(1)} + vUv.x * ${(LON1 - LON0).toFixed(1)}, lat = ${LAT0.toFixed(1)} + vUv.y * ${(LAT1 - LAT0).toFixed(1)};
      vec2 fuv = vec2((lon - uFoldBox.x) / uFoldBox.z, (uFoldBox.y - lat) / uFoldBox.w);
      if (uFoldMix > 0.001 && fuv.x >= 0. && fuv.x <= 1. && fuv.y >= 0. && fuv.y <= 1.) {
        vec4 f = texture2D(uFold, fuv); col = mix(col, ramp(f.r * 255. / 4.), uFoldMix * f.a * .9); }
      if (uPour > 0.001) {
        float c = texture2D(uPourTex, vec2(vUv.x, 1.0 - vUv.y)).r, lim = uPour * uHidden;
        if (c >= 0.0 && c <= lim) {
          float front = 1.0 - smoothstep(0.0, uHidden * 0.035, lim - c);
          col = mix(col, vec3(.89, .73, .45), .62); col = mix(col, vec3(1., .93, .74), front * .7 * step(uPour, .999));
        }
      }
      vec4 r = texture2D(uRiv, vUv); col = mix(col, r.rgb, r.a * uRivMix);
      vec4 l = texture2D(uLines, vUv); col = mix(col, l.rgb, l.a);
      gl_FragColor = vec4(col, 1.0); }`,
});
const scene = new THREE.Scene();
const terrain = new THREE.Mesh(geo, mat); scene.add(terrain);

/* the original boundary, fixed in place, so the swell can be seen pushing past it */
const fixedEdge = new THREE.Group(); fixedEdge.visible = false; scene.add(fixedEdge);
for (const r of boundary.rings) {
  if (r.length < 50) continue;
  const pts = r.map(([lo, la]) => { const [x, z] = toScene(lo, la); return new THREE.Vector3(x, 0.012, z); });
  const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: 0.9 }));
  line.computeLineDistances(); fixedEdge.add(line);
}

/* ── camera & controls ───────────────────────────────────────────────── */
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 400);
const orbit = { az: 0, el: 0.95, dist: small ? 78 : 36, target: new THREE.Vector3() };
{ const [x, z] = toScene(83, 29.5); orbit.target.set(x, 0, z); }
function placeCamera() {
  const { az, el, dist, target } = orbit;
  camera.position.set(target.x + dist * Math.cos(el) * Math.sin(az), target.y + dist * Math.sin(el), target.z + dist * Math.cos(el) * Math.cos(az));
  camera.lookAt(target);
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const panel = document.getElementById('guide');
  const open = panel && !panel.classList.contains('collapsed');
  const sx = open && !small ? (panel.offsetWidth + 16) / 2 : 0, sy = open && small ? panel.offsetHeight / 2 : 0;
  if (sx || sy) camera.setViewOffset(w, h, sx, sy, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix(); invalidate();
}
addEventListener('resize', resize); resize();

const clampOrbit = () => { orbit.el = Math.min(1.53, Math.max(0.12, orbit.el)); orbit.dist = Math.min(140, Math.max(1.2, orbit.dist));
  orbit.target.x = Math.min(WU / 2, Math.max(-WU / 2, orbit.target.x)); orbit.target.z = Math.min(HU / 2, Math.max(-HU / 2, orbit.target.z)); };
const ptrs = new Map(); let gesture = null, moved = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  moved = 0; gesture = { pan: e.button === 2 || e.shiftKey || ptrs.size === 2 }; canvas.classList.add('dragging'); stopFly(); });
canvas.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) { hover(e); return; }
  const p = ptrs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()]; const d0 = Math.hypot(a.x - b.x, a.y - b.y);
    p.x = e.clientX; p.y = e.clientY; const [c, d] = [...ptrs.values()]; const d1 = Math.hypot(c.x - d.x, c.y - d.y);
    if (d0 > 0) orbit.dist *= d0 / d1; pan(dx / 2, dy / 2);
  } else if (gesture?.pan) { p.x = e.clientX; p.y = e.clientY; pan(dx, dy); }
  else { p.x = e.clientX; p.y = e.clientY; orbit.az -= dx * 0.005; orbit.el += dy * 0.004; }
  clampOrbit(); invalidate();
});
const end = e => { ptrs.delete(e.pointerId); if (!ptrs.size) { canvas.classList.remove('dragging'); if (moved < 6 && e.type === 'pointerup') probe(e); } };
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); stopFly(); orbit.dist *= Math.exp(e.deltaY * 0.0012); clampOrbit(); invalidate(); }, { passive: false });
canvas.addEventListener('dblclick', e => { const hit = pick(e); if (hit) flyTo({ target: hit.point, dist: Math.max(4, orbit.dist * 0.45) }); });
function pan(dx, dy) {
  const k = orbit.dist * 0.0016, s = Math.sin(orbit.az), c = Math.cos(orbit.az);
  orbit.target.x -= (dx * c + dy * s / Math.max(0.35, Math.sin(orbit.el))) * k;
  orbit.target.z -= (-dx * s + dy * c / Math.max(0.35, Math.sin(orbit.el))) * k;
}
addEventListener('keydown', e => {
  if (e.target.closest('input, button, a')) return;
  const k = { ArrowLeft: () => orbit.az += 0.08, ArrowRight: () => orbit.az -= 0.08, ArrowUp: () => orbit.el += 0.06, ArrowDown: () => orbit.el -= 0.06, '+': () => orbit.dist *= 0.85, '=': () => orbit.dist *= 0.85, '-': () => orbit.dist *= 1.18 }[e.key];
  if (k) { k(); clampOrbit(); invalidate(); e.preventDefault(); }
});

/* fly animations */
let fly = null;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function flyTo(to, ms = 1400) {
  const from = { az: orbit.az, el: orbit.el, dist: orbit.dist, target: orbit.target.clone() };
  let daz = (to.az ?? from.az) - from.az; daz = Math.atan2(Math.sin(daz), Math.cos(daz));
  fly = { from, to: { az: from.az + daz, el: to.el ?? from.el, dist: to.dist ?? from.dist, target: (to.target || from.target).clone() }, t0: performance.now(), ms: reduced ? 1 : ms };
  invalidate();
}
function stopFly() { fly = null; }

/* ── picking: march along the ray over the heightfield ───────────────── */
const ray = new THREE.Raycaster();
function pick(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, camera);
  const o = ray.ray.origin, d = ray.ray.direction, s = U.uScale.value, stepLen = Math.max(0.004, orbit.dist * 0.0015);
  let prev = 0;
  for (let t = 0; t < 300; t += stepLen) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (Math.abs(x) > WU / 2 + 1 || Math.abs(z) > HU / 2 + 1) { if (y < 0) return null; prev = t; continue; }
    const [lon, lat] = toLonLat(x, z);
    if (y <= heightAtLL(lon, lat) * s) {
      let a = prev, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; const mx = o.x + d.x * m, mz = o.z + d.z * m, my = o.y + d.y * m;
        const [mlo, mla] = toLonLat(mx, mz); (my <= heightAtLL(mlo, mla) * s) ? b = m : a = m; }
      const p = new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b); const ll = toLonLat(p.x, p.z);
      return { point: p, lon: ll[0], lat: ll[1] };
    }
    prev = t;
  }
  return null;
}
const probeEl = $('#probe');
let probeAt = null;
function probe(e) {
  const hit = pick(e);
  if (!hit) { probeEl.hidden = true; probeAt = null; return; }
  const h = Math.round(heightAtLL(hit.lon, hit.lat) * 1000), f = foldAt(hit.lon, hit.lat), inside = insideLL(hit.lon, hit.lat);
  const ns = hit.lat >= 0 ? 'N' : 'S';
  probeEl.innerHTML = `<b>${hit.lat.toFixed(2)}°${ns} ${hit.lon.toFixed(2)}°E</b><br>Average height ≈ ${fmt(Math.round(h / 10) * 10)} m` +
    (inside && f != null ? `<br>Hidden ground here: <b>+${f.toFixed(1)}%</b>` : `<br>Outside the Hindu Kush Himalaya`);
  probeAt = hit.point; probeEl.hidden = false; invalidate();
}
function hover() {}

/* ── places ──────────────────────────────────────────────────────────── */
const pinsEl = $('#pins');
const KIND = { peak: 'Peak', source: 'River source', plateau: 'Plateau', glacier: 'Glacier', canyon: 'Canyon', rivers: 'Rivers', city: 'Valley' };
const pins = places.places.map(p => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'pin';
  const short = p.name.split(' · ')[0].replace(', source of the Ganga', '');
  b.innerHTML = `<span class="tag">${short}</span><span class="stem"></span><span class="dot"></span>`;
  b.setAttribute('aria-label', p.name); b.addEventListener('click', ev => { ev.stopPropagation(); openPlace(p); });
  pinsEl.appendChild(b);
  const [x, z] = toScene(p.lon, p.lat);
  return { p, el: b, pos: new THREE.Vector3(x, 0, z) };
});
const pourTag = document.createElement('div'); pourTag.className = 'pin italy-tag'; pourTag.hidden = true;
pinsEl.appendChild(pourTag);
const pourAnchor = new THREE.Vector3(...(() => { const [x, z] = toScene(82.2, 25.6); return [x, 0.02, z]; })());

const card = $('#card');
card.querySelector('.close').addEventListener('click', () => { card.hidden = true; pins.forEach(q => q.el.classList.remove('on')); });
function openPlace(p) {
  pins.forEach(q => q.el.classList.toggle('on', q.p === p));
  const facts = [];
  if (p.height_m) facts.push([fmt(p.height_m) + ' m', 'summit height']);
  if (p.grid_mean_m != null) facts.push([fmt(p.grid_mean_m) + ' m', 'average height, 10 km square']);
  if (p.fold_pct != null) facts.push(['+' + p.fold_pct + '%', 'hidden ground, 30 km square']);
  card.querySelector('.card-body').innerHTML = `<div class="kind">${KIND[p.kind] || ''}</div><h3>${p.name}</h3>
    <div class="facts">${facts.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div><p>${p.text}</p>`;
  card.hidden = false;
  const [x, z] = toScene(p.lon, p.lat);
  flyTo({ target: new THREE.Vector3(x, heightAtLL(p.lon, p.lat) * U.uScale.value, z), dist: 7, el: 0.62 });
}

/* ── layers & controls ───────────────────────────────────────────────── */
const state = { flat: 1, exag: 15, fold: 0, riv: 1, swell: 0, pour: 0, autoExag: true };
const autoExag = () => Math.round(Math.min(15, Math.max(3, 2 + orbit.dist * 0.36)));
let tweens = [];
function tween(key, to, ms = 900) { tweens = tweens.filter(t => t.key !== key); tweens.push({ key, from: state[key], to, t0: performance.now(), ms: reduced ? 1 : ms }); invalidate(); }
$('#lay-fold').addEventListener('change', e => tween('fold', e.target.checked ? 1 : 0));
$('#lay-rivers').addEventListener('change', e => tween('riv', e.target.checked ? 1 : 0));
$('#lay-places').addEventListener('change', e => { pinsEl.style.display = e.target.checked ? '' : 'none'; });
$('#exag').addEventListener('input', e => { state.autoExag = false; state.exag = +e.target.value; $('#exag-out').textContent = e.target.value; invalidate(); });
function setFold(on) { $('#lay-fold').checked = on; tween('fold', on ? 1 : 0); }

let ironed = false, ironSeq = 0;
const ironBtn = $('#iron');
const later = (ms, fn) => { const id = ironSeq; setTimeout(() => { if (id === ironSeq) fn(); }, reduced ? 0 : ms); };
function iron(on) {
  ironed = on; ironSeq++; ironBtn.textContent = on ? 'Fold it back' : 'Iron it out';
  if (on) {
    setFold(true); tween('flat', 0, 2400);
    const [x, z] = toScene(83, 27.6); flyTo({ target: new THREE.Vector3(x, 0, z), dist: small ? 70 : 30, el: 1.1, az: 0 }, 2400);
    later(2300, () => tween('swell', 1, 2600));
    later(4900, () => { tween('pour', 1, 3600); });
    later(8300, () => { pourTag.hidden = false; invalidate(); });
  } else {
    pourTag.hidden = true; tween('pour', 0, 900); tween('swell', 0, 1200); tween('flat', 1, 1800);
  }
}
ironBtn.addEventListener('click', () => { iron(!ironed); if (ironed && chapterIndex < 2) showChapter(2); });

/* ── guide chapters ──────────────────────────────────────────────────── */
const st = stats, km = n => fmt(n) + ' km²', pct = r => ((r - 1) * 100).toFixed(1) + '%';
const ITALY = st.italy_km2, italys = n => n / ITALY;
pourTag.innerHTML = `<span class="tag">Folded away: ${km(st.extra_km2)}, about ${italys(st.extra_km2).toFixed(1)} Italys${st.compare ? ` · about the size of ${st.compare.label}` : ''}</span>`;

/* tiny Italy silhouettes for the scale row */
const italyPath = (() => {
  const c = Math.cos(42 * Math.PI / 180); let d = '';
  for (const r of italy.rings) d += 'M' + r.map(([lo, la]) => `${((lo - 6.5) * c * 10).toFixed(1)},${((47.2 - la) * 10).toFixed(1)}`).join('L') + 'Z';
  return d;
})();
const italyIcon = cls => `<svg class="it ${cls}" viewBox="0 0 94 120" aria-hidden="true"><path d="${italyPath}"/></svg>`;
const italyRow = (n, extra) => `<div class="italys" role="img" aria-label="${Math.round(n)} Italys${extra ? ' plus ' + extra.toFixed(1) + ' more' : ''}">${
  Array.from({ length: Math.round(n) }, () => italyIcon('')).join('')}${extra ? italyIcon('extra') : ''}</div>`;

const bandBars = st.bands.filter(b => b.map_km2 > 900).map(b => {
  const lab = b.from_m >= 7000 ? '7,000 m +' : `${fmt(b.from_m)}–${fmt(b.to_m)} m`;
  return `<div class="bar-row"><span class="nm">${lab}</span><span class="track"><span class="fill r" style="width:${Math.min(100, (b.ratio - 1) * 100 / 50 * 100)}%"></span></span><span class="val">+${((b.ratio - 1) * 100).toFixed(1)}%</span></div>`;
}).reverse().join('');
const slopeRows = st.slopes.map(c => `<div class="bar-row"><span class="nm">${c.from}–${c.to}°</span><span class="track">
  <span class="fill" style="width:${c.map_share * 100}%;opacity:.55"></span><span class="fill r" style="width:${c.hidden_share * 100}%;height:4px;top:auto"></span></span>
  <span class="val">${Math.round(c.map_share * 100)}% · ${Math.round(c.hidden_share * 100)}%</span></div>`).join('');
const rulerBars = st.ruler.map(r => `<div class="bar-row"><span class="nm">${r.place}</span><span class="track">
  <span class="fill b" style="width:${r.extra30_pct / 30 * 100}%;opacity:.35"></span><span class="fill b" style="width:${r.extra90_pct / 30 * 100}%"></span></span>
  <span class="val">+${r.extra90_pct}% / +${r.extra30_pct}%</span></div>`).join('');
const riverTop = st.rivers.by_river.filter(r => r.river !== 'Other rivers' && r.river !== 'Tarim');
const riverBars = riverTop.map(r => `<div class="bar-row"><span class="nm">${r.river.replace('Ganges–Brahmaputra–Meghna', 'Ganges–Brahmaputra')}</span><span class="track"><span class="fill b" style="width:${r.m3s / riverTop[0].m3s * 100}%"></span></span><span class="val">${fmt(Math.round(r.m3s / 100) * 100)}</span></div>`).join('');
const view = (lon, lat, dist, el = 0.95, az = 0) => { const [x, z] = toScene(lon, lat); return { target: new THREE.Vector3(x, 0, z), dist, el, az }; };
const R = st.res_m, N = st.nepal;
const share = (lo, hi, k) => Math.round(st.slopes.filter(c => c.from >= lo && c.to <= hi).reduce((a, c) => a + c[k], 0) * 100);

const CHAPTERS = [
  { t: 'The roof of Asia', v: view(83, 29.5, small ? 78 : 36), layers: { fold: false }, html: `
    <p>The <b>Hindu Kush Himalaya</b> runs about <b>3,500 km</b> across eight countries: Afghanistan, Pakistan, India, Nepal, Bhutan, China, Bangladesh and Myanmar. It includes the Hindu Kush, Karakoram, Ladakh, the whole Himalayan arc, the Tibetan plateau and the mountains east and south to Sichuan and Myanmar.</p>
    <p>This is the real terrain, built from satellite elevation data and NASA imagery. The blue line is the region’s official boundary, drawn by ICIMOD.</p>
    <p><b>Drag</b> to turn it, <b>scroll or pinch</b> to zoom, <b>shift-drag or two fingers</b> to move, and <b>click anywhere</b> to measure it.</p>` },
  { t: 'Its footprint on the map', v: view(83, 28, small ? 88 : 40, 1.4), layers: { fold: false }, html: `
    <p>Seen from directly above, the region covers</p>
    <div class="big">${km(st.map_km2)}</div><p class="big-sub">ICIMOD rounds it to 4.2 million km²</p>
    <p>That is about <b>${Math.round(italys(st.map_km2))} Italys</b> side by side:</p>${italyRow(italys(st.map_km2))}
    <p>But a map only shows the shadow a mountain casts. Every slope, ridge and valley wall is real ground that the map squeezes flat.</p>` },
  { t: 'Iron it out', v: null, layers: { fold: true }, iron: true, html: `
    <p>Measure every slope at its true, tilted size, ${R} metres at a time, across billions of points, and add it all up:</p>
    <div class="stat-row"><div class="stat"><b>${(st.map_km2 / 1e6).toFixed(2)}M km²</b><span>on the map</span></div><div class="stat"><b>${(st.surface_km2 / 1e6).toFixed(2)}M km²</b><span>ironed flat</span></div></div>
    <p>The folds hide <b>${km(st.extra_km2)}</b>, <b>+${pct(st.ratio)}</b>. On top of the ${Math.round(italys(st.map_km2))} Italys already on the map, ironing adds about <b>${italys(st.extra_km2).toFixed(1)} more</b>:</p>
    ${italyRow(italys(st.map_km2), italys(st.extra_km2))}
    <p>Watch the steep belts <b>swell</b> outward as they flatten, then the hidden ground <b>spill</b> across the plains below the Himalaya. The amount is exact; where it spreads is only for scale.</p>
    <div class="actions"><button class="btn go" type="button" data-act="iron">Iron it out again</button></div>` },
  { t: 'Where the folds hide', v: view(84, 30, small ? 74 : 36, 1.2), layers: { fold: true }, html: `
    <p>The colours show how much hidden ground each 10 km square holds.</p>
    <div class="ramp"></div><div class="ramp-l"><span>0%</span><span>+15%</span><span>+30%</span><span>+45%</span></div>
    <p>The darkest bands trace the <b>Himalayan front</b>, the <b>Karakoram</b> in the north-west and the deep river gorges of the <b>Hengduan mountains</b> in the east.</p>
    <p>The vast <b>Tibetan plateau</b> stays pale: it is high, but gently rolling.</p>` },
  { t: 'Why it isn’t more', v: view(86, 31, 16, 0.6, 0.2), layers: { fold: true }, html: `
    <p>A slope adds less area than it looks. A 20° hillside is only 6% bigger than its shadow; a 30° slope, 15%; a 45° scramble, 41%. Only near-vertical rock doubles the ground.</p>
    <p>Share of the region’s map area in each slope class, and its share of the hidden ground:</p>
    <div class="bars">${slopeRows}</div>
    <div class="legend"><span><i style="background:var(--sand)"></i>map area</span><span><i style="background:#b4593a"></i>hidden ground</span></div>
    <p>About <b>${share(0, 10, 'map_share')}%</b> of the region is gentler than 10° and adds almost nothing. The steeper <b>${share(20, 90, 'map_share')}%</b>, above 20°, holds <b>${share(20, 90, 'hidden_share')}%</b> of the folded ground.</p>` },
  { t: 'Nepal, plains to peaks', v: view(84.2, 28.2, small ? 26 : 13, 0.75, 0.05), layers: { fold: true }, html: `
    <p>Nepal climbs from the Terai plains through the Shivaliks and the middle hills to the highest peaks on Earth, all within about 200 km.</p>
    <div class="stat-row"><div class="stat"><b>${km(N.map_km2)}</b><span>on the map</span></div><div class="stat"><b>+${km(N.hidden30_km2)}</b><span>hidden, +${N.pct30}%</span></div></div>
    <p>Even here, ironing adds about a <b>sixth</b>: most of Nepal is steeper than 20°, but very little is steeper than 45°.</p>` },
  { t: 'A better ruler finds more mountain', v: view(76.5, 35.6, 6, 0.6, 0.4), layers: { fold: false }, html: `
    <p>Measure with a finer ruler and more surface appears in the small bumps and gullies:</p>
    <div class="bars">${rulerBars}</div>
    <div class="legend"><span><i style="background:var(--accent)"></i>90 m ruler</span><span><i style="background:var(--accent);opacity:.35"></i>30 m ruler</span></div>
    <p>For the whole region: <b>${km(st.ref90.extra_km2)}</b> at 90 m, <b>${km(st.extra_km2)}</b> at 30 m. It is the coastline puzzle: the closer you look, the more there is, down to every boulder. These numbers are careful lower bounds.</p>` },
  { t: 'Life on the slopes', v: view(91, 27.5, 9, 0.55, -0.3), layers: { fold: false }, html: `
    <p>Folds squeeze many climates into a short distance, from subtropical forest to permanent ice. All or parts of <b>four global biodiversity hotspots</b> lie in the region.</p>
    <p>The Himalaya hotspot alone holds about:</p>
    <div class="stat-row"><div class="stat"><b>10,000</b><span>plant species, 3,160 found nowhere else</span></div><div class="stat"><b>980</b><span>bird species</span></div><div class="stat"><b>300</b><span>mammal species</span></div><div class="stat"><b>750</b><span>kinds of orchid</span></div></div>
    <p>Many groups are still poorly studied, so the true count is almost certainly higher.</p>` },
  { t: 'The water tower of Asia', v: view(88, 27, small ? 60 : 30, 1.0), layers: { fold: false, rivers: true }, html: `
    <p>Snow, ice and monsoon rain on these mountains feed <b>12 rivers that flow through 16 countries</b>. Close to <b>2 billion people</b> depend on them for water and food.</p>
    <p>Adding up every river where it finally leaves the mountains:</p>
    <div class="big">${fmt(Math.round(st.rivers.total_m3s / 1000) * 1000)} m³/s</div><p class="big-sub">about ${fmt(Math.round(st.rivers.total_km3_per_year / 5) * 5)} km³ a year, or ${Math.round(st.rivers.total_m3s / 2500)} Olympic pools every second</p>
    <div class="bars">${riverBars}</div><p class="big-sub">m³ per second, modelled long-term average</p>` },
  { t: 'Frozen reserves', v: view(77, 35.3, 8, 0.6, 0.6), layers: { fold: false }, html: `
    <p>High Mountain Asia holds roughly <b>7,000 km³ of glacier ice</b>, the largest store of ice outside the polar regions.</p>
    <p>Spread over the region, it would be a layer about <b>1.7 metres</b> thick.</p>` },
  { t: 'A changing roof', v: view(86.9, 28.0, 5, 0.55, 0.1), layers: { fold: false }, html: `
    <p>Glaciers here disappeared <b>65% faster</b> in the 2010s than in the decade before. On current emissions, they could lose up to <b>80% of their volume by 2100</b>.</p>
    <p>The folds that hide more than an Italy’s worth of ground also hold the water for a quarter of humanity.</p>` },
  { t: 'Sources and method', v: null, layers: {}, html: `
    <p><b>Area.</b> We measured every ${R} m pixel of the Copernicus DEM inside ICIMOD’s official boundary. The map area of each pixel was taken on an equal-area Earth; the true area was multiplied by the slope factor √(1 + slope²). We checked the method on perfectly tilted test surfaces and against the triangle method.</p>
    <p><b>Animation.</b> The swell is a displacement field in which each 10 km square grows by its own hidden ground. The spill covers exactly the hidden area across plains below 400 m, starting from the Himalayan front; its location is illustrative.</p>
    <p><b>Caveats.</b> Copernicus measures the top surface, including tree canopy. Finer measurements find more surface, so these are lower bounds. Country comparisons are approximate.</p>
    <p class="src">Copernicus DEM GLO-30 and GLO-90 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA. ·
    ICIMOD (2008), <a href="https://doi.org/10.26066/RDS.3924">Outline Boundary of Hindu Kush Himalayan (HKH) Region</a>, CC BY 4.0. ·
    NASA Earth Observatory, Blue Marble Next Generation (June 2004). ·
    Lehner &amp; Grill (2013), HydroRIVERS / HydroSHEDS (WWF); discharge is WaterGAP modelled. ·
    CEPF, <a href="https://www.cepf.net/our-work/biodiversity-hotspots/Himalaya">Himalaya hotspot profile</a>. ·
    ICIMOD (2023), <a href="https://lib.icimod.org/record/36322">Water, Ice, Society, and Ecosystems in the Hindu Kush Himalaya</a>. ·
    Farinotti et al. (2019), Nature Geoscience. · Natural Earth (outlines of Italy and Nepal).</p>` },
];
let chapterIndex = 0;
const chEl = $('#chapter');
function showChapter(i, fly = true) {
  chapterIndex = Math.max(0, Math.min(CHAPTERS.length - 1, i));
  const c = CHAPTERS[chapterIndex];
  chEl.innerHTML = `<h2>${c.t}</h2>${c.html}`; chEl.scrollTop = 0;
  $('#ch-count').textContent = `${chapterIndex + 1} / ${CHAPTERS.length}`;
  $('#ch-prev').disabled = chapterIndex === 0; $('#ch-next').disabled = chapterIndex === CHAPTERS.length - 1;
  if (c.layers.fold !== undefined) setFold(c.layers.fold);
  if (c.layers.rivers) { $('#lay-rivers').checked = true; tween('riv', 1); }
  if (c.iron) { if (!ironed) iron(true); } else if (ironed && c.v) iron(false);
  if (fly && c.v) flyTo(c.v, 1800);
  chEl.querySelector('[data-act="iron"]')?.addEventListener('click', () => { iron(false); setTimeout(() => iron(true), reduced ? 0 : 1400); });
}
$('#ch-prev').addEventListener('click', () => showChapter(chapterIndex - 1));
$('#ch-next').addEventListener('click', () => showChapter(chapterIndex + 1));
const guide = $('#guide'), gt = $('#guide-toggle');
gt.addEventListener('click', () => { const c = guide.classList.toggle('collapsed'); gt.setAttribute('aria-expanded', String(!c)); resize(); });

/* ── render loop ─────────────────────────────────────────────────────── */
const v3 = new THREE.Vector3();
function frame(now) {
  now = now || performance.now();
  if (fly) {
    const t = Math.min(1, (now - fly.t0) / fly.ms), k = ease(t);
    orbit.az = fly.from.az + (fly.to.az - fly.from.az) * k; orbit.el = fly.from.el + (fly.to.el - fly.from.el) * k;
    orbit.dist = fly.from.dist * Math.pow(fly.to.dist / fly.from.dist, k); orbit.target.lerpVectors(fly.from.target, fly.to.target, k);
    if (t >= 1) fly = null; invalidate();
  }
  if (tweens.length) {
    tweens = tweens.filter(tw => { const t = Math.min(1, (now - tw.t0) / tw.ms); state[tw.key] = tw.from + (tw.to - tw.from) * ease(t); return t < 1; });
    invalidate();
  }
  if (dirty) {
    if (state.autoExag) { const a = autoExag(); if (a !== state.exag) { state.exag = a; $('#exag').value = a; $('#exag-out').textContent = a + ' auto'; } }
    U.uScale.value = 0.01 * state.exag * state.flat; U.uFoldMix.value = state.fold; U.uRivMix.value = state.riv;
    U.uSwell.value = state.swell; U.uPour.value = state.pour;
    fixedEdge.visible = state.flat < 0.05;
    placeCamera(); renderer.render(scene, camera);
    const w = innerWidth, h = innerHeight;
    const placed = [];
    for (const q of pins) {
      q.pos.y = heightAtLL(q.p.lon, q.p.lat) * U.uScale.value;
      v3.copy(q.pos);
      if (state.swell > 0) { const d = swellAt(q.p.lon, q.p.lat); v3.x += d[0] * S * state.swell; v3.z += d[1] * S * state.swell; }
      v3.project(camera);
      const vis = v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
      q.el.style.display = vis ? '' : 'none';
      if (vis) { q.el.style.transform = `translate(${(v3.x + 1) / 2 * w}px, ${(1 - v3.y) / 2 * h}px) translate(-50%, -100%)`;
        const sx = (v3.x + 1) / 2 * w, sy = (1 - v3.y) / 2 * h, on = q.el.classList.contains('on');
        const tw = q.el.firstChild.offsetWidth || 90, box = [sx - tw / 2 - 4, sy - 46, sx + tw / 2 + 4, sy - 20];
        const hit = placed.some(b => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]));
        const far = !on && ((orbit.dist > 30 && q.p.kind !== 'peak') || hit);
        q.el.classList.toggle('far', far); if (!far) placed.push(box); }
    }
    if (!pourTag.hidden) { v3.copy(pourAnchor).project(camera);
      pourTag.style.transform = `translate(${(v3.x + 1) / 2 * w}px, ${(1 - v3.y) / 2 * h}px) translate(-50%, -50%)`; }
    if (probeAt && !probeEl.hidden) { v3.copy(probeAt); v3.y = heightAtLL(...toLonLat(probeAt.x, probeAt.z)) * U.uScale.value; v3.project(camera);
      probeEl.style.left = (v3.x + 1) / 2 * w + 'px'; probeEl.style.top = (1 - v3.y) / 2 * h + 'px'; }
    dirty = false;
  }
  raf = 0;
  if (fly || tweens.length) invalidate();
}
window.__hkh = { orbit, state, U, camera };  // inspection hook (read-only use)
$('#loading').remove();
showChapter(0, false);
placeCamera();
invalidate();
if (small) { guide.classList.add('collapsed'); gt.setAttribute('aria-expanded', 'false'); }
resize();
