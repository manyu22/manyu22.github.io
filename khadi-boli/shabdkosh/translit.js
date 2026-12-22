// Loose roman → Devanagari, tuned for how people type Hindi in chats ("roti", "bhot", "mhaare").
// Capital T, D, N, R, Sh give the retroflex letters (ट ड ण ड़ ष). It's a first guess the user can fix.
(function () {
  const CONS = [
    ['chh', 'छ'], ['Rh', 'ढ़'], ['Th', 'ठ'], ['Dh', 'ढ'], ['Sh', 'ष'],
    ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'],
    ['T', 'ट'], ['D', 'ड'], ['N', 'ण'], ['R', 'ड़'],
    ['k', 'क'], ['g', 'ग'], ['c', 'च'], ['j', 'ज'], ['t', 'त'], ['d', 'द'], ['n', 'न'], ['p', 'प'], ['f', 'फ़'], ['b', 'ब'],
    ['m', 'म'], ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'], ['h', 'ह'], ['z', 'ज़'], ['q', 'क़'], ['x', 'क्स'],
  ];
  // [roman, independent, matra]
  const VOW = [
    ['aa', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ee', 'ई', 'ी'], ['ii', 'ई', 'ी'], ['oo', 'ऊ', 'ू'], ['uu', 'ऊ', 'ू'],
    ['A', 'आ', 'ा'], ['I', 'ई', 'ी'], ['U', 'ऊ', 'ू'],
    ['a', 'अ', ''], ['i', 'इ', 'ि'], ['u', 'उ', 'ु'], ['e', 'ए', 'े'], ['o', 'ओ', 'ो'],
  ];
  const LONG = new Set(['aa', 'ai', 'au', 'ee', 'ii', 'oo', 'uu', 'A', 'I', 'U', 'e', 'o']);
  const match = (s, i, list) => {
    for (const x of list) {
      const k = x[0], cs = /[A-Z]/.test(k);
      const seg = s.substr(i, k.length);
      if (cs ? seg === k : seg.toLowerCase() === k) return x;
    }
    return null;
  };
  const isVowelAt = (s, i) => !!match(s, i, VOW);

  function word(s) {
    let out = '', i = 0, prevC = false, prevV = null;
    while (i < s.length) {
      const v = match(s, i, VOW);
      if (v) {
        const end = i + v[0].length >= s.length;
        if (prevC) {
          let m = v[2];
          if (end && v[0] === 'a' && out.length > 1) m = 'ा';   // "kutta" → कुत्ता
          if (end && v[0] === 'i') m = 'ी';                      // "roti" → रोटी
          out += m;
        } else out += v[1];
        prevC = false; prevV = v[0]; i += v[0].length; continue;
      }
      const c = match(s, i, CONS);
      if (c) {
        const nxt = i + c[0].length;
        // n after a vowel and before another consonant, or at the end after a long vowel, is a nasal: हिंदी, रातों
        if (c[0] === 'n' && prevV && !prevC) {
          const atEnd = nxt >= s.length, nc = !atEnd && !isVowelAt(s, nxt) && match(s, nxt, CONS);
          if ((nc && !['n', 'y', 'h', 'r', 'l'].includes(nc[0].toLowerCase())) || (atEnd && LONG.has(prevV))) {
            out += 'ं'; i = nxt; prevV = null; continue;
          }
        }
        if (prevC) out += '्';
        out += c[1]; prevC = true; prevV = null; i = nxt; continue;
      }
      out += s[i]; prevC = false; prevV = null; i++;
    }
    return out;
  }
  const hasLatin = s => /[A-Za-z]/.test(s);
  window.toDeva = s => s.replace(/[A-Za-z]+/g, word);
  window.hasLatin = hasLatin;
  window.hasDeva = s => /[ऀ-ॿ]/.test(s);
  // A rough consonant skeleton for fuzzy search: रोट्टी, रोटी and "roti" all become रत.
  const RETRO = { 'ट': 'त', 'ठ': 'थ', 'ड': 'द', 'ढ': 'ध', 'ण': 'न', 'ष': 'श', 'ड़': 'द', 'ढ़': 'ध' };
  window.skeleton = s => {
    let d = (hasLatin(s) ? window.toDeva(s) : s).normalize('NFC');
    d = d.replace(/ड़/g, 'द').replace(/ढ़/g, 'ध').replace(/[़]/g, '');
    d = d.replace(/[ऀ-ःा-्॑-ॗ\s.,!?।:;'"-]/g, '');
    d = d.replace(/[अआइईउऊएऐओऔ]/g, (m, off) => (off === 0 ? 'अ' : ''));
    d = [...d].map(ch => RETRO[ch] || ch).join('');
    return d.replace(/(.)\1+/g, '$1');
  };
})();
