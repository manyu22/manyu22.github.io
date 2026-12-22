// The Speech Behind Hindi — map and timeline
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

const CITIES = [
  ['Saharanpur', 77.55, 29.97, 'home'], ['Delhi', 77.21, 28.63, 'big'], ['Meerut', 77.71, 28.98, 'big'], ['Muzaffarnagar', 77.7, 29.47],
  ['Moradabad', 78.78, 28.84, 'big'], ['Dehradun', 78.03, 30.32, 'big'], ['Haridwar', 78.16, 29.95], ['Bijnor', 78.13, 29.37],
  ['Karnal', 76.99, 29.69], ['Rampur', 79.03, 28.8], ['Agra', 78.01, 27.18], ['Aligarh', 78.08, 27.88],
];
const NEIGHBOURS = [
  ['बांगरू', 'Bangru', 76.3, 29.45], ['देसवाली', 'Deswali', 76.42, 28.88], ['अम्बालवी', 'Ambalvi', 76.6, 30.3], ['अहीरवाटी', 'Ahirwati', 76.42, 28.12], ['मेवाती', 'Mewati', 77.08, 27.93], ['ब्रज', 'Braj', 77.75, 27.95], ['गढ़वाली', 'Garhwali', 78.75, 30.55],
  ['कुमाऊँनी', 'Kumaoni', 79.75, 29.7], ['पंजाबी', 'Punjabi', 76.35, 30.62],
];
const INTRO = document.getElementById('card').innerHTML;

