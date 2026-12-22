// Muhavare and Idioms — sayings with a standard-Hindi toggle.
// Each saying is a list of tokens: a plain string is the same in both; [khadi, standard, feature] changes.
const F = {
  dbl: ['Doubled consonants', 'Khadi Boli doubles the consonant after a short stressed vowel: रोटी becomes रोट्टी.'],
  tai: ['तै for से', 'तै is "from" or "than", where standard Hindi says से.'],
  ar: ['अर for और', 'अर is "and", standard और.'],
  ai: ['करै for करता है', 'The habitual verb ends in ै: करै for करता है, आवैं for आते हैं.'],
  ve: ['आवे for आता है', 'Verbs ending in -वे: आवे for आता है, कहवे for कहे, पीवे for पीता है.'],
  ni: ['नी for नहीं', 'नी is "not", standard नहीं.'],
  word: ['Its own words', 'Words of its own, or older forms of familiar ones.'],
};
const S = [
  { src: 'family', kind: 'Saying', rom: 'Hue ke choj hazaar',
    t: ['हुए के ', ['चोज', 'नखरे', 'word'], ' हज़ार'],
    lit: 'Those who have arrived have a thousand fusses.',
    mean: 'Once people are comfortable or well off, they start making demands over simple things: "I won\'t eat this", "I don\'t wear that".',
    note: 'चोज means fussiness or airs, what standard Hindi calls नखरे.' },
  { src: 'family', kind: 'Proverb', rom: 'Kheti khasam seti',
    t: ['खेती ', ['खसम', 'मालिक', 'word'], ' ', ['सेती', 'से', 'word']],
    lit: 'Farming goes with the master.',
    mean: 'Fields prosper only when the owner works and watches over them himself. Leave them to hired hands and they suffer.',
    note: 'खसम is the owner or master (it can also mean husband). सेती is an old form of से that you also find in medieval Hindi verse.',
    hist: 'Fallon recorded it around Delhi in the 1870s as <i>Khet khasam seti</i>, "Husbandry depends on the master", and matched it with the English saying "The master\'s eye makes the mare fat."' },
  { src: 'family', kind: 'Proverb', rom: 'Bighe bhar ki milki, raaton maare kilki',
    t: ['बीघे भर की ', ['मिलकी', 'मिल्कियत', 'word'], ', रातों मारे ', ['किलकी', 'किलकारी', 'word']],
    lit: 'An estate of one bigha, and whooping all night.',
    mean: 'A tiny holding but a huge racket: someone who makes a great show over something small, like a farmer with one small plot shouting all night to scare animals off as if guarding a vast estate.',
    note: 'मिलकी is landed property, an estate (standard मिल्कियत), and it rhymes with किलकी. बीघा is a local land measure whose size varies from place to place. किलकी is a loud whoop, the cry farmers raise at night to drive animals out of the crop.' },
  { src: 'family', kind: 'Idiom', rom: 'Maka maan ja',
    t: [['मका', 'मैं कहता हूँ', 'word'], ' ', ['माण', 'मान', 'word'], ' जा'],
    lit: 'I\'m telling you, give in.',
    mean: 'A firm nudge to someone digging their heels in: I\'m telling you, agree now and stop being stubborn. In standard Hindi you\'d say "मैं कह रहा हूँ, मान जा, ज़िद मत कर".',
    note: 'मका squeezes "मैं कहूँ", I tell you, into one word. माण जा is मान जा, give in or agree, said with the retroflex ण that Khadi Boli often uses where Hindi has न.' },
  { src: 'film', url: 'https://www.youtube.com/watch?v=oclQpYNsa-o&t=356s', kind: 'Idiom', rom: 'Naas ki jad',
    t: [['नास', 'नाश', 'word'], ' की जड़'],
    lit: 'The root of ruin.',
    mean: 'A troublemaker who brings grief on the whole family, usually said of a son who keeps landing everyone in it.',
    hist: 'In the film a mother sighs: <span lang="hi">"ऐसी नास की जड़ पैदा हो रही म्हारे घर में।"</span>' },
  { src: 'film', url: 'https://www.youtube.com/watch?v=oclQpYNsa-o&t=1374s', kind: 'Idiom', rom: 'Kuchh kahve to khaane ko aave',
    t: ['कुछ ', ['कहवे', 'कहो', 've'], ' तो खाने को ', ['आवे', 'आता है', 've'], ''],
    lit: 'Say anything and he comes to eat you.',
    mean: 'Someone so short-tempered that the smallest remark makes them snap at you.',
    hist: 'In the film it is said of the hero: <span lang="hi">"सारे दिन गांव में उल्टे सुल्टे काम करे, कुछ कहवे तो खाने को आवे।"</span>' },
  { src: 'kbs', kind: 'Proverb', rom: 'Buzurgon ka kaha ar aanvle ka khaaya der tai svaad diya karai',
    t: ['बुजुर्गों का कहा ', ['अर', 'और', 'ar'], ' आंवले का खाया देर ', ['तै', 'से', 'tai'], ' स्वाद ', ['दिया करै', 'देता है', 'ai'], '।'],
    lit: 'What elders say and the amla you eat taste good only later.',
    mean: 'Advice from elders, like amla, seems sour at first. You feel its worth afterwards.' },
  { src: 'kbs', kind: 'Proverb', rom: 'Gareeb ki joru sab ki bhaabbi, ar ameer ki joru sab ki daaddi',
    t: ['गरीब की जोरू सब की ', ['भाब्बी', 'भाभी', 'dbl'], ', ', ['अर', 'और', 'ar'], ' अमीर की जोरू सब की ', ['दाद्दी', 'दादी', 'dbl'], '।'],
    lit: 'A poor man\'s wife is everyone\'s sister-in-law; a rich man\'s wife is everyone\'s grandmother.',
    mean: 'People take liberties with the poor and show respect to the rich.',
    hist: 'Fallon recorded the first half around Delhi in the 1870s, in an eastern form: <i>Abra ki joru sab ki bhaujai</i>.' },
  { src: 'kbs', kind: 'Proverb', rom: 'Su-su karne tai badhiya hai sudda susri keh do',
    t: ['सु-सु करने ', ['तै', 'से', 'tai'], ' बढ़िया है ', ['सुद्दा', 'सीधा', 'dbl'], ' सुसरी कह दो।'],
    lit: 'Better than stammering "su-su", just say "susri" straight out.',
    mean: 'If you mean it, say it plainly. A fitting motto for a dialect known for being blunt.' },
  { src: 'kbs', kind: 'Proverb', rom: 'Teen cheez kadhi adhoori ni chhodni: aag, karaj, ar maraj',
    t: ['तीन चीज़ ', ['कधी', 'कभी', 'word'], ' अधूरी ', ['नी', 'नहीं', 'ni'], ' छोडनी: आग, ', ['करज', 'क़र्ज़', 'word'], ', ', ['अर', 'और', 'ar'], ' ', ['मरज', 'मर्ज़', 'word'], '।'],
    lit: 'Never leave three things half done: a fire, a debt and an illness.',
    mean: 'Each of them comes back if you leave a little of it behind.' },
  { src: 'kbs', kind: 'Proverb', rom: 'Ghar tai baahar do cheez bhot kaam aavain: rotti jo kha li ar paisa jo jeb main',
    t: ['घर ', ['तै', 'से', 'tai'], ' बाहर दो चीज़ ', ['भोत', 'बहुत', 'word'], ' काम ', ['आवैं', 'आती हैं', 'ai'], ': ', ['रोट्टी', 'रोटी', 'dbl'], ' जो खा ली ', ['अर', 'और', 'ar'], ' पैसा जो जेब ', ['मैं', 'में', 'word'], '।'],
    lit: 'Away from home, two things are useful: the roti you\'ve eaten and the money in your pocket.',
    mean: 'Set out fed and with money on you. Nothing else can be counted on.' },
  { src: 'kbs', kind: 'Proverb', rom: 'Kaath ki haanddi choolhe pai bas ek bar hi chadha karai',
    t: ['काठ की ', ['हांड्डी', 'हांडी', 'dbl'], ' चूल्हे ', ['पै', 'पर', 'word'], ' बस एक ', ['बर', 'बार', 'word'], ' ही ', ['चढ़ा करै', 'चढ़ती है', 'ai'], '।'],
    lit: 'A wooden pot goes on the stove only once.',
    mean: 'A trick or a deceit works only once. After that, people know.' },
  { src: 'kbs', kind: 'Idiom', rom: 'Kisi ke pichhai kutte chhodna',
    t: ['किसी के ', ['पिच्छै', 'पीछे', 'dbl'], ' कुत्ते छोड़ना'],
    lit: 'To set the dogs on someone.',
    mean: 'To harass someone for no reason, usually out of jealousy.' },
];
const SRC = { family: 'From my family, Saharanpur', kbs: 'Khadi Boli Shabdkosh', film: 'Dhakad Chora (2004) · also said at home' };

