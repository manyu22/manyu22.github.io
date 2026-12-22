// Words from Home — dictionary, search and the contribution form.
const NS = 'http://www.w3.org/2000/svg';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const API = (($('main').dataset.api || '').replace(/\/$/, '')) || 'http://127.0.0.1:8787';

// The sayings the first entries come from (part 2), keyed by their anchor there.
const SAY = {
  'hue-ke-choj-hazaar': ['हुए के चोज हज़ार', 'Those who have arrived have a thousand fusses.'],
  'kheti-khasam-seti': ['खेती खसम सेती', 'Farming goes with the master.'],
  'bighe-bhar-ki-milki': ['बीघे भर की मिलकी, रातों मारे किलकी', 'An estate of one bigha, and whooping all night.'],
  'maka-maan-ja': ['मका माण जा', 'I\'m telling you, give in.'],
  'naas-ki-jad': ['नास की जड़', 'The root of ruin.'],
  'kuchh-kahve-to-khaane': ['कुछ कहवे तो खाने को आवे', 'Say anything and he comes to eat you.'],
  'buzurgon-ka-kaha-ar': ['बुजुर्गों का कहा अर आंवले का खाया देर तै स्वाद दिया करै।', 'What elders say and the amla you eat taste good only later.'],
  'gareeb-ki-joru-sab': ['गरीब की जोरू सब की भाब्बी, अर अमीर की जोरू सब की दाद्दी।', 'A poor man\'s wife is everyone\'s sister-in-law; a rich man\'s wife is everyone\'s grandmother.'],
  'su-su-karne-tai': ['सु-सु करने तै बढ़िया है सुद्दा सुसरी कह दो।', 'Better than stammering "su-su", just say "susri" straight out.'],
  'teen-cheez-kadhi-adhoori': ['तीन चीज़ कधी अधूरी नी छोडनी: आग, करज, अर मरज।', 'Never leave three things half done: a fire, a debt and an illness.'],
  'ghar-tai-baahar-do': ['घर तै बाहर दो चीज़ भोत काम आवैं: रोट्टी जो खा ली अर पैसा जो जेब मैं।', 'Away from home, two things are useful: the roti you\'ve eaten and the money in your pocket.'],
  'kaath-ki-haanddi-choolhe': ['काठ की हांड्डी चूल्हे पै बस एक बर ही चढ़ा करै।', 'A wooden pot goes on the stove only once.'],
  'kisi-ke-pichhai-kutte': ['किसी के पिच्छै कुत्ते छोड़ना', 'To set the dogs on someone.'],
};
const CATS = { little: 'Little words', people: 'People', home: 'Home & food', field: 'Field & money', mood: 'Manner & mood', readers: 'Added by readers' };
// [word, roman, standard Hindi, part of speech, meaning, category, saying, note]
const SEED = [
  ['बोब्बो', 'bobbo', 'छोटी बहन', 'Noun', 'Little sister: said with love.', 'people', null, 'My favourite word in the language, and what I call my own little sister.', true],
  ['तै', 'tai', 'से', 'Postposition', 'From; than.', 'little', 'ghar-tai-baahar-do', 'Used for both "from home" and "better than".'],
  ['अर', 'ar', 'और', 'Conjunction', 'And.', 'little', 'buzurgon-ka-kaha-ar'],
  ['नी', 'ni', 'नहीं', 'Adverb', 'Not.', 'little', 'teen-cheez-kadhi-adhoori'],
  ['पै', 'pai', 'पर', 'Postposition', 'On, at.', 'little', 'kaath-ki-haanddi-choolhe'],
  ['मैं', 'main', 'में', 'Postposition', 'In.', 'little', 'ghar-tai-baahar-do', 'Spelt like the standard मैं ("I"), but here it means "in".'],
  ['भोत', 'bhot', 'बहुत', 'Adverb', 'Very; a lot.', 'little', 'ghar-tai-baahar-do'],
  ['कधी', 'kadhi', 'कभी', 'Adverb', 'Ever; at some time.', 'little', 'teen-cheez-kadhi-adhoori'],
  ['बर', 'bar', 'बार', 'Noun', 'A time, an occasion: एक बर, once.', 'little', 'kaath-ki-haanddi-choolhe'],
  ['सेती', 'seti', 'से', 'Postposition', 'With; by.', 'little', 'kheti-khasam-seti', 'An old form of से that also turns up in medieval Hindi verse.'],
  ['पिच्छै', 'pichchhai', 'पीछे', 'Adverb', 'Behind; after.', 'little', 'kisi-ke-pichhai-kutte'],
  ['आवे', 'aave', 'आता है', 'Verb', 'Comes.', 'little', 'kuchh-kahve-to-khaane'],
  ['कहवे', 'kahve', 'कहे, कहो', 'Verb', 'Says; if one says.', 'little', 'kuchh-kahve-to-khaane'],
  ['मका', 'maka', 'मैं कहता हूँ', 'Phrase', 'I tell you; I\'m telling you. Said to press a point.', 'little', 'maka-maan-ja', 'Short for मैं कहूँ.'],
  ['माण जा', 'maan ja', 'मान जा', 'Verb', 'Give in; agree; stop being stubborn.', 'mood', 'maka-maan-ja'],
  ['सुद्दा', 'sudda', 'सीधा', 'Adjective', 'Straight; plain, direct.', 'mood', 'su-su-karne-tai'],
  ['चोज', 'choj', 'नखरे', 'Noun', 'Fussiness, airs: making demands over simple things.', 'mood', 'hue-ke-choj-hazaar'],
  ['नास', 'naas', 'नाश', 'Noun', 'Ruin, destruction.', 'mood', 'naas-ki-jad', 'नास की जड़, "root of ruin", is said of someone who brings trouble on the family.'],
  ['खसम', 'khasam', 'मालिक; पति', 'Noun', 'Master, owner; also husband.', 'people', 'kheti-khasam-seti'],
  ['जोरू', 'joru', 'पत्नी', 'Noun', 'Wife.', 'people', 'gareeb-ki-joru-sab', 'Old-fashioned and blunt.'],
  ['भाब्बी', 'bhaabbi', 'भाभी', 'Noun', 'A brother\'s wife.', 'people', 'gareeb-ki-joru-sab'],
  ['दाद्दी', 'daaddi', 'दादी', 'Noun', 'Father\'s mother; grandmother.', 'people', 'gareeb-ki-joru-sab'],
  ['रोट्टी', 'rotti', 'रोटी', 'Noun', 'Flatbread; a meal.', 'home', 'ghar-tai-baahar-do'],
  ['हांड्डी', 'haanddi', 'हांडी', 'Noun', 'A cooking pot.', 'home', 'kaath-ki-haanddi-choolhe'],
  ['गोस्सा', 'gossa', 'उपला', 'Noun', 'A cake of cow dung, dried in the sun and burnt as fuel in the chulha.', 'home', null, 'Plural गोस्से.'],
  ['बिटोड़ा', 'bitoda', 'उपलों का भंडार', 'Noun', 'A store-house for gossas: dung cakes stacked and covered so the damp can\'t get to them.', 'home', null, 'गोस्से का बिटोड़ा, the bitoda where the gossas are kept.'],
  ['लत्ते', 'latte', 'कपड़े', 'Noun', 'Clothes.', 'home', null],
  ['बुशर्ट', 'bushirt', 'कमीज़', 'Noun', 'A shirt.', 'home', null, 'From the English "bush shirt", a loose shirt worn untucked.'],
  ['कोठा', 'kotha', 'छत', 'Noun', 'The roof of the house.', 'home', null],
  ['चा', 'cha', 'चाय', 'Noun', 'Tea.', 'home', null],
  ['डांगर', 'daangar', 'पशु, मवेशी', 'Noun', 'Domestic animals: the cows and buffaloes of the house.', 'field', null],
  ['जोहड़', 'johad', 'तालाब', 'Noun', 'A village pond.', 'field', null],
  ['रेहपटा', 'rehpta', 'थप्पड़', 'Noun', 'A slap.', 'mood', null],
  ['बीघा', 'bigha', 'बीघा', 'Noun', 'A measure of land, its size varying from place to place.', 'field', 'bighe-bhar-ki-milki'],
  ['मिलकी', 'milki', 'मिल्कियत', 'Noun', 'Landed property; an estate.', 'field', 'bighe-bhar-ki-milki'],
  ['किलकी', 'kilki', 'किलकारी', 'Noun', 'A loud whoop, like the cry raised at night to drive animals from the crop.', 'field', 'bighe-bhar-ki-milki'],
  ['करज', 'karaj', 'क़र्ज़', 'Noun', 'Debt.', 'field', 'teen-cheez-kadhi-adhoori'],
  ['मरज', 'maraj', 'मर्ज़', 'Noun', 'Illness.', 'field', 'teen-cheez-kadhi-adhoori'],
].map(([w, r, std, pos, en, cat, say, note, fav]) => ({ w, r, std, pos, en, cat, say, note, fav, ex: say ? SAY[say][0] : '', exEn: say ? SAY[say][1] : '', seed: true, where: say ? undefined : ['Saharanpur'] }));
let WORDS = SEED.slice();

