/* Chapters 5–8: logic gates → adder → memory → CPU */
(function () {
  'use strict';
  const { chapter } = STT;

  /* Gate symbol in local coords: inputs at y=40 & y=80 (or 60 for NOT), output at (outX, 60). */
  function gateBody(s, type) {
    const g = s('g', { class: 'gate-body' });
    let outX;
    if (type === 'NOT') {
      g.append(s('path', { d: 'M55 25 L135 60 L55 95 Z' }), s('circle', { cx: 142, cy: 60, r: 7 }));
      outX = 149;
    } else if (type === 'AND' || type === 'NAND') {
      g.append(s('path', { d: 'M50 20 H100 A40 40 0 0 1 100 100 H50 Z' }));
      outX = 140;
      if (type === 'NAND') { g.append(s('circle', { cx: 147, cy: 60, r: 7 })); outX = 154; }
    } else {
      g.append(s('path', { d: 'M45 20 Q95 20 150 60 Q95 100 45 100 Q68 60 45 20 Z' }));
      outX = 150;
      if (type === 'XOR') g.append(s('path', { d: 'M33 20 Q56 60 33 100', class: 'nofill' }));
      if (type === 'NOR') { g.append(s('circle', { cx: 157, cy: 60, r: 7 })); outX = 164; }
    }
    return { g, outX };
  }

  /* ═════════ 5. Logic gates ═════════ */
  const GATES = {
    NOT: { n: 1, f: a => !a, expr: 'Y = NOT A', tr: '2', kid: 'NOT flips it: ON becomes OFF, and OFF becomes ON.' },
    AND: { n: 2, f: (a, b) => a && b, expr: 'Y = A AND B', tr: '6', kid: 'AND: the light is ON only when A <b>and</b> B are both ON. Like a door with two locks.' },
    OR: { n: 2, f: (a, b) => a || b, expr: 'Y = A OR B', tr: '6', kid: 'OR: the light is ON when A <b>or</b> B (or both) are ON. Like a room with two doors.' },
    NAND: { n: 2, f: (a, b) => !(a && b), expr: 'Y = NOT (A AND B)', tr: '4' },
    NOR: { n: 2, f: (a, b) => !(a || b), expr: 'Y = NOT (A OR B)', tr: '4' },
    XOR: { n: 2, f: (a, b) => a !== b, expr: 'Y = A XOR B (exactly one)', tr: '8–12' },
  };
  chapter({
    id: 'gates', short: 'Logic gates', kid: 'Gates', sil: 'chip',
    text: {
      explorer: {
        title: 'Switches that decide',
        sil: 'Tap A and B. When does the light turn on?',
        body: [
          'One switch on its own isn\'t very clever. But connect a few transistors together and they can make <b>decisions</b>!',
          '<b>AND</b>: the light turns on only if A <i>and</i> B are both on.',
          '<b>OR</b>: the light turns on if A <i>or</i> B is on, or both.',
          '<b>NOT</b>: flips everything. On becomes off, and off becomes on.',
          'These are called <b>logic gates</b>. Every computer is built from millions and millions of them.',
        ],
        try: 'Pick a gate, then tap A and B to switch them on and off.',
      },
      deep: {
        title: 'Logic gates',
        sil: 'Every gate here is just a handful of transistors. NAND alone can build all the others.',
        body: [
          'Let 1 = high voltage and 0 = low voltage, and transistor circuits compute <b>Boolean functions</b>. A CMOS inverter (NOT) is one p-MOSFET above one n-MOSFET. A high input turns the n-device on and pulls the output low. A low input does the reverse.',
          'Put two n-MOSFETs in series (with two p-MOSFETs in parallel above them) and you have <b>NAND</b>: the output is low only if A and B are both high. Swap series and parallel and you get <b>NOR</b>.',
          'NAND is <b>functionally complete</b>: any Boolean function, and therefore any digital computer, can be built from NAND gates alone.',
          'From here on we stop thinking about electrons and think only in 1s and 0s. That is the first big <b>abstraction</b> in our story.',
        ],
        facts: [
          'Transistors per CMOS gate: NOT 2 · NAND/NOR 4 · AND/OR 6 · XOR ≈ 8–12.',
          'A gate in a modern chip switches in a few picoseconds (trillionths of a second).',
        ],
      },
    },
    mount(stage, api) {
      const { h, s } = api;
      const { viz, controls } = api.layout();
      viz.classList.add('split');
      let type = 'AND', A = false, B = true;
      const box = h('div', { class: 'svgbox' });
      const side = h('div', { class: 'side' });
      const explain = h('p', { class: 'caption-html' });
      const wrap = h('div', { style: { flex: '1 1 340px', maxWidth: '560px' } }, box, explain);
      viz.append(wrap, side);

      function draw() {
        const G = GATES[type];
        const y = G.f(A, B);
        const svg = s('svg', { viewBox: '0 0 380 200', role: 'img', 'aria-label': `${type} gate` });
        const gx = 120, gy = 40;
        const { g, outX } = gateBody(s, type);
        const inputs = G.n === 1 ? [['A', A, 100]] : [['A', A, 80], ['B', B, 120]];
        inputs.forEach(([, v, yy]) => svg.append(s('path', { d: `M50 ${yy} H${gx + 62}`, class: 'wire' + (v ? ' on' : '') })));
        svg.append(s('path', { d: `M${gx + outX} 100 H322`, class: 'wire' + (y ? ' hot' : '') }));
        g.setAttribute('transform', `translate(${gx} ${gy})`);
        svg.append(g);
        inputs.forEach(([name, v, yy]) => {
          const n = s('g', { class: 'node click' + (v ? ' on' : ''), tabindex: 0, role: 'button', 'aria-label': `Input ${name} is ${v ? 'on' : 'off'}` },
            s('circle', { cx: 34, cy: yy, r: 18 }), s('text', { x: 34, y: yy, 'font-size': 15 }, name));
          const flip = () => { if (name === 'A') A = !A; else B = !B; draw(); };
          n.addEventListener('click', flip);
          n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
          svg.append(n);
        });
        svg.append(s('circle', { cx: 346, cy: 100, r: 22, class: 'lamp-svg' + (y ? ' on' : '') }));
        svg.append(s('text', { x: 346, y: 140, class: 'tiny' }, y ? (api.young ? 'ON' : '1') : (api.young ? 'OFF' : '0')));
        svg.append(s('text', { x: gx + 90, y: 176, class: 'lbl' }, type));
        box.innerHTML = ''; box.append(svg);

        explain.innerHTML = api.young ? G.kid : `<span class="eq">${G.expr}</span> · ${G.tr} transistors`;

        const rows = G.n === 1 ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]];
        const sym = v => (api.young ? (v ? '💡' : '·') : (v ? '1' : '0'));
        const table = h('table', { class: 'truth' },
          h('thead', {}, h('tr', {}, h('th', {}, 'A'), G.n === 2 ? h('th', {}, 'B') : null, h('th', {}, api.young ? 'LIGHT' : 'Y'))),
          h('tbody', {}, rows.map(r => {
            const out = G.n === 1 ? G.f(!!r[0]) : G.f(!!r[0], !!r[1]);
            const cur = r[0] === +A && (G.n === 1 || r[1] === +B);
            return h('tr', { class: cur ? 'cur' : '' }, r.map(v => h('td', {}, api.young ? (v ? 'on' : 'off') : String(v))),
              h('td', { class: out ? 'y1' : '' }, sym(out)));
          })));
        side.innerHTML = ''; side.append(table);
        aBtn.set(A); bBtn.set(B); bBtn.hidden = G.n === 1;
        return y;
      }

      const types = api.young ? ['AND', 'OR', 'NOT'] : ['NOT', 'AND', 'OR', 'NAND', 'NOR', 'XOR'];
      const aBtn = api.toggle(v => `A: ${v ? 'ON' : 'OFF'}`, A, v => { A = v; react(); });
      const bBtn = api.toggle(v => `B: ${v ? 'ON' : 'OFF'}`, B, v => { B = v; react(); });
      function react() {
        const y = draw();
        if (api.young && type === 'AND' && A && B) api.say('Both switches are on, so the AND light turns on! 🎉');
        else if (api.young && type === 'OR' && y) api.say('At least one switch is on, so OR says YES!');
        else if (api.young && type === 'NOT') api.say(A ? 'A is on… so NOT makes the light OFF. Opposite day!' : 'A is off… so NOT makes the light ON!');
      }
      controls.append(api.seg(types.map(t => ({ value: t, label: t })), type, v => { type = v; draw(); }, 'Gate type'), aBtn, bBtn);
      draw();
    },
  });

  /* ═════════ 6. Adder ═════════ */
  chapter({
    id: 'adder', short: 'Adder', kid: 'Counting', sil: 'chip',
    text: {
      explorer: {
        title: 'Counting with lights',
        sil: 'Tap the lights to make numbers. I\'ll add them for you!',
        body: [
          'Computers count using only two signs: <b>0</b> (light off) and <b>1</b> (light on). That\'s called <b>binary</b>.',
          'Each light has a value: 8, 4, 2 and 1. Add up the lights that are on to get the number. <b>0101</b> means 4 + 1 = <b>5</b>!',
          'Wire some gates together and you get an <b>adder</b>, a little machine that adds numbers. When a column gets too full, it <b>carries the one</b> to the next column, just like you do at school.',
        ],
        try: 'Make 3 on the top row and 5 on the bottom row. What do you get?',
      },
      deep: {
        title: 'Binary arithmetic in hardware',
        sil: 'Change a bit and watch the carry ripple from right to left.',
        body: [
          'In binary each position is a power of two. With 4 bits you can count from 0 to 15. With 64 bits you can count past 18 quintillion.',
          'A <b>half adder</b> adds two bits: sum = A XOR B, carry = A AND B. A <b>full adder</b> also takes a carry-in: <span class="eq">S = A ⊕ B ⊕ Cᵢₙ</span> <span class="eq">Cₒᵤₜ = AB + Cᵢₙ(A ⊕ B)</span>',
          'Chain full adders so that each carry-out feeds the next carry-in, and you have a <b>ripple-carry adder</b>. Real CPUs use faster designs (carry-lookahead) that work out the carries in parallel, but the logic is the same.',
          'Subtraction is addition with two\'s complement, multiplication is shifts and adds, and division is repeated subtraction. Arithmetic is just more gates.',
        ],
        facts: [
          'One full adder ≈ 28 transistors (classic CMOS design).',
          'A modern 64-bit adder finishes in well under a nanosecond.',
        ],
      },
    },
    mount(stage, api) {
      const { h } = api;
      const { viz, controls } = api.layout();
      viz.classList.add('scroll', 'center');
      let A = [0, 0, 1, 1], B = [0, 1, 0, 1];
      const val = bits => bits.reduce((v, b) => v * 2 + b, 0);
      const grid = h('div', { class: 'adder' });
      const places = [16, 8, 4, 2, 1];
      grid.append(h('div'), ...places.map(p => h('div', { class: 'place' }, String(p))), h('div'));

      const mkRow = (label, bits) => {
        const btns = bits.map((b, i) => {
          const el = h('button', { class: 'bit', type: 'button', 'aria-pressed': String(!!b), 'aria-label': `${label} bit worth ${places[i + 1]}` }, String(b));
          el.addEventListener('click', () => { bits[i] = bits[i] ? 0 : 1; el.setAttribute('aria-pressed', String(!!bits[i])); el.textContent = bits[i]; compute(); });
          return el;
        });
        const v = h('div', { class: 'val' });
        grid.append(h('div', { class: 'rowlabel' }, label), h('div'), ...btns, v);
        return { btns, v };
      };
      const rA = mkRow('A', A), rB = mkRow('B', B);
      const fas = [0, 1, 2, 3].map(() => {
        const carry = h('span', { class: 'carry', title: 'carry' }, '0');
        const fa = h('div', { class: 'fa' }, api.pick('+', 'FA'), carry);
        fa.carry = carry; return fa;
      });
      grid.append(h('div', { class: 'rowlabel' }, api.pick('add', 'adders')), h('div'), ...fas, h('div'));
      const lamps = places.map(() => h('div', { class: 'lamp' }, '0'));
      const sumV = h('div', { class: 'val' });
      grid.append(h('div', { class: 'rowlabel' }, api.pick('answer', 'sum')), ...lamps, sumV);

      const dots = h('div', { class: 'dotsum', 'aria-hidden': 'true' });
      const content = h('div', {}, grid, api.young ? dots : null);
      viz.append(content);

      let timers = [];
      const clear = () => { timers.forEach(clearTimeout); timers = []; };
      api.onCleanup(clear);

      function compute() {
        clear();
        const a = val(A), b = val(B);
        rA.v.textContent = '= ' + a; rB.v.textContent = '= ' + b;
        const sums = [0, 0, 0, 0, 0], carries = [0, 0, 0, 0];
        let c = 0;
        for (let i = 3; i >= 0; i--) {
          const x = A[i], y = B[i];
          sums[i + 1] = x ^ y ^ c;
          c = (x & y) | (c & (x ^ y));
          carries[i] = c;
        }
        sums[0] = c;
        lamps.forEach(l => { l.classList.add('pending'); l.classList.remove('on'); l.textContent = '?'; });
        fas.forEach(f => { f.classList.remove('active'); f.carry.classList.remove('on'); f.carry.textContent = '0'; });
        sumV.textContent = '';
        const stepMs = api.reduced ? 0 : 340;
        for (let k = 0; k < 4; k++) {
          const i = 3 - k;
          timers.push(setTimeout(() => {
            fas.forEach(f => f.classList.remove('active'));
            fas[i].classList.add('active');
            const L = lamps[i + 1];
            L.classList.remove('pending'); L.classList.toggle('on', !!sums[i + 1]); L.textContent = sums[i + 1];
            fas[i].carry.classList.toggle('on', !!carries[i]); fas[i].carry.textContent = carries[i];
            if (k === 3) {
              lamps[0].classList.remove('pending'); lamps[0].classList.toggle('on', !!sums[0]); lamps[0].textContent = sums[0];
              sumV.textContent = '= ' + (a + b);
              timers.push(setTimeout(() => fas[i].classList.remove('active'), 400));
              const anyCarry = carries.some(Boolean);
              if (api.young) api.say(`${a} + ${b} = <b>${a + b}</b>!` + (anyCarry ? ' See the orange dot? That\'s the adder <b>carrying the one</b>.' : ''));
              else api.say(`${A.join('')} + ${B.join('')} = <b>${sums.join('')}</b> (${a} + ${b} = ${a + b}).` + (anyCarry ? ' Carries rippled through ' + carries.filter(Boolean).length + ' stage(s).' : ' No carries this time.'));
            }
          }, k * stepMs + 60));
        }
        if (api.young) {
          const group = (n, cls) => h('span', { class: 'dotgroup' }, Array.from({ length: n }, () => h('i', { class: 'dot ' + cls })));
          dots.innerHTML = '';
          dots.append(group(a, 'a'), h('span', {}, '+'), group(b, 'b'), h('span', {}, '='), group(a + b, 's'), h('span', {}, String(a + b)));
        }
      }

      const setBits = (bits, n, row) => { for (let i = 0; i < 4; i++) { bits[i] = (n >> (3 - i)) & 1; row.btns[i].setAttribute('aria-pressed', String(!!bits[i])); row.btns[i].textContent = bits[i]; } };
      if (api.young) {
        controls.append(api.btn('3 + 5', () => { setBits(A, 3, rA); setBits(B, 5, rB); compute(); }),
          api.btn('7 + 7', () => { setBits(A, 7, rA); setBits(B, 7, rB); compute(); }),
          api.btn('Clear', () => { setBits(A, 0, rA); setBits(B, 0, rB); compute(); }));
      } else {
        controls.append(api.btn('🎲 Random', () => { setBits(A, Math.floor(Math.random() * 16), rA); setBits(B, Math.floor(Math.random() * 16), rB); compute(); }),
          api.btn('15 + 1 (carry everywhere)', () => { setBits(A, 15, rA); setBits(B, 1, rB); compute(); }),
          api.btn('15 + 15', () => { setBits(A, 15, rA); setBits(B, 15, rB); compute(); }));
      }
      compute();
    },
  });

  /* ═════════ 7. Memory ═════════ */
  chapter({
    id: 'memory', short: 'Memory', kid: 'Memory', sil: 'chip',
    text: {
      explorer: {
        title: 'A light that remembers',
        sil: 'Press SET, then let go. Do I still remember?',
        body: [
          'So far our gates forget everything the moment you let go of the switch. But a computer needs to <b>remember</b>!',
          'Here\'s the trick: connect two gates in a loop so each one feeds the other. Once the loop turns on, it keeps itself on, even after you let go!',
          'That\'s one <b>bit</b> of memory. Put 8 together and you can store a letter. Billions of them store your photos, games and songs.',
        ],
        try: 'Press and release SET, then RESET. Then use the 8 memory lights to spell S‑I‑L.',
      },
      deep: {
        title: 'Feedback = memory',
        sil: 'Two NOR gates feeding each other. That\'s how a bit stays put.',
        body: [
          '<i>Combinational</i> logic like the adder has no memory: its outputs depend only on its current inputs. To store something we add <b>feedback</b>.',
          'An <b>SR latch</b> connects two NOR gates in a loop. Pulse S (set) and Q becomes 1. Q then feeds back and holds itself at 1 after S returns to 0. Pulse R (reset) to clear it. While S = R = 0, the latch keeps its last value: one stored bit.',
          'Add a clock-controlled enable and you get a D latch. Pair two of those and you get a <b>flip-flop</b>, which captures its input only on a clock edge. Banks of flip-flops form <b>registers</b>, the CPU\'s fastest storage.',
          'Main memory uses denser tricks. <b>SRAM</b> stores a bit in 6 transistors (two inverters in a loop). <b>DRAM</b> stores it as charge on a tiny capacitor behind 1 transistor, and must be refreshed about every 64 ms because the charge leaks away.',
        ],
        facts: [
          '8 bits = 1 byte, enough for one ASCII character.',
          'A 16 GB laptop holds ≈ 137 billion bits of DRAM.',
        ],
      },
    },
    mount(stage, api) {
      const { h, s } = api;
      const { viz, controls } = api.layout();
      viz.classList.add('split');
      let S = 0, R = 0, Q = 0, Qb = 1, saidHold = false;
      const svg = s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'SR latch made of two NOR gates' });
      const box = h('div', { class: 'svgbox' }, svg);
      const add = (tag, attrs, txt) => svg.appendChild(s(tag, attrs, txt));
      const wR = add('path', { d: 'M76 50 H210', class: 'wire' });
      const wS = add('path', { d: 'M76 210 H210', class: 'wire' });
      const wQ = add('path', { d: 'M314 70 H392 M345 70 V110 H130 V170 H210', class: 'wire' });
      const wQb = add('path', { d: 'M314 190 H392 M330 190 V150 H115 V90 H210', class: 'wire' });
      const top = gateBody(s, 'NOR'), bot = gateBody(s, 'NOR');
      top.g.setAttribute('transform', 'translate(150 10)'); bot.g.setAttribute('transform', 'translate(150 130)');
      svg.append(top.g, bot.g);
      const lampQ = add('circle', { cx: 408, cy: 70, r: 16, class: 'lamp-svg' });
      const lampQb = add('circle', { cx: 408, cy: 190, r: 11, class: 'lamp-svg' });
      add('text', { x: 408, y: 104, class: 'lbl' }, api.pick('memory', 'Q'));
      add('text', { x: 408, y: 218, class: 'tiny' }, api.pick('opposite', 'Q̄'));
      const mkBtn = (label, y, set) => {
        const g = s('g', { class: 'btn-svg' }, s('rect', { x: 6, y: y - 17, width: 70, height: 34, rx: 17 }), s('text', { x: 41, y }, label));
        g.addEventListener('pointerdown', e => { e.preventDefault(); set(1); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => g.addEventListener(t, () => set(0)));
        svg.appendChild(g); return g;
      };
      const gR = mkBtn('RESET', 50, v => setR(v));
      const gS = mkBtn('SET', 210, v => setS(v));
      if (api.deep) { add('text', { x: 100, y: 40, class: 'tiny' }, 'R'); add('text', { x: 100, y: 200, class: 'tiny' }, 'S'); }
      const msg = h('p', { class: 'caption-html' });
      const left = h('div', { style: { flex: '1 1 340px', maxWidth: '560px' } }, box, msg);

      function settle() {
        for (let i = 0; i < 4; i++) { Q = +!(R || Qb); Qb = +!(S || Q); }
        wR.classList.toggle('on', !!R); wS.classList.toggle('on', !!S);
        wQ.classList.toggle('hot', !!Q); wQb.classList.toggle('on', !!Qb);
        lampQ.classList.toggle('on', !!Q); lampQb.classList.toggle('on', !!Qb);
        gR.classList.toggle('on', !!R); gS.classList.toggle('on', !!S);
        if (S && R) msg.innerHTML = api.pick('Pressing both at once confuses it! Let go of one.', 'S = R = 1 is the forbidden state: Q = Q̄ = 0.');
        else if (S) msg.innerHTML = api.pick('Setting… the memory light turns ON.', 'S = 1 forces Q = 1.');
        else if (R) msg.innerHTML = api.pick('Resetting… the memory light turns OFF.', 'R = 1 forces Q = 0.');
        else msg.innerHTML = api.pick(`Nobody is pressing anything, but the light remembers: <b>${Q ? 'ON' : 'OFF'}</b>.`, `S = R = 0: the latch <b>holds</b> Q = ${Q}.`);
        if (!S && !R && Q && !saidHold) { saidHold = true; api.say(api.pick('You let go… and I\'m still ON! The loop keeps me lit. I <b>remember</b>!', 'Inputs released, Q stays 1. The feedback loop is holding the state.')); }
      }
      function setS(v) { S = v; settle(); }
      function setR(v) { R = v; settle(); }

      /* one byte = 8 latches */
      const bits = [0, 1, 0, 1, 0, 0, 1, 1];
      const out = h('div', { class: 'byte-out' });
      const row = h('div', { class: 'byte-row' }, bits.map((b, i) => {
        const el = h('button', { class: 'bit', type: 'button', 'aria-pressed': String(!!b), 'aria-label': 'memory bit ' + (i + 1) }, String(b));
        el.addEventListener('click', () => { bits[i] ^= 1; paint(); });
        return h('div', {}, el, api.deep ? h('div', { class: 'placev' }, String(128 >> i)) : null);
      }));
      const btnEls = () => row.querySelectorAll('.bit');
      function paint() {
        btnEls().forEach((el, i) => { el.setAttribute('aria-pressed', String(!!bits[i])); el.textContent = bits[i]; });
        const n = bits.reduce((v, b) => v * 2 + b, 0);
        const ch = n >= 32 && n < 127 ? String.fromCharCode(n) : '·';
        out.innerHTML = api.pick(`Letter: <b>${ch}</b>`, `${n} → ASCII <b>${ch}</b>`);
      }
      const setChar = c => { const n = c.charCodeAt(0); for (let i = 0; i < 8; i++) bits[i] = (n >> (7 - i)) & 1; paint(); };
      const byte = h('div', { class: 'byte panel' }, h('h4', {}, api.pick('8 memory lights = 1 letter', 'One byte = 8 latches')), row, out,
        h('div', { class: 'byte-row' }, ['S', 'I', 'L'].map(c => api.btn(c, () => setChar(c)))));
      viz.append(left, byte);
      paint();

      controls.append(api.holdButton(api.pick('Hold SET', 'Hold S'), v => setS(v ? 1 : 0)), api.holdButton(api.pick('Hold RESET', 'Hold R'), v => setR(v ? 1 : 0)));
      settle();
    },
  });

  /* ═════════ 8. CPU ═════════ */
  const PROG_KID = [
    { op: 'LOAD', r: 'A', n: 3, kid: 'Put 3 in box A' },
    { op: 'LOAD', r: 'B', n: 5, kid: 'Put 5 in box B' },
    { op: 'ADD', r: 'A', r2: 'B', kid: 'Add box B into box A' },
    { op: 'OUT', r: 'A', kid: 'Show box A on the screen' },
    { op: 'HALT', kid: 'Stop. All done!' },
  ];
  const PROG_DEEP = [
    { op: 'LOAD', r: 'A', n: 0, kid: 'A ← 0 (running total)' },
    { op: 'LOAD', r: 'B', n: 6, kid: 'B ← 6' },
    { op: 'LOAD', r: 'C', n: 7, kid: 'C ← 7 (loop counter)' },
    { op: 'ADD', r: 'A', r2: 'B', kid: 'A ← A + B' },
    { op: 'DEC', r: 'C', kid: 'C ← C − 1' },
    { op: 'JNZ', r: 'C', n: 3, kid: 'if C ≠ 0 jump to 3' },
    { op: 'OUT', r: 'A', kid: 'print A' },
    { op: 'HALT', kid: 'stop' },
  ];
  const asm = i => i.op + (i.r ? ' ' + i.r : '') + (i.r2 ? ', ' + i.r2 : '') + (i.n != null ? ', ' + i.n : '');

  chapter({
    id: 'cpu', short: 'CPU', kid: 'The CPU', sil: 'chip',
    text: {
      explorer: {
        title: 'The thinking engine: the CPU',
        sil: 'Press TICK. Watch me follow the recipe one step at a time.',
        body: [
          'Now put it all together: adders to do maths, memory to remember, and a <b>clock</b> that ticks to keep everyone in step.',
          'We give it a <b>program</b>, a list of instructions like a recipe. The <b>CPU</b> (Central Processing Unit) reads one step, does it, then moves on to the next.',
          '<b>Fetch</b> (read the step) → <b>Decode</b> (understand it) → <b>Execute</b> (do it). Over and over, billions of times every second!',
        ],
        try: 'Press Tick to go one step at a time, or Run to watch it go by itself.',
      },
      deep: {
        title: 'A tiny CPU',
        sil: 'This program multiplies 6 × 7 using only ADD and a loop. Step through it.',
        body: [
          'A CPU runs the <b>fetch–decode–execute</b> cycle forever. The <b>program counter</b> (PC) holds the address of the next instruction. The CPU fetches that instruction from memory into the <b>instruction register</b> (IR), the control unit decodes it into control signals, and the <b>ALU</b> (our adders and gates) executes it on values held in <b>registers</b>.',
          '<b>Jump</b> instructions overwrite the PC, and that gives you loops and if-statements. A machine with arithmetic, memory and conditional jumps is <b>Turing-complete</b>: with enough time and memory it can compute anything any computer can.',
          'Real CPUs add pipelines (many instructions in flight at once), caches, branch prediction and multiple cores. At heart, they still fetch, decode and execute.',
        ],
        facts: [
          'Intel 4004 (1971), the first commercial microprocessor: 2,300 transistors running at 740 kHz.',
          'A modern core runs at ~3–5 GHz and completes several instructions per clock cycle.',
        ],
      },
    },
    mount(stage, api) {
      const { h } = api;
      const { viz, controls } = api.layout();
      viz.classList.add('scroll', 'center');
      const prog = api.young ? PROG_KID : PROG_DEEP;
      const regNames = api.young ? ['A', 'B'] : ['A', 'B', 'C'];
      let R, pc, ir, phase, out, halted, ticks, executed, running = false, acc = 0;
      const reset = () => { R = { A: 0, B: 0, C: 0 }; pc = 0; ir = null; phase = 0; out = []; halted = false; ticks = 0; executed = 0; };
      reset();

      const rows = prog.map((ins, i) => h('li', {}, h('span', { class: 'addr' }, String(i)), h('span', {}, api.young ? ins.kid : asm(ins)), api.deep ? h('span', { class: 'note' }, ins.kid) : null));
      const mem = h('div', { class: 'panel mem' }, h('h4', {}, api.pick('Program (the recipe)', 'Program memory')), h('ol', {}, rows));
      const unit = (k, v, cls) => { const vEl = h('div', { class: 'v' }, v); const u = h('div', { class: 'unit ' + (cls || '') }, h('div', { class: 'k' }, k), vEl); u.v = vEl; return u; };
      const clockDot = h('span', { class: 'clock-dot' });
      const uClock = unit(api.pick('Clock', 'Clock'), ''); uClock.v.prepend(clockDot); const clockTxt = h('span', {}, '0'); uClock.v.append(clockTxt);
      const uPC = unit(api.pick('Step number', 'PC'), '0');
      const phaseEls = ['Fetch', 'Decode', 'Execute'].map(p => h('span', {}, p));
      const uCtl = unit(api.pick('What I\'m doing', 'Control unit'), '', 'wide'); uCtl.v.innerHTML = ''; uCtl.v.append(h('div', { class: 'phases' }, phaseEls));
      const uIR = unit(api.pick('Current step', 'Instruction register'), '—', 'wide');
      const regEls = {};
      const uRegs = h('div', { class: 'unit wide' }, h('div', { class: 'k' }, api.pick('Memory boxes', 'Registers')),
        h('div', { class: 'regs' }, regNames.map(n => { const v = h('div', { class: 'v' }, '0'); const r = h('div', { class: 'reg' }, h('div', { class: 'k' }, n), v); r.v = v; regEls[n] = r; return r; })));
      const uALU = unit(api.pick('Adder (ALU)', 'ALU'), '—', 'wide');
      const screen = h('div', { class: 'screen' }, '');
      const uOut = h('div', { class: 'unit wide' }, h('div', { class: 'k' }, api.pick('Screen', 'Output')), screen);
      const units = h('div', { class: 'units' }, uClock, uPC, uCtl, uIR, uRegs, uALU, uOut);
      viz.append(h('div', { class: 'cpu' }, mem, units));

      function flash(n) { const r = regEls[n]; if (!r) return; r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); }

      function paint() {
        rows.forEach((r, i) => { r.classList.toggle('pc', i === pc && !halted); r.classList.toggle('fetched', ir === prog[i] && phase !== 0); });
        uPC.v.textContent = String(pc);
        clockTxt.textContent = api.young ? `${ticks} ticks` : `${ticks} cycles`;
        regNames.forEach(n => { regEls[n].v.textContent = String(R[n]); });
        const cur = halted ? -1 : (phase + 2) % 3;
        phaseEls.forEach((p, i) => p.classList.toggle('on', i === cur && ticks > 0));
        screen.textContent = out.join(' ');
      }

      function tick() {
        if (halted) return;
        ticks++;
        clockDot.classList.remove('tick'); void clockDot.offsetWidth; clockDot.classList.add('tick');
        [uIR, uALU, uCtl].forEach(u => u.classList.remove('active'));
        if (phase === 0) {
          ir = prog[pc];
          uIR.v.textContent = api.young ? ir.kid : asm(ir);
          uIR.classList.add('active');
          if (api.young) api.say(`<b>Fetch:</b> I read step ${pc}.`);
          phase = 1;
        } else if (phase === 1) {
          uCtl.classList.add('active');
          if (api.young) api.say(`<b>Decode:</b> "${ir.kid}". Got it!`);
          else api.say(`<b>Decode</b> ${asm(ir)} → ${ir.kid}`);
          phase = 2;
        } else {
          executed++;
          let jumped = false;
          const ins = ir;
          uALU.classList.add('active');
          if (ins.op === 'LOAD') { R[ins.r] = ins.n; uALU.v.textContent = `${ins.r} ← ${ins.n}`; flash(ins.r); }
          else if (ins.op === 'ADD') { const x = R[ins.r], y = R[ins.r2]; R[ins.r] = x + y; uALU.v.textContent = `${x} + ${y} = ${x + y}`; flash(ins.r); }
          else if (ins.op === 'DEC') { R[ins.r] -= 1; uALU.v.textContent = `${R[ins.r] + 1} − 1 = ${R[ins.r]}`; flash(ins.r); }
          else if (ins.op === 'JNZ') { jumped = R[ins.r] !== 0; uALU.v.textContent = `${ins.r} = ${R[ins.r]} ${jumped ? '≠ 0 → jump to ' + ins.n : '= 0 → fall through'}`; if (jumped) pc = ins.n; }
          else if (ins.op === 'OUT') { out.push(R[ins.r]); uALU.v.textContent = `output ${R[ins.r]}`; }
          else if (ins.op === 'HALT') { halted = true; uALU.v.textContent = 'halt'; }
          if (!jumped && !halted) pc++;
          if (halted) {
            running = false; runBtn.set(false);
            api.say(api.pick(`3 + 5 = <b>${out[0]}</b>! I followed the recipe one step at a time.`,
              `Output <b>${out[0]}</b> = 6 × 7, computed with ${executed} instructions over ${ticks} clock cycles.`));
          } else if (api.young) api.say(`<b>Execute:</b> done! On to the next step.`);
          phase = 0;
        }
        paint();
      }

      const runBtn = api.toggle(v => (v ? '⏸ Pause' : '▶ Run'), false, v => { running = v && !halted; if (!running) runBtn.set(false); });
      api.loop(dt => {
        if (!running) return;
        acc += dt;
        const every = api.young ? 0.75 : 0.32;
        if (acc >= every) { acc = 0; tick(); }
      });
      controls.append(api.btn('⏱ Tick', tick, 'primary'), runBtn, api.btn('↺ Reset', () => { reset(); running = false; runBtn.set(false); uIR.v.textContent = '—'; uALU.v.textContent = '—'; paint(); }));
      paint();
    },
  });
})();