const box = document.getElementById('sayings'), std = document.getElementById('std'), fl = document.getElementById('filters');
let only = null;
function render() {
  box.innerHTML = S.map((s, i) => {
    const feats = [...new Set(s.t.filter(Array.isArray).map(x => x[2]))];
    if (only && !feats.includes(only)) return '';
    const line = s.t.map(x => Array.isArray(x)
      ? `<span class="w${only && x[2] !== only ? '' : ' on'}" data-f="${x[2]}" title="${F[x[2]][0]}"><span class="k">${x[0]}</span><span class="s">${x[1]}</span></span>`
      : x).join('');
    const id = s.rom.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 4).join('-');
    return `<article id="${id}" class="say${s.src === 'family' ? ' fam' : ''}${s.src === 'film' ? ' film' : ''}">
      <div class="say-top"><span class="kind">${s.kind}</span>${s.url ? `<a class="src" href="${s.url}" target="_blank" rel="noopener">${SRC[s.src]} ↗</a>` : `<span class="src">${SRC[s.src]}</span>`}</div>
      <p class="line" lang="hi">${line}</p>
      <p class="rom">${s.rom}</p>
      <p class="lit">“${s.lit}”</p>
      <p class="mean">${s.mean}</p>
      ${s.note ? `<p class="aside">${s.note}</p>` : ''}${s.hist ? `<p class="aside hist">${s.hist}</p>` : ''}
      <div class="chips">${feats.map(f => `<span class="chip">${F[f][0]}</span>`).join('')}</div>
    </article>`;
  }).join('');
}
fl.innerHTML = `<button type="button" class="f on" data-f="">All</button>` +
  Object.entries(F).map(([k, [n]]) => `<button type="button" class="f" data-f="${k}">${n}</button>`).join('');
fl.addEventListener('click', e => {
  const b = e.target.closest('.f'); if (!b) return;
  only = b.dataset.f || null; fl.querySelectorAll('.f').forEach(x => x.classList.toggle('on', x === b));
  render(); explain();
});
function explain() {
  let p = document.getElementById('fexp');
  if (!p) { p = document.createElement('p'); p.id = 'fexp'; p.className = 'fexp'; fl.after(p); }
  p.innerHTML = only ? F[only][1] : ''; p.hidden = !only;
}
std.addEventListener('change', () => document.body.classList.toggle('std', std.checked));
render();
if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ block: 'center' }), 50);