// ───────────── dictionary ─────────────
const params = new URLSearchParams(location.search);
let cat = '', district = params.get('d') || '';
function mark(text, w) {
  const t = esc(text), i = t.indexOf(esc(w));
  return i < 0 || !w ? t : t.slice(0, i) + '<mark>' + esc(w) + '</mark>' + t.slice(i + esc(w).length);
}
function entry(e, preview) {
  const credit = e.seed ? (e.say ? `<a class="src" href="../sayings/#${e.say}">From the sayings ↗</a>` : `<span class="src by">${e.fav ? '♥ ' : ''}From my family</span>`)
    : `<span class="src by">${preview ? 'Added by ' + esc(e.by || 'you') : 'Added by ' + esc(e.by || 'a reader')}</span>`;
  const where = (e.where || []).map(d => `<span class="chip">${esc(d)}</span>`).join('');
  return `<article class="entry${e.fav ? ' fav' : ''}${e.seed ? '' : ' reader'}${e.kind === 'saying' ? ' saying' : ''}">
    <div class="say-top"><span class="kind">${esc(e.pos || (e.kind === 'saying' ? 'Saying' : 'Word'))}</span>${credit}</div>
    <h3><span class="e-w" lang="hi">${esc(e.w) || '<span class="ph">…</span>'}</span>${e.r ? `<span class="e-r">${esc(e.r)}</span>` : ''}</h3>
    ${e.en ? `<p class="e-en">${esc(e.en)}</p>` : ''}
    ${e.std ? `<p class="e-std">Standard Hindi <span lang="hi">${esc(e.std)}</span></p>` : ''}
    ${e.ex ? `<blockquote class="e-ex"><p lang="hi">${mark(e.ex, e.w)}</p>${e.exEn ? `<p class="e-exen">${esc(e.exEn)}</p>` : ''}</blockquote>` : ''}
    ${e.note ? `<p class="aside">${esc(e.note)}</p>` : ''}
    ${where ? `<div class="chips">${where}</div>` : ''}
  </article>`;
}
function score(e, q) {
  if (!q) return 1;
  const lq = q.toLowerCase().trim(), deva = hasDeva(q);
  if (!lq) return 1;
  if (e.w === q.trim() || e.r === lq || e.std.split(/[;,]\s*/).includes(q.trim())) return 100;
  let s = 0;
  if (!deva && e.r.startsWith(lq)) s = Math.max(s, 60);
  if (deva && (e.w.includes(q) || e.std.includes(q))) s = Math.max(s, 50);
  const sk = skeleton(q);
  if (sk) {
    const sw = skeleton(e.w), ss = e.std.split(/[;,]\s*/).map(skeleton);
    if (sw === sk || ss.includes(sk)) s = Math.max(s, 70);
    else if (sk.length > 1 && (sw.startsWith(sk) || ss.some(x => x.startsWith(sk)))) s = Math.max(s, 30);
  }
  if (!deva && lq.length > 2 && new RegExp('\\b' + lq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(e.en.toLowerCase())) s = Math.max(s, 40);
  return s;
}
function render() {
  const q = $('q').value;
  const list = WORDS.filter(e => (!cat || e.cat === cat) && (!district || (e.where || []).includes(district)))
    .map(e => [e, score(e, q)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const box = $('dict');
  box.innerHTML = list.map(e => entry(e)).join('');
  if (!list.length) {
    box.innerHTML = `<div class="empty"><p>${q.trim() ? `No match for <b>${esc(q)}</b> yet.` : district ? `No words from ${esc(district)} yet.` : 'Nothing here yet.'}</p>
      <button class="btn-go" type="button" id="add-this">${q.trim() ? `Add “${esc(q.trim())}”` : 'Add a word'}</button></div>`;
    $('add-this').onclick = () => openForm('word', q.trim());
  }
  const n = list.length;
  $('count').innerHTML = `${n} ${n === 1 ? 'entry' : 'entries'}${district ? ` from <b>${esc(district)}</b> <button type="button" class="x" id="clear-d" aria-label="Show all districts">×</button>` : ''} · <button type="button" class="lnk" id="add-link">Add one</button>`;
  $('add-link').onclick = () => openForm('word');
  if ($('clear-d')) $('clear-d').onclick = () => { district = ''; history.replaceState(null, '', location.pathname); render(); };
}
function chips() {
  const have = new Set(WORDS.map(e => e.cat));
  $('cats').innerHTML = `<button type="button" class="f${cat ? '' : ' on'}" data-c="">All</button>` +
    Object.entries(CATS).filter(([k]) => have.has(k)).map(([k, n]) => `<button type="button" class="f${cat === k ? ' on' : ''}" data-c="${k}">${n}</button>`).join('');
}
$('cats').addEventListener('click', e => { const b = e.target.closest('.f'); if (!b) return; cat = b.dataset.c; chips(); render(); });
$('q').addEventListener('input', render);
chips(); render();

fetch(API + '/words').then(r => r.ok ? r.json() : null).then(d => {
  if (!d || !d.words || !d.words.length) return;
  WORDS = WORDS.concat(d.words.map(x => ({
    w: x.word, r: x.roman, std: x.standard || '', en: x.meaning || '', ex: x.example, exEn: x.example_en, kind: x.kind,
    pos: x.kind === 'saying' ? 'Saying' : '', where: (x.districts || []).concat(x.elsewhere ? [x.elsewhere] : []), by: x.name, cat: 'readers',
  })));
  chips(); render();
}).catch(() => {});

// ───────────── contribution form ─────────────
let step = 0, reached = 0, kind = 'word', sending = false;
const picked = new Set();
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

function pair(inId, dvId, wrapId) {
  const inp = $(inId), dv = $(dvId), wrap = $(wrapId);
  const sync = () => {
    const v = inp.value;
    if (hasLatin(v)) { wrap.hidden = false; if (!dv.dataset.touched) dv.value = toDeva(v); }
    else { wrap.hidden = true; dv.value = v; delete dv.dataset.touched; }
    if (!v) delete dv.dataset.touched;
    preview();
  };
  inp.addEventListener('input', sync);
  dv.addEventListener('input', () => { dv.dataset.touched = 1; preview(); });
  return { get deva() { return (wrap.hidden ? inp.value : dv.value).trim(); }, get roman() { return hasLatin(inp.value) ? inp.value.trim().toLowerCase() : ''; }, sync, inp, dv };
}
const W = pair('w-in', 'w-dv', 'w-dv-wrap'), STD = pair('s-in', 's-dv', 's-dv-wrap'), EX = pair('e-in', 'e-dv', 'e-dv-wrap');
document.querySelector('.tray').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const dv = W.dv, a = dv.selectionStart ?? dv.value.length, z = dv.selectionEnd ?? a;
  dv.value = dv.value.slice(0, a) + b.textContent + dv.value.slice(z);
  dv.dataset.touched = 1; dv.focus(); dv.setSelectionRange(a + b.textContent.length, a + b.textContent.length); preview();
});
['m-in', 'x-in', 'n-in', 'else-in'].forEach(id => $(id).addEventListener('input', preview));

function data() {
  return {
    kind, word: W.deva, roman: W.roman, standard: STD.deva, meaning: $('m-in').value.trim(),
    example: kind === 'word' ? EX.deva : '', example_en: kind === 'word' ? $('x-in').value.trim() : '',
    districts: [...picked], elsewhere: $('else-in').value.trim(), name: $('n-in').value.trim(), email: $('em-in').value.trim(),
  };
}
function preview() {
  const d = data();
  $('preview').innerHTML = entry({ w: d.word, r: d.roman, std: d.standard, en: d.meaning, ex: d.example, exEn: d.example_en, kind, by: d.name,
    where: d.districts.concat(d.elsewhere ? [d.elsewhere] : []) }, true);
}
function setKind(k) {
  kind = k;
  document.querySelectorAll('input[name=kind]').forEach(r => { r.checked = r.value === k; });
  document.querySelectorAll('[data-word]').forEach(l => { l.firstChild.textContent = l.dataset[k] + (l.querySelector('.opt') ? ' ' : ''); });
  document.querySelectorAll('[data-only=word]').forEach(x => { x.hidden = k !== 'word'; });
  $('w-in').placeholder = k === 'word' ? 'e.g. choj' : 'e.g. hue ke choj hazaar';
  $('w-in').classList.toggle('long', k === 'saying');
  preview();
}
document.querySelectorAll('input[name=kind]').forEach(r => r.addEventListener('change', () => setKind(r.value)));

function check(s) {
  const d = data();
  if (s === 0 && !d.word) return kind === 'word' ? 'Type the word first. English letters are fine.' : 'Type the saying first. English letters are fine.';
  if (s === 1 && !d.meaning && !d.standard) return 'Tell us what it means, in a few words.';
  if (s === 3 && d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return 'That email doesn\'t look right. You can leave it blank.';
  if (s === 3 && !$('ok').checked) return 'Please tick the box so we can share it.';
  return '';
}
function go(s) {
  step = s; reached = Math.max(reached, s);
  document.querySelectorAll('.step').forEach(f => { f.hidden = +f.dataset.step !== s; });
  document.querySelectorAll('#steps li').forEach((li, i) => { li.className = i === s ? 'on' : i <= reached ? 'past' : ''; });
  $('back').style.visibility = s ? 'visible' : 'hidden';
  $('next').textContent = s === 3 ? `Send the ${kind}` : 'Next';
  $('err').textContent = '';
  if (s === 2) buildMap();
  const f = document.querySelector(`.step[data-step="${s}"]`).querySelector('input:not([type=radio]):not(.hp), textarea');
  if (f && matchMedia('(min-width: 821px)').matches) f.focus({ preventScroll: true });
}
$('steps').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const t = +b.dataset.go;
  if (t > reached) return;
  if (t > step) for (let s = step; s < t; s++) { const m = check(s); if (m) { go(s); $('err').textContent = m; return; } }
  go(t);
});
$('back').onclick = () => go(Math.max(0, step - 1));
$('next').onclick = () => {
  const m = check(step);
  if (m) { $('err').textContent = m; return; }
  if (step < 3) go(step + 1); else send();
};
$('form').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); $('next').click(); } });

