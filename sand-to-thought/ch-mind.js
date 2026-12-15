/* Chapters 11–14: neuron → learning → language → back to sand */
(function () {
  'use strict';
  const { chapter } = STT;
  const sigmoid = z => 1 / (1 + Math.exp(-z));

  /* ═════════ 11. Neuron ═════════ */
  chapter({
    id: 'neuron', short: 'Neuron', kid: 'Neuron', sil: 'spark',
    text: {
      explorer: {
        title: 'A pretend brain cell',
        sil: 'Help me decide: should I go out and play?',
        body: [
          'Your brain has about 86 billion <b>neurons</b>. Each one listens to lots of others and then decides: should I fire? Yes or no?',
          'We can build a pretend neuron out of maths. It looks at some clues, and each clue has a <b>weight</b> that says how much it matters.',
          'It adds everything up. If the total is big enough: YES! If not: no.',
          'And guess what? Adding and multiplying is exactly what GPU helpers are great at.',
        ],
        try: 'Switch the clues on and off and move the sliders. Can you make Sil stay home when it\'s raining, even if it\'s sunny?',
      },
      deep: {
        title: 'The artificial neuron',
        sil: 'Tune my weights and bias by hand. In the next chapter, I\'ll learn them on my own.',
        body: [
          'An artificial neuron computes a weighted sum of its inputs plus a bias, then passes it through a non-linear <b>activation function</b>: <span class="eq">y = σ(w₁x₁ + w₂x₂ + w₃x₃ + b)</span>',
          'The <b>weights</b> say how much each input matters and in which direction (positive or negative). The <b>bias</b> shifts the threshold. The <b>sigmoid</b> σ squashes any number into the range 0 to 1, which you can read as a confidence.',
          'Geometrically, one neuron draws a flat boundary (a hyperplane) through input space and tells you which side you are on. Stack many neurons in layers and those boundaries combine into curves, so a network can approximate almost any function.',
          'It was loosely inspired by biology (the perceptron, 1958), but it is just arithmetic: multiply, add, squash. That is exactly what GPUs do by the trillion.',
        ],
        facts: [
          'Human brain: ~86 billion neurons and ~100 trillion synapses.',
          'Large AI models have billions to trillions of weights.',
        ],
      },
    },
    mount(stage, api) {
      const { h, s } = api;
      const { viz, controls } = api.layout();
      const IN = [
        { key: 'sun', icon: '☀️', label: api.pick('Sunny', 'sunny'), x: 1, w: 2 },
        { key: 'rain', icon: '🌧️', label: api.pick('Raining', 'raining'), x: 1, w: 0 },
        { key: 'hw', icon: '📚', label: api.pick('Homework done', 'homework done'), x: 0, w: 1.5 },
      ];
      let bias = -1.5, won = false;
      const svg = s('svg', { viewBox: '0 0 470 270', class: 'fill', preserveAspectRatio: 'xMidYMid meet' });
      viz.appendChild(svg);
      const pos = [[70, 55], [70, 135], [70, 215]], N = [270, 135], O = [405, 135];
      const syn = IN.map((_, i) => svg.appendChild(s('line', { x1: pos[i][0], y1: pos[i][1], x2: N[0], y2: N[1], class: 'syn' })));
      const out = svg.appendChild(s('line', { x1: N[0], y1: N[1], x2: O[0], y2: O[1], class: 'syn', 'stroke-width': 4 }));
      const wLbl = IN.map((_, i) => svg.appendChild(s('text', { x: (pos[i][0] + N[0]) / 2 + 6, y: (pos[i][1] + N[1]) / 2 - 8, class: 'tiny' })));
      const nodes = IN.map((inp, i) => {
        const c = s('circle', { cx: pos[i][0], cy: pos[i][1], r: 27, class: 'nnode' });
        svg.append(c, s('text', { x: pos[i][0], y: pos[i][1], class: 'big-emoji' }, inp.icon), s('text', { x: pos[i][0], y: pos[i][1] + 42, class: 'tiny' }, inp.label));
        return c;
      });
      svg.appendChild(s('circle', { cx: N[0], cy: N[1], r: 46, class: 'neuron-core' }));
      const zTxt = svg.appendChild(s('text', { x: N[0], y: N[1] - 6, class: 'vbig', 'font-size': 22 }, 'Σ'));
      const zSub = svg.appendChild(s('text', { x: N[0], y: N[1] + 20, class: 'tiny' }, ''));
      const res = svg.appendChild(s('circle', { cx: O[0], cy: O[1], r: 36, class: 'nnode' }));
      const resIcon = svg.appendChild(s('text', { x: O[0], y: O[1], class: 'big-emoji', 'font-size': 30 }, '🏠'));
      const resTxt = svg.appendChild(s('text', { x: O[0], y: O[1] + 56, class: 'lbl' }, ''));
      svg.appendChild(s('text', { x: N[0], y: 250, class: 'caption' }, api.pick('total score = clues × weights − pickiness', 'z = w·x + b   →   y = σ(z)')));
      const pos_ = api.cssVar('accent'), neg = api.cssVar('warm');

      function update() {
        let z = bias;
        IN.forEach((inp, i) => {
          z += inp.w * inp.x;
          const l = syn[i];
          l.setAttribute('stroke', inp.w >= 0 ? pos_ : neg);
          l.setAttribute('stroke-width', (1.5 + Math.abs(inp.w) * 2.2).toFixed(1));
          l.setAttribute('opacity', (0.15 + 0.85 * inp.x).toFixed(2));
          l.setAttribute('stroke-dasharray', inp.w === 0 ? '4 6' : '');
          nodes[i].classList.toggle('on', inp.x > 0.5);
          wLbl[i].textContent = api.young ? '' : `w=${inp.w.toFixed(1)}`;
        });
        const y = sigmoid(z), yes = z > 0;
        zTxt.textContent = api.young ? (z > 0 ? '+' : '') + z.toFixed(1) : z.toFixed(2);
        zSub.textContent = api.young ? 'score' : `σ = ${y.toFixed(2)}`;
        resIcon.textContent = yes ? '⚽' : '🏠';
        resTxt.textContent = api.young ? (yes ? 'Go play!' : 'Stay home') : `play: ${(y * 100).toFixed(0)}%`;
        res.classList.toggle('on', yes);
        out.setAttribute('stroke', yes ? pos_ : neg);
        out.setAttribute('opacity', api.young ? 1 : (0.3 + 0.7 * Math.abs(y - 0.5) * 2).toFixed(2));
        if (!won && IN[0].x > 0.5 && IN[1].x > 0.5 && !yes) {
          won = true;
          api.say(api.pick('Yes! Now rain keeps me inside, even when it\'s sunny. You just <b>taught a neuron</b>! 🎉',
            'Rain now outweighs sun. You hand-trained the neuron by setting a large negative weight. Next: let the machine find the weights itself.'));
        }
      }

      const word = w => (w >= 1.5 ? 'a lot 👍' : w > 0 ? 'a little 👍' : w === 0 ? 'not at all' : w > -1.5 ? 'a little 👎' : 'a lot 👎');
      IN.forEach(inp => {
        if (api.young) {
          controls.append(api.toggle(v => `${inp.icon} ${inp.label}: ${v ? 'yes' : 'no'}`, inp.x > 0.5, v => { inp.x = v ? 1 : 0; update(); }));
        } else {
          controls.append(api.slider({ label: `x ${inp.icon}`, min: 0, max: 1, step: 0.05, value: inp.x, cls: 'narrow', format: v => v.toFixed(2), onInput: v => { inp.x = v; update(); } }));
        }
      });
      controls.append(api.h('div', { style: { flexBasis: '100%', height: 0 } }));
      IN.forEach(inp => {
        controls.append(api.slider({
          label: api.pick(`${inp.icon} matters`, `w ${inp.icon}`), min: api.pick(-3, -4), max: api.pick(3, 4), step: api.pick(0.5, 0.1), value: inp.w, cls: 'narrow',
          format: v => (api.young ? word(v) : v.toFixed(1)), onInput: v => { inp.w = v; update(); },
        }));
      });
      if (api.deep) controls.append(api.slider({ label: 'bias b', min: -4, max: 4, step: 0.1, value: bias, cls: 'narrow', format: v => v.toFixed(1), onInput: v => { bias = v; update(); } }));
      update();
    },
  });

  /* ═════════ 12. Learning ═════════ */
  function makeNet(sizes) {
    return sizes.slice(1).map((nout, l) => {
      const nin = sizes[l], W = new Float64Array(nin * nout), sc = Math.sqrt(2 / (nin + nout)) * 1.6;
      for (let i = 0; i < W.length; i++) W[i] = (Math.random() * 2 - 1) * sc;
      return { nin, nout, W, b: new Float64Array(nout), gW: new Float64Array(nin * nout), gb: new Float64Array(nout), mW: new Float64Array(nin * nout), vW: new Float64Array(nin * nout), mb: new Float64Array(nout), vb: new Float64Array(nout), a: new Float64Array(nout), d: new Float64Array(nout) };
    });
  }
  function forward(net, x) {
    let inp = x;
    net.forEach((L, li) => {
      const last = li === net.length - 1;
      for (let j = 0; j < L.nout; j++) {
        let z = L.b[j];
        for (let i = 0; i < L.nin; i++) z += L.W[j * L.nin + i] * inp[i];
        L.a[j] = last ? sigmoid(z) : Math.tanh(z);
      }
      inp = L.a;
    });
    return net[net.length - 1].a[0];
  }
  function backward(net, x, y) {
    const last = net.length - 1;
    net[last].d[0] = net[last].a[0] - y;
    for (let l = last; l >= 0; l--) {
      const L = net[l], inp = l === 0 ? x : net[l - 1].a;
      for (let j = 0; j < L.nout; j++) {
        const d = L.d[j];
        L.gb[j] += d;
        for (let i = 0; i < L.nin; i++) L.gW[j * L.nin + i] += d * inp[i];
      }
      if (l > 0) {
        const P = net[l - 1];
        for (let i = 0; i < L.nin; i++) {
          let sum = 0;
          for (let j = 0; j < L.nout; j++) sum += L.W[j * L.nin + i] * L.d[j];
          P.d[i] = sum * (1 - P.a[i] * P.a[i]);
        }
      }
    }
  }
  function adam(net, lr, t, bs) {
    const b1 = 0.9, b2 = 0.999, eps = 1e-8, c1 = 1 - Math.pow(b1, t), c2 = 1 - Math.pow(b2, t);
    const upd = (P, G, M, V) => {
      for (let i = 0; i < P.length; i++) {
        const g = G[i] / bs;
        M[i] = b1 * M[i] + (1 - b1) * g; V[i] = b2 * V[i] + (1 - b2) * g * g;
        P[i] -= lr * (M[i] / c1) / (Math.sqrt(V[i] / c2) + eps);
        G[i] = 0;
      }
    };
    net.forEach(L => { upd(L.W, L.gW, L.mW, L.vW); upd(L.b, L.gb, L.mb, L.vb); });
  }
  function dataset(kind, n) {
    const pts = [];
    if (kind === 'spiral') {
      for (let i = 0; i < n; i++) {
        const cls = i % 2, t = (Math.floor(i / 2) / (n / 2)) * 1.0 + 0.08;
        const a = t * 3.4 * Math.PI + cls * Math.PI, r = t * 0.92;
        pts.push({ x: r * Math.cos(a) + (Math.random() - 0.5) * 0.06, y: r * Math.sin(a) + (Math.random() - 0.5) * 0.06, c: cls });
      }
      return pts;
    }
    while (pts.length < n) {
      const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1;
      if (kind === 'circle') { const r = Math.hypot(x, y); if (Math.abs(r - 0.55) < 0.09 || r > 1) continue; pts.push({ x, y, c: r < 0.55 ? 0 : 1 }); }
      else { if (Math.abs(x) < 0.1 || Math.abs(y) < 0.1) continue; pts.push({ x, y, c: x * y > 0 ? 0 : 1 }); }
    }
    return pts;
  }

  chapter({
    id: 'learning', short: 'Learning', kid: 'Learning', sil: 'spark',
    text: {
      explorer: {
        title: 'Learning by practice',
        sil: 'Press Learn! I\'ll start out just guessing, but I\'ll get better.',
        body: [
          'Setting all the weights by hand is hard, and real thinking machines have billions of them! So we let the computer <b>learn</b>.',
          'Sil looks at lots of examples: "this dot is blue, this dot is orange." At first Sil guesses randomly and gets lots of them wrong.',
          'After every guess, Sil turns each knob a teeny bit in the direction that makes the guess less wrong. Then again. And again. Thousands of times.',
          'Slowly the background colours start to match the dots. Sil learned! Nobody told it the rule. It figured out the rule from examples.',
        ],
        try: 'Press Learn and watch. Then try a different puzzle.',
      },
      deep: {
        title: 'Training: gradient descent',
        sil: '205 weights, updated thousands of times per second, right here in your browser.',
        body: [
          'A <b>neural network</b> stacks layers of neurons. This one is 2 → 12 → 12 → 1: it takes a point (x, y) and outputs the probability that the point is orange. It has 205 parameters.',
          '<b>Training</b>: run examples through the network, measure how wrong the predictions are with a <b>loss function</b> (here binary cross-entropy), then use <b>backpropagation</b> (the chain rule from calculus) to compute the gradient: how much each weight contributed to the error.',
          'Then nudge every weight a small step against its gradient, <span class="eq">w ← w − η · ∂L/∂w</span>, and repeat. A falling loss curve means the network is learning. (This demo uses Adam, a popular variant of gradient descent.)',
          'Scale this exact recipe up to billions of parameters, trillions of examples and thousands of GPUs running for months, and you get modern AI.',
        ],
        facts: [
          'The background colour shows the network\'s prediction at every point in the plane.',
          'The learning rate η sets the step size. Too big and training bounces around; too small and it crawls.',
        ],
      },
    },
    mount(stage, api) {
      const { h } = api;
      const { viz, controls } = api.layout();
      let kind = 'circle', data = dataset(kind, 220), net = makeNet([2, 12, 12, 1]), steps = 0, t = 0, training = false, lr = 0.03, losses = [], loss = 0, acc = 0, frame = 0, saidGood = false;
      const cA = api.rgb('accent'), cW = api.rgb('warm'), bg = api.rgb('stage'), ink = api.cssVar('ink'), muted = api.cssVar('muted'), line = api.cssVar('line');
      const G = 44, heat = new ImageData(G, G), off = document.createElement('canvas'); off.width = G; off.height = G;
      const cv = api.canvas(viz);
      const stats = h('span', { class: 'stats' });

      function evaluate() {
        let L = 0, ok = 0;
        for (const p of data) { const y = forward(net, [p.x, p.y]); L += -(p.c ? Math.log(y + 1e-9) : Math.log(1 - y + 1e-9)); if ((y > 0.5) === !!p.c) ok++; }
        loss = L / data.length; acc = ok / data.length;
      }
      evaluate();

      api.loop(() => {
        frame++;
        if (training) {
          for (let k = 0; k < 12; k++) {
            const bs = 16;
            for (let b = 0; b < bs; b++) { const p = data[(Math.random() * data.length) | 0]; const x = [p.x, p.y]; forward(net, x); backward(net, x, p.c); }
            adam(net, lr, ++t, bs); steps++;
          }
          if (frame % 4 === 0) { evaluate(); losses.push(loss); if (losses.length > 240) losses.shift(); }
          if (!saidGood && acc > 0.97) {
            saidGood = true;
            api.say(api.pick('I got it! Almost every dot is on the right colour now. I <b>learned</b> the pattern!', `>97% accuracy after ${steps.toLocaleString()} steps. The network discovered the boundary from examples alone.`));
          }
        }
        stats.innerHTML = api.young
          ? `Practice rounds: <b>${steps.toLocaleString()}</b> · Right answers: <b>${Math.round(acc * 100)}%</b>`
          : `steps <b>${steps.toLocaleString()}</b> · loss <b>${loss.toFixed(3)}</b> · acc <b>${(acc * 100).toFixed(0)}%</b>`;

        const ctx = cv.ctx, W = cv.w, H = cv.h; if (!W) return;
        if (frame % 2 === 0 || !training) {
          for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
            const y = forward(net, [i / (G - 1) * 2 - 1, 1 - j / (G - 1) * 2]);
            const c = y > 0.5 ? cW : cA, a = Math.min(1, Math.abs(y - 0.5) * 2) * 0.5, k = (j * G + i) * 4;
            heat.data[k] = bg[0] + (c[0] - bg[0]) * a; heat.data[k + 1] = bg[1] + (c[1] - bg[1]) * a; heat.data[k + 2] = bg[2] + (c[2] - bg[2]) * a; heat.data[k + 3] = 255;
          }
          off.getContext('2d').putImageData(heat, 0, 0);
        }
        ctx.clearRect(0, 0, W, H);
        const S = Math.min(W, H) - 40, ox = (W - S) / 2, oy = (H - S) / 2;
        ctx.imageSmoothingEnabled = true; ctx.drawImage(off, ox, oy, S, S);
        ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.strokeRect(ox, oy, S, S);
        for (const p of data) {
          const x = ox + (p.x + 1) / 2 * S, y = oy + (1 - (p.y + 1) / 2) * S;
          ctx.fillStyle = `rgb(${(p.c ? cW : cA).join(',')})`; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        if (losses.length > 1 && W > 360) {
          const bw = 150, bh = 64, bx = Math.max(8, ox - bw - 16) , by = oy;
          const inside = bx + bw > ox;
          const x0 = inside ? ox + 8 : bx, y0 = inside ? oy + 8 : by;
          ctx.fillStyle = `rgba(${bg.join(',')},0.9)`; ctx.fillRect(x0, y0, bw, bh);
          ctx.strokeStyle = line; ctx.strokeRect(x0, y0, bw, bh);
          ctx.fillStyle = muted; ctx.font = '11px system-ui'; ctx.textAlign = 'left'; ctx.fillText(api.pick('mistakes', 'loss'), x0 + 6, y0 + 13);
          const mx = Math.max(...losses, 0.01);
          ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath();
          losses.forEach((v, i) => { const xx = x0 + 6 + i / 239 * (bw - 12), yy = y0 + bh - 6 - v / mx * (bh - 24); if (i) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); });
          ctx.stroke();
        }
      });

      const reset = k => { kind = k || kind; data = dataset(kind, kind === 'spiral' ? 260 : 220); net = makeNet([2, 12, 12, 1]); steps = 0; t = 0; losses = []; saidGood = false; evaluate(); };
      const learnBtn = api.toggle(v => (v ? '⏸ Pause' : api.pick('▶ Learn', '▶ Train')), false, v => {
        training = v;
        if (v && steps === 0) api.say(api.pick('Here I go! My first guesses are random…', 'Weights start random, so the first predictions are noise. Watch the loss fall.'));
      });
      learnBtn.classList.add('primary');
      const sets = api.young ? [{ value: 'circle', label: '⭕ Circle' }, { value: 'xor', label: '✖️ Corners' }]
        : [{ value: 'circle', label: 'Circle' }, { value: 'xor', label: 'XOR' }, { value: 'spiral', label: 'Spiral' }];
      controls.append(learnBtn, api.seg(sets, kind, v => reset(v), 'Dataset'), api.btn(api.pick('↺ Forget everything', '↺ Re-initialise'), () => reset()));
      if (api.deep) {
        const LRS = [0.001, 0.003, 0.01, 0.03, 0.1, 0.3];
        controls.append(api.slider({ label: 'η', min: 0, max: 5, step: 1, value: 3, cls: 'narrow', format: v => String(LRS[v]), onInput: v => { lr = LRS[v]; } }));
      }
      controls.append(stats);
    },
  });

  /* ═════════ 13. Language ═════════ */
  const KID_SLOTS = [
    [['dragon', 0.38], ['robot', 0.27], ['girl', 0.21], ['mouse', 0.14]],
    [['found', 0.44], ['built', 0.33], ['dreamed of', 0.23]],
    [['a shiny', 0.51], ['a giant', 0.30], ['a secret', 0.19]],
    [['castle', 0.36], ['spaceship', 0.34], ['cookie', 0.30]],
    [['.', 0.7], ['!', 0.3]],
  ];
  const BOOST = { dragon: { castle: 0.35 }, robot: { spaceship: 0.4, built: 0.25 }, mouse: { cookie: 0.45 }, girl: { 'dreamed of': 0.2 } };
  const EXAMPLES = [
    {
      key: 'it', label: 'Who is "it"?', tokens: ['The', 'trophy', 'didn', '’t', 'fit', 'in', 'the', 'suitcase', 'because', 'it', 'was', 'too'],
      attn: { 9: { 1: 0.52, 7: 0.22, 4: 0.08, 9: 0.1, 8: 0.08 }, 11: { 9: 0.3, 10: 0.18, 1: 0.2, 4: 0.14, 7: 0.08, 11: 0.1 }, 7: { 6: 0.35, 5: 0.25, 4: 0.2, 7: 0.2 }, 4: { 1: 0.4, 2: 0.2, 3: 0.25, 4: 0.15 } },
      next: [['big', 0.58], ['small', 0.19], ['large', 0.11], ['heavy', 0.07], ['full', 0.05]],
      say: 'Click <b>it</b>: most of its attention goes to <b>trophy</b>. That is how the model knows "too big" fits better than "too small".',
    },
    {
      key: 'france', label: 'A fact', tokens: ['The', 'capital', 'of', 'France', 'is'],
      attn: { 4: { 3: 0.45, 1: 0.35, 2: 0.06, 4: 0.08, 0: 0.06 }, 3: { 1: 0.4, 2: 0.3, 3: 0.3 } },
      next: [['Paris', 0.92], ['a', 0.03], ['located', 0.02], ['the', 0.02], ['famous', 0.01]],
      say: 'The last token, <b>is</b>, attends to <b>capital</b> and <b>France</b>. Facts learned during training make "Paris" very likely.',
    },
    {
      key: 'sil', label: 'About Sil', tokens: ['Sil', 'began', 'as', 'a', 'grain', 'of'],
      attn: { 5: { 4: 0.62, 3: 0.08, 0: 0.15, 5: 0.15 } },
      next: [['sand', 0.86], ['rice', 0.06], ['salt', 0.04], ['dust', 0.02], ['truth', 0.02]],
      say: '"grain of…" → <b>sand</b>. Temperature controls how often a less likely word gets picked.',
    },
  ];

  chapter({
    id: 'language', short: 'Language', kid: 'Words', sil: 'spark',
    text: {
      explorer: {
        title: 'Guess the next word',
        sil: 'Let\'s write a story together! I guess the next word, and you pick.',
        body: [
          'Here\'s a surprising secret about chatty AI helpers: at their heart, they play a guessing game. <b>What word comes next?</b>',
          'If I say "Once upon a…", you know the next word is probably "time". You learned that from hearing lots of stories!',
          'Big language models learned by reading a gigantic amount of text, more than a person could read in thousands of lifetimes. Their billions of weights picked up patterns about words, facts and ideas.',
          'Guess a word, add it, guess the next one… Again and again, until a whole answer appears!',
        ],
        try: 'Tap a word to add it to the story. Watch how the guesses change.',
      },
      deep: {
        title: 'Language models and attention',
        sil: 'Click a word to see what it pays attention to. Slide the temperature to make me more adventurous.',
        body: [
          'Text is split into <b>tokens</b> (words or pieces of words). Each token becomes a list of thousands of numbers, an <b>embedding</b>, in which similar meanings end up close together.',
          'A <b>transformer</b> (introduced in 2017) passes these vectors through many layers. The key step is <b>attention</b>: every token looks at the tokens before it and decides how much each one matters. In "the trophy didn\'t fit in the suitcase because <i>it</i> was too big", attention links <i>it</i> to <i>trophy</i>.',
          'The last layer outputs a probability for every token in the vocabulary. One token is sampled, appended, and the whole thing runs again. <b>Temperature</b> sharpens or flattens that distribution.',
          'Pre-training on huge amounts of text teaches prediction. Further training, including human feedback, teaches a model to be helpful, honest and careful. Assistants like Claude are built this way. Generating each token takes roughly 2 × (number of parameters) arithmetic operations, all on GPUs.',
        ],
        facts: [
          '"Attention Is All You Need": Vaswani et al., 2017.',
          'Modern models are trained on trillions of tokens.',
          'The attention weights and probabilities in this demo are hand-made to illustrate the idea. They are not from a real model.',
        ],
      },
    },
    mount(stage, api) {
      const { h, s } = api;
      const { viz, controls } = api.layout();
      viz.classList.add('scroll', 'center');
      const wrap = h('div', { class: 'lm' });
      viz.append(wrap);

      if (api.young) {
        const words = []; let slot = 0;
        const story = h('div', { class: 'lm-story' });
        const opts = h('div', { class: 'opts' });
        const label = h('p', { class: 'lm-note' }, 'Sil\'s guesses for the next word:');
        wrap.append(story, label, opts);
        const probs = () => {
          const boosts = {}; words.forEach(w => Object.assign(boosts, BOOST[w] || {}));
          const raw = KID_SLOTS[slot].map(([w, p]) => [w, p + (boosts[w] || 0)]);
          const sum = raw.reduce((a, [, p]) => a + p, 0);
          return raw.map(([w, p]) => [w, p / sum]).sort((a, b) => b[1] - a[1]);
        };
        function paint(lastBoosted) {
          story.innerHTML = 'Once upon a time, a little ';
          words.forEach((w, i) => { story.append(h('span', { class: i === words.length - 1 ? 'new' : '' }, w)); if (i < words.length - 1 && !/^[.!]$/.test(words[i + 1])) story.append(' '); });
          if (slot < KID_SLOTS.length) story.append(h('span', { class: 'caret' }));
          opts.innerHTML = '';
          if (slot >= KID_SLOTS.length) {
            label.textContent = '';
            opts.append(h('p', { class: 'caption-html' }, '✨ The end! A whole story, one guess at a time.'));
            api.say('We wrote a story together! Big AI helpers do exactly this, just with a LOT more practice.');
            return;
          }
          label.textContent = 'Sil\'s guesses for the next word:';
          probs().forEach(([w, p]) => {
            const b = h('button', { class: 'opt', type: 'button' }, h('span', { class: 'w' }, w), h('span', { class: 'track' }, h('i', { style: { width: (p * 100).toFixed(0) + '%' } })), h('span', { class: 'pct' }, Math.round(p * 100) + '%'));
            b.addEventListener('click', () => {
              words.push(w); slot++;
              const boosted = BOOST[w] ? Object.keys(BOOST[w])[0] : null;
              paint(boosted ? [w, boosted] : null);
            });
            opts.append(b);
          });
          if (lastBoosted) api.say(`I noticed "<b>${lastBoosted[0]}</b>", so now "<b>${lastBoosted[1]}</b>" seems more likely!`);
        }
        paint();
        controls.append(api.btn('↺ New story', api.restart));
        return;
      }

      /* ── deep mode ── */
      let ex = EXAMPLES[0], sel = ex.tokens.length - 1, T = 1, generated = null;
      const tokWrap = h('div', { class: 'tokens-wrap' });
      const tokens = h('div', { class: 'tokens' });
      const arcs = s('svg', { class: 'arcs' });
      tokWrap.append(arcs, tokens);
      const probsBox = h('div', { class: 'opts' });
      const head = h('p', { class: 'lm-note' });
      wrap.append(h('p', { class: 'lm-note' }, 'Click any token to see where it looks. Arc thickness = attention weight.'), tokWrap, head, probsBox);

      const attnFor = i => {
        const m = ex.attn[i];
        if (m) return m;
        const d = {}; d[i] = 0.5; if (i > 0) d[i - 1] = 0.35; if (i > 1) d[0] = 0.15; return d;
      };
      function drawArcs() {
        arcs.innerHTML = '';
        const chips = tokens.querySelectorAll('.tok');
        const base = tokWrap.getBoundingClientRect();
        const src = chips[sel]; if (!src) return;
        const rs = src.getBoundingClientRect();
        const sx = rs.left + rs.width / 2 - base.left, sy = rs.top - base.top;
        Object.entries(attnFor(sel)).forEach(([j, w]) => {
          j = +j; if (j === sel) return;
          const r = chips[j].getBoundingClientRect();
          const tx = r.left + r.width / 2 - base.left, ty = r.top - base.top;
          const lift = Math.min(68, 18 + Math.abs(tx - sx) * 0.25);
          const my = Math.min(sy, ty) - lift;
          arcs.append(s('path', { d: `M${sx} ${sy} Q${(sx + tx) / 2} ${my} ${tx} ${ty}`, 'stroke-width': (1 + w * 12).toFixed(1), opacity: (0.25 + w * 1.2).toFixed(2) }));
          if (w >= 0.15) arcs.append(s('text', { x: (sx + tx) / 2, y: my + lift * 0.5 - 4 }, Math.round(w * 100) + '%'));
        });
      }
      function paintTokens() {
        tokens.innerHTML = '';
        ex.tokens.forEach((t, i) => {
          const b = h('button', { class: 'tok' + (i === sel ? ' sel' : ''), type: 'button' }, t);
          b.addEventListener('click', () => { sel = i; paintTokens(); });
          tokens.append(b);
        });
        if (generated) tokens.append(h('span', { class: 'tok gen' }, generated));
        requestAnimationFrame(drawArcs);
      }
      function dist() {
        const raw = ex.next.map(([w, p]) => [w, Math.pow(p, 1 / T)]);
        const sum = raw.reduce((a, [, p]) => a + p, 0);
        return raw.map(([w, p]) => [w, p / sum]);
      }
      function paintProbs() {
        head.innerHTML = `Next-token probabilities at temperature <b>${T.toFixed(1)}</b>:`;
        probsBox.innerHTML = '';
        dist().forEach(([w, p]) => probsBox.append(h('div', { class: 'opt static' + (w === generated ? ' picked' : '') }, h('span', { class: 'w' }, w), h('span', { class: 'track' }, h('i', { style: { width: (p * 100).toFixed(1) + '%' } })), h('span', { class: 'pct' }, (p * 100).toFixed(p < 0.1 ? 1 : 0) + '%'))));
      }
      function sample() {
        const d = dist(); let r = Math.random(), pick = d[0][0];
        for (const [w, p] of d) { r -= p; if (r <= 0) { pick = w; break; } }
        generated = pick; paintTokens(); paintProbs();
        const p = d.find(x => x[0] === pick)[1];
        api.say(`Sampled "<b>${pick}</b>" (p = ${p.toFixed(2)}). A real model would now append it and run all its layers again for the next token.`);
      }
      api.observe(tokWrap, drawArcs);
      const tSlider = api.slider({ label: 'Temperature', min: 0.2, max: 2, step: 0.1, value: 1, cls: 'narrow', format: v => v.toFixed(1), onInput: v => { T = v; paintProbs(); } });
      controls.append(api.seg(EXAMPLES.map(e => ({ value: e.key, label: e.label })), ex.key, k => {
        ex = EXAMPLES.find(e => e.key === k); sel = ex.tokens.length - 1; generated = null; paintTokens(); paintProbs(); api.say(ex.say);
      }, 'Example'), tSlider, api.btn('🎲 Sample next token', sample, 'primary'));
      paintTokens(); paintProbs();
      api.timeout(() => api.say(ex.say), 1600);
    },
  });

  /* ═════════ 14. Back to sand ═════════ */
  chapter({
    id: 'thought', short: 'Thought', kid: 'Thought', sil: 'spark',
    text: {
      explorer: {
        title: 'From sand to thought',
        sil: 'I started as a grain of sand. Now I can help you write stories!',
        body: [
          'Let\'s look back at our trip: <b>sand</b> → pure <b>silicon</b> → a perfect <b>crystal</b> → a pinch of <b>magic dust</b> → tiny <b>switches</b> → <b>gates</b> that decide → <b>adders</b> that count → <b>memory</b> that remembers → a <b>CPU</b> that follows recipes → billions of <b>tiny</b> switches → thousands of <b>GPU helpers</b> → pretend <b>neurons</b> → <b>learning</b> from examples → <b>guessing words</b>.',
          'Every step was built on top of the one before. Thousands of curious people, over many, many years, each added one little piece.',
          'Next time you hold sand at the beach, remember: inside it hides the start of a thinking machine. And the most amazing thinking machine of all is still the one inside <b>your</b> head!',
        ],
      },
      deep: {
        title: 'The stack of abstractions',
        sil: 'Every layer only needs the one below it. That\'s how humans build things this complicated.',
        body: [
          'Quartz → silicon → crystal → doped semiconductor → transistor → logic gate → arithmetic and memory → processor → billions of transistors → massive parallelism → artificial neurons → learning → language.',
          'No single person understands every layer in full detail. Each layer hides the complexity below it behind a simpler interface: physicists hand off to device engineers, who hand off to logic designers, computer architects, compiler writers and ML researchers. <b>Abstraction</b> is humanity\'s superpower.',
          'Plenty is still unsolved: making models more reliable and understandable (interpretability), far more energy-efficient (your brain runs on about 20 watts), and built in ways that benefit everyone. Every layer of this stack still has open problems. Pick one!',
        ],
        links: [
          { title: 'Nand2Tetris', href: 'https://www.nand2tetris.org/', note: 'build a computer from NAND gates up' },
          { title: 'Ben Eater: 8-bit breadboard computer', href: 'https://eater.net/8bit', note: 'a real CPU, wire by wire' },
          { title: '3Blue1Brown: Neural networks', href: 'https://www.3blue1brown.com/topics/neural-networks', note: 'beautiful visual intuition' },
          { title: 'Andrej Karpathy: Neural Networks, Zero to Hero', href: 'https://karpathy.ai/zero-to-hero.html', note: 'code a GPT from scratch' },
          { title: 'Charles Petzold: Code', href: 'https://www.charlespetzold.com/code/', note: 'the classic book on this whole journey' },
        ],
      },
    },
    mount(stage, api) {
      const { h } = api;
      const { viz, controls } = api.layout();
      viz.classList.add('scroll', 'center');
      const chs = STT.chapters;
      const chips = [];
      const chain = h('div', { class: 'chain' });
      chs.forEach((c, i) => {
        if (i > 0) chain.append(h('span', { class: 'arrow' }, '→'));
        const last = i === chs.length - 1;
        const b = h('button', { class: 'node-chip' + (last ? ' you' : ''), type: 'button', title: 'Go to chapter ' + (i + 1) }, last ? api.pick('Thinking! ✨', 'Thought ✨') : (api.young ? (c.kid || c.short) : c.short));
        b.addEventListener('click', () => api.goto(i));
        chips.push(b); chain.append(b);
      });
      const silBig = h('div', { class: 'sil big', html: api.silSVG('spark') });
      const line = h('p', { class: 'final-line' }, api.pick('Every thought a computer has began as a grain of sand.', 'Every answer an AI gives you began as a grain of sand, too.'));
      viz.append(h('div', { class: 'finale' }, silBig, chain, line));
      chips.forEach((c, i) => api.timeout(() => c.classList.add('lit'), 400 + i * (api.reduced ? 0 : 260)));
      api.timeout(() => line.classList.add('show'), 600 + chips.length * (api.reduced ? 0 : 260));
      controls.append(api.btn('↺ Start the journey again', () => api.goto(0), 'primary'),
        api.btn(api.pick('Try the Deep Dive →', 'Try Explorer mode →'), api.switchMode));
    },
  });
})();