fetch('data/map.json').then(r => r.json()).then(M => {
  const [lon0, lat0, lon1, lat1] = M.bbox, kx = Math.cos(((lat0 + lat1) / 2) * Math.PI / 180), s = M.w / ((lon1 - lon0) * kx);
  const P = (lon, lat) => [(lon - lon0) * kx * s, (lat1 - lat) * s];
  const small = matchMedia('(max-width: 600px)').matches;
  const svg = el('svg', { viewBox: `0 0 ${M.w} ${M.h}`, role: 'img', 'aria-label': 'Districts where Khadi Boli is spoken' });
  const defs = el('defs', {}, svg);
  const pat = el('pattern', { id: 'hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  el('rect', { width: 7, height: 7, fill: 'var(--khadi-soft)' }, pat);
  el('rect', { width: 2.6, height: 7, fill: 'var(--khadi)', 'fill-opacity': .75 }, pat);

  const gD = el('g', {}, svg);
  el('image', { href: 'data/relief.png', x: 0, y: 0, width: M.w, height: M.h, class: 'relief', preserveAspectRatio: 'none' }, svg);
  const gS = el('g', {}, svg), gR = el('g', {}, svg), gL = el('g', {}, svg);
  let sel = null;
  for (const d of M.districts) {
    if (d.d_k) el('path', { d: d.d, class: 'd' }, gD);
    const p = el('path', { d: d.d_k || d.d, class: 'd' + (d.status ? ' k ' + (d.status === 2 ? 'core' : 'part') : '') }, gD);
    if (!d.status) continue;
    p.setAttribute('tabindex', '0'); p.setAttribute('role', 'button'); p.setAttribute('aria-label', d.name);
    const pick = () => { if (sel) sel.classList.remove('sel'); sel = p; p.classList.add('sel'); gD.appendChild(p); show(d); };
    p.addEventListener('click', pick);
    p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  }
  for (const st of M.states) el('path', { d: st.d, class: 'state' }, gS);
  for (const r of M.rivers) el('path', { d: r.d, class: 'riv', 'stroke-width': [0, 1.1, 2, 3.4][r.w] }, gR);
  for (const l of M.river_labels) { const t = el('text', { x: l.x + 7, y: l.y + 5, class: 'rlab' }, gL); t.textContent = l.hi; }
  for (const [hi, en, lon, lat] of NEIGHBOURS) {
    const [x, y] = P(lon, lat), t = el('text', { x, y, class: 'nb' }, gL);
    el('tspan', { x, dy: 0 }, t).textContent = hi; el('tspan', { x, dy: small ? 26 : 17, class: 'en' }, t).textContent = en;
  }
  for (const [n, lon, lat, kind] of CITIES) {
    const [x, y] = P(lon, lat); if (y > M.h - 4) continue;
    if (small && !['home', 'big'].includes(kind)) continue;
    const g = el('g', { class: 'city' + (kind ? ' ' + kind : '') }, gL);
    el('circle', { cx: x, cy: y, r: kind === 'home' ? 5 : 3.5 }, g);
    const t = el('text', { x: x + 8, y: y + 4.5 }, g); t.textContent = n;
  }
  if (small) { svg.setAttribute('viewBox', '150 60 730 780'); svg.classList.add('small'); }
  document.getElementById('map').appendChild(svg);
});

function show(d) {
  const c = document.getElementById('card');
  const home = d.name === 'Saharanpur' ? '<p>My family is from here, and this is the Khadi Boli I grew up hearing.</p>' : '';
  c.innerHTML = `<p class="label">District</p><h3><span lang="hi">${d.hi}</span>${d.name}</h3>
    <span class="tag ${d.status === 2 ? 'core' : ''}">${d.status === 2 ? 'Spoken across the district' : 'Spoken in part of it'}</span>
    ${d.note ? `<p>${d.note}</p>` : ''}${home}
    <p style="font-size:13.5px"><a href="shabdkosh/?d=${encodeURIComponent(d.name)}">Words from ${d.name} →</a></p>
    <button type="button" id="back" style="all:unset;cursor:pointer;color:var(--accent);font-size:13.5px">← Back to the overview</button>`;
  document.getElementById('back').onclick = () => { c.innerHTML = INTRO; document.querySelector('.d.sel')?.classList.remove('sel'); };
}

const TIMELINE = [
  ['1253–1325', 'Amir Khusrau', 'The Delhi poet writes riddles and verses in the speech around him. They are among the earliest lines that sound like Khadi Boli.'],
  ['1400s–1600s', 'South to the Deccan', 'Soldiers and settlers from Delhi carry the speech south, where it becomes Dakhini, the first literary form of the language, at the courts of Bijapur and Golconda.'],
  ['1700s', 'Rekhta in Delhi', 'Poets in Delhi, Mir among them, write ghazals in Rekhta, the "mixed" speech, instead of Persian. It later comes to be called Urdu.'],
  ['1800', 'Fort William College', 'The East India Company\'s college in Calcutta commissions prose in the language. Lallu Lal\'s <em>Prem Sagar</em> (1804–10) is often called the first Khadi Boli prose in Hindi.', true],
  ['1837', 'Urdu replaces Persian', 'Urdu, the Persianised form of the speech, becomes the language of local courts and administration across north India.'],
  ['1900', 'Nagari in the courts', 'After long campaigns, the Devanagari script is allowed in the courts of the North-Western Provinces and Oudh. Hindi and Urdu begin to pull apart.'],
  ['1903–1920', 'Saraswati', 'Mahavir Prasad Dwivedi edits the Hindi magazine <em>Saraswati</em> and pushes poets to write in Khadi Boli rather than Braj.', true],
  ['1914', 'Priyapravas', 'Ayodhya Singh Upadhyay "Hariaudh" publishes some 1,700 verses on Krishna in Khadi Boli, the first major epic in the language. Krishna, long sung in Braj, now speaks the doab\'s tongue.'],
  ['1916', 'Grierson\'s survey', 'The <em>Linguistic Survey of India</em> maps Western Hindi district by district and records how the speech of Meerut and its neighbours differs from the book language.'],
  ['1949', 'A national language', 'On 14 September the Constituent Assembly adopts Hindi in Devanagari as the official language of the Union. The everyday speech of the upper doab has become the standard of a nation.', true],
];
document.getElementById('timeline').innerHTML = TIMELINE.map(([y, h, p, big]) =>
  `<li${big ? ' class="big"' : ''}><span class="yr">${y}</span><div><h3>${h}</h3><p>${p}</p></div></li>`).join('');