function visitor() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem('visitor') || 'null'); } catch (e) {}
  if (!v) { v = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now(); try { localStorage.setItem('visitor', JSON.stringify(v)); } catch (e) {} }
  return v;
}
function send() {
  if (sending) return;
  sending = true; $('next').disabled = true; $('next').textContent = 'Sending…';
  const body = { ...data(), consent: true, website: $('hp').value, visitor: visitor() };
  fetch(API + '/words', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(r => r.json().then(j => ({ ok: r.ok, j })))
    .then(({ ok, j }) => {
      if (!ok) throw new Error(j.error || 'Something went wrong.');
      store('kb-name', body.name); store('kb-email', body.email);
      $('done-msg').innerHTML = `<b lang="hi">${esc(body.word)}</b> is with us for a quick check. It will appear here once it's approved.`;
      $('form').hidden = true; $('done').hidden = false; $('done').scrollIntoView({ behavior: 'smooth', block: 'center' });
    })
    .catch(err => { $('err').textContent = err.message === 'Failed to fetch' ? 'We couldn\'t reach the server. Check your connection and try again; nothing you typed is lost.' : err.message; })
    .finally(() => { sending = false; $('next').disabled = false; if (step === 3) $('next').textContent = `Send the ${kind}`; });
}
function reset(prefill) {
  ['w-in', 'w-dv', 's-in', 's-dv', 'e-in', 'e-dv', 'm-in', 'x-in', 'else-in'].forEach(id => { $(id).value = ''; delete $(id).dataset.touched; });
  picked.clear(); document.querySelectorAll('.pk.on').forEach(p => p.classList.remove('on')); pickedChips();
  $('ok').checked = false; reached = 0;
  if (prefill) { $('w-in').value = prefill; }
  [W, STD, EX].forEach(p => p.sync());
}
function openForm(k, prefill) {
  $('add').hidden = false; $('add-cta').hidden = true; $('form').hidden = false; $('done').hidden = true;
  reset(prefill); setKind(k); go(0);
  $('add').scrollIntoView({ behavior: 'smooth', block: 'start' });
  setTimeout(() => $('w-in').focus({ preventScroll: true }), 350);
}
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openForm(b.dataset.open)));
$('again').onclick = () => openForm(kind);
$('close').onclick = () => { $('add').hidden = true; $('add-cta').hidden = false; $('q').value = ''; render(); $('dict').scrollIntoView({ behavior: 'smooth' }); };
$('n-in').value = store('kb-name') || ''; $('em-in').value = store('kb-email') || '';
if (params.get('add')) openForm(params.get('add') === 'saying' ? 'saying' : 'word');

// ───────────── district picker ─────────────
let mapBuilt = false;
const CITIES = [['Saharanpur', 77.55, 29.97], ['Delhi', 77.21, 28.63], ['Meerut', 77.71, 28.98], ['Dehradun', 78.03, 30.32], ['Moradabad', 78.78, 28.84]];
function pickedChips() {
  $('picked').innerHTML = [...picked].map(n => `<button type="button" class="chip pick" data-n="${esc(n)}" aria-label="Remove ${esc(n)}">${esc(n)} <span aria-hidden="true">×</span></button>`).join('');
}
$('picked').addEventListener('click', e => {
  const b = e.target.closest('.pick'); if (!b) return;
  picked.delete(b.dataset.n); document.querySelector(`.pk[aria-label="${CSS.escape(b.dataset.n)}"]`)?.classList.remove('on');
  document.querySelector(`.pk[aria-label="${CSS.escape(b.dataset.n)}"]`)?.setAttribute('aria-checked', 'false');
  pickedChips(); preview();
});
function buildMap() {
  if (mapBuilt) return; mapBuilt = true;
  fetch('../data/map.json').then(r => r.json()).then(M => {
    const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
    const [lon0, lat0, lon1, lat1] = M.bbox, kx = Math.cos(((lat0 + lat1) / 2) * Math.PI / 180), s = M.w / ((lon1 - lon0) * kx);
    const P = (lon, lat) => [(lon - lon0) * kx * s, (lat1 - lat) * s];
    const svg = el('svg', { viewBox: `0 0 ${M.w} ${M.h}`, role: 'group', 'aria-label': 'Districts where Khadi Boli is spoken. Tap to choose.' });
    const gB = el('g', {}, svg), gK = el('g', {}, svg), gS = el('g', {}, svg), gL = el('g', {}, svg);
    const name = $('pick-name');
    for (const d of M.districts) {
      if (!d.status) { el('path', { d: d.d, class: 'd' }, gB); continue; }
      if (d.d_k) el('path', { d: d.d, class: 'd' }, gB);
      const p = el('path', { d: d.d_k || d.d, class: 'pk', tabindex: 0, role: 'checkbox', 'aria-checked': 'false', 'aria-label': d.name }, gK);
      const toggle = () => {
        const on = !picked.has(d.name);
        on ? picked.add(d.name) : picked.delete(d.name);
        p.classList.toggle('on', on); p.setAttribute('aria-checked', on); if (on) gK.appendChild(p);
        name.innerHTML = `<span lang="hi">${d.hi}</span> ${esc(d.name)} ${on ? '<i>added</i>' : '<i>removed</i>'}`;
        pickedChips(); preview();
      };
      p.addEventListener('click', toggle);
      p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      const hover = () => { name.innerHTML = `<span lang="hi">${d.hi}</span> ${esc(d.name)}${picked.has(d.name) ? ' <i>chosen</i>' : ''}`; };
      p.addEventListener('mouseenter', hover); p.addEventListener('focus', hover);
    }
    for (const st of M.states) el('path', { d: st.d, class: 'state' }, gS);
    for (const [n, lon, lat] of CITIES) {
      const [x, y] = P(lon, lat);
      el('circle', { cx: x, cy: y, r: 6, class: 'pc' }, gL);
      el('text', { x: x + 10, y: y + 7, class: 'pt' }, gL).textContent = n;
    }
    $('pick-map').prepend(svg);
    const b = gK.getBBox(), pad = 14;
    svg.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${b.width + pad * 2} ${b.height + pad * 2}`);
  });
}
