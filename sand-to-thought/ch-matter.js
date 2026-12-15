/* Chapters 1–4: sand → silicon → crystal → doping → transistor */
(function () {
  'use strict';
  const { chapter } = STT;

  /* ═════════ 1. Sand ═════════ */
  chapter({
    id: 'sand', short: 'Sand', kid: 'Sand', sil: 'grain',
    text: {
      explorer: {
        title: 'A grain of sand',
        sil: 'Hi! I\'m Sil. Can you find me on the beach? Tap me!',
        body: [
          'Look at a beach. There are millions and millions of tiny grains of sand, and each one is a little rock.',
          'Every grain is made of pieces so tiny you could never see them, called <b>atoms</b>. Two kinds of atoms live inside Sil: <b>silicon</b> and <b>oxygen</b>. They hold on to each other very tightly.',
          'To build a thinking machine we only need the silicon. So first we have to pull the oxygen away!',
        ],
        try: 'Tap Sil to zoom in, then press the fire button.',
      },
      deep: {
        title: 'Sand: silicon in disguise',
        sil: 'Click me to zoom into my atoms.',
        body: [
          'Most beach sand is <b>quartz</b>: silicon dioxide, SiO₂. Silicon is the second most common element in Earth\'s crust after oxygen, but in nature it is almost never alone. It is locked to oxygen in quartz and silicate minerals.',
          'In quartz every silicon atom bonds to four oxygens arranged in a tetrahedron, and every oxygen is shared between two silicons. That gives one Si for every two O, hence SiO₂.',
          'Industry frees the silicon by heating quartz with carbon (coal, coke, wood chips) in an electric arc furnace near 2000 °C. The carbon takes the oxygen away as carbon monoxide: <span class="eq">SiO₂ + 2C → Si + 2CO</span>',
        ],
        facts: [
          'Silicon is ≈ 28% of Earth\'s crust by mass (oxygen ≈ 46%).',
          'The arc furnace makes ~98–99% pure <i>metallurgical-grade</i> silicon. Chips need far purer silicon, which is the next chapter.',
        ],
      },
    },
    mount(stage, api) {
      const { h, s } = api;
      const { viz, controls } = api.layout();
      const beach = h('div', { class: 'fill zoomable' });
      const molWrap = h('div', { class: 'fill fadein' });
      viz.append(beach, molWrap);

      const C = { sand: api.cssVar('sand'), sandDark: api.cssVar('sand-dark'), sea: api.cssVar('accent-soft'), accent: api.cssVar('accent') };
      let off = null, W = 0, H = 0, step = 0;
      const sil = { x: 0, y: 0, r: 26 };

      const cv = api.canvas(beach, (w, hh) => { W = w; H = hh; paintBeach(); });

      function paintBeach() {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        off = document.createElement('canvas');
        off.width = Math.max(1, Math.round(W * dpr)); off.height = Math.max(1, Math.round(H * dpr));
        const o = off.getContext('2d'); o.scale(dpr, dpr);
        const shore = H * 0.3;
        o.fillStyle = C.sea; o.fillRect(0, 0, W, shore + 12);
        o.strokeStyle = C.accent; o.globalAlpha = 0.25; o.lineWidth = 1.5;
        for (let k = 0; k < 4; k++) {
          const y = shore * (0.22 + k * 0.2);
          o.beginPath();
          for (let x = 0; x <= W; x += 8) { const yy = y + Math.sin(x / 38 + k * 1.7) * 3; if (x) o.lineTo(x, yy); else o.moveTo(x, yy); }
          o.stroke();
        }
        o.globalAlpha = 1;
        o.fillStyle = C.sand; o.globalAlpha = 0.35;
        o.beginPath(); o.moveTo(0, shore);
        for (let x = 0; x <= W; x += 10) o.lineTo(x, shore + Math.sin(x / 90) * 6);
        o.lineTo(W, H); o.lineTo(0, H); o.closePath(); o.fill();
        o.globalAlpha = 1;
        const n = Math.min(2200, Math.round(W * (H - shore) / 120));
        for (let i = 0; i < n; i++) {
          const t = Math.sqrt(Math.random());
          const y = shore + 6 + t * (H - shore);
          const x = Math.random() * W;
          const r = (1.1 + Math.random() * 2.6) * (0.6 + t * 0.9);
          const l = api.isDark ? 40 + Math.random() * 28 : 56 + Math.random() * 28;
          o.fillStyle = `hsl(${30 + Math.random() * 14},${32 + Math.random() * 28}%,${l}%)`;
          o.beginPath(); o.ellipse(x, y, r, r * (0.6 + Math.random() * 0.35), Math.random() * Math.PI, 0, Math.PI * 2); o.fill();
        }
        sil.x = W * 0.5; sil.y = shore + (H - shore) * 0.5; sil.r = Math.max(20, Math.min(30, W / 20));
      }

      function drawSil(ctx, x, y, r) {
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = C.sand; ctx.strokeStyle = C.sandDark; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.88, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2a2118';
        ctx.beginPath(); ctx.arc(-r * 0.22, -r * 0.08, r * 0.1, 0, Math.PI * 2); ctx.arc(r * 0.22, -r * 0.08, r * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2a2118'; ctx.lineWidth = r * 0.08; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.24, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
        ctx.restore();
      }

      api.loop((dt, t) => {
        if (!off || step > 0) return;
        const ctx = cv.ctx;
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(off, 0, 0, W, H);
        const p = (Math.sin(t / 380) + 1) / 2;
        ctx.strokeStyle = C.accent; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.6 * (1 - p);
        ctx.beginPath(); ctx.arc(sil.x, sil.y, sil.r + 6 + p * 20, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
        drawSil(ctx, sil.x, sil.y + Math.sin(t / 500) * 1.5, sil.r);
      });

      /* the molecule view */
      const mol = s('svg', { viewBox: '0 0 400 380', class: 'fill', preserveAspectRatio: 'xMidYMid meet' });
      molWrap.appendChild(mol);
      const cx = 200, cy = 180, D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      const atom = (x, y, label, kind, r) => s('g', { class: 'atom ' + kind },
        s('circle', { cx: x, cy: y, r }), s('text', { x, y, 'font-size': Math.round(r * 0.78) }, label));
      if (api.deep) {
        D.forEach(([dx, dy]) => {
          mol.append(s('line', { x1: cx + dx * 85, y1: cy + dy * 85, x2: cx + dx * 155, y2: cy + dy * 155, class: 'bond faint' }));
          mol.append(atom(cx + dx * 155, cy + dy * 155, 'Si', 'si faint', 22));
        });
      }
      const bonds = D.map(([dx, dy]) => mol.appendChild(s('line', { x1: cx, y1: cy, x2: cx + dx * 85, y2: cy + dy * 85, class: 'bond' })));
      const carb = D.map(([dx, dy]) => {
        const g = atom(cx + dx * 85 - dy * 46, cy + dy * 85 + dx * 46, 'C', 'c mover', 19);
        g.style.opacity = 0; g.style.transform = `translate(${dx * 320}px,${dy * 320}px)`;
        return mol.appendChild(g);
      });
      const oxy = D.map(([dx, dy]) => { const g = atom(cx + dx * 85, cy + dy * 85, 'O', 'o mover', 24); return mol.appendChild(g); });
      const si = mol.appendChild(atom(cx, cy, 'Si', 'si', 34));
      const cap = mol.appendChild(s('text', { x: 200, y: 372, class: 'caption' }, api.pick('Silicon (grey) holding on to oxygen (red)', 'Quartz: each Si bonded to 4 O, each O shared by 2 Si')));

      function zoom() {
        if (step !== 0) return;
        step = 1;
        beach.style.transformOrigin = `${sil.x}px ${sil.y}px`;
        beach.classList.add('zoomed');
        molWrap.classList.add('show');
        api.say(api.pick('Whoa, these are my atoms! The grey one is <b>silicon</b>. The red ones are <b>oxygen</b>.',
          'Si in the middle, bonded to four O. Each O is also bonded to a neighbouring Si (faded), so overall it\'s SiO₂.'));
        setControls();
      }
      function heat() {
        if (step !== 1) return;
        step = 2; setControls();
        cap.textContent = api.pick('🔥 A super-hot oven, plus carbon…', 'SiO₂ + 2C → Si + 2CO   (≈ 2000 °C)');
        si.classList.add('hot');
        carb.forEach(g => { g.style.opacity = 1; g.style.transform = 'translate(0px,0px)'; });
        api.timeout(() => {
          D.forEach(([dx, dy], i) => {
            const tr = `translate(${dx * 280}px,${dy * 280}px)`;
            oxy[i].style.transform = tr; carb[i].style.transform = tr;
            oxy[i].style.opacity = 0; carb[i].style.opacity = 0; bonds[i].style.opacity = 0;
          });
        }, 1500);
        api.timeout(() => {
          si.classList.remove('hot'); si.classList.add('free');
          cap.textContent = api.pick('Pure silicon!', 'Metallurgical-grade silicon, ~99% pure. Not pure enough yet.');
          api.say(api.pick('The carbon grabbed the oxygen and flew away with it. Now I\'m <b>silicon</b>!',
            'Carbon bonds to oxygen more strongly than silicon does at these temperatures, so the oxygen leaves as CO gas.'));
          setControls();
        }, 2700);
      }
      function setControls() {
        controls.innerHTML = '';
        if (step === 0) controls.append(api.btn(api.pick('🔍 Zoom into Sil', '🔍 Zoom into the grain'), zoom, 'primary big'));
        if (step === 1) controls.append(api.btn(api.pick('🔥 Heat it up with carbon', '🔥 Reduce with carbon'), heat, 'primary big'));
        if (step >= 1) controls.append(api.btn('↺ Back to the beach', api.restart));
      }
      beach.addEventListener('click', zoom);
      setControls();
    },
  });

  /* ═════════ 2. Crystal ═════════ */
  chapter({
    id: 'crystal', short: 'Crystal', kid: 'Crystal', sil: 'crystal',
    text: {
      explorer: {
        title: 'A perfect crystal',
        sil: 'Pull the slider slowly… slowly… and watch me grow!',
        body: [
          'First the silicon is cleaned again and again until almost nothing else is left. Imagine a billion marbles where only <b>one</b> is the wrong colour!',
          'Then it is melted into a glowing liquid. A tiny <b>seed</b> crystal dips in and is pulled up very slowly while it spins.',
          'The atoms line up behind the seed in perfect rows, like children standing in a neat line. Out comes a big, shiny silicon <b>crystal</b>!',
          'Then it is sliced into thin, round plates called <b>wafers</b>. Computer chips are built on these.',
        ],
        try: 'Drag the slider to grow the crystal, then slice it.',
      },
      deep: {
        title: 'Purify, grow, slice',
        sil: 'Pull me out of the melt. Every atom has to sit in exactly the right spot.',
        body: [
          'Metallurgical silicon is turned into a gas (trichlorosilane, SiHCl₃), distilled, and deposited back as ultra-pure polysilicon. This is the <b>Siemens process</b>. Electronic-grade silicon is about 99.9999999% pure (9 nines) or better.',
          'Why so pure and so ordered? Electrons have to move through the material predictably. Stray atoms and crystal defects scatter them and ruin transistors.',
          'In the <b>Czochralski process</b>, a seed crystal touches molten silicon (melting point 1414 °C) and is slowly pulled up and rotated. Atoms freeze onto the seed and copy its lattice. The result is a <b>single crystal</b>: one continuous diamond-cubic lattice where every atom bonds to four neighbours.',
          'The ingot is sliced into wafers with diamond wire saws, then polished until it is flat to within nanometres.',
        ],
        facts: [
          'Modern wafers are 300 mm across and ~0.775 mm thick.',
          'A single ingot can be ~2 m long and weigh a few hundred kilograms.',
          'Distance between neighbouring Si atoms: 0.235 nm.',
        ],
      },
    },
    mount(stage, api) {
      if (api.webgl && window.STT_crystal3D) return window.STT_crystal3D(stage, api, crystal2D);
      return crystal2D(stage, api);
    },
  });

  function crystal2D(stage, api) {
      const { h, s } = api;
      const { viz, controls } = api.layout();
      const svg = s('svg', { viewBox: '0 0 400 370', class: 'fill', preserveAspectRatio: 'xMidYMid meet' });
      viz.appendChild(svg);
      svg.innerHTML = `
        <defs>
          <linearGradient id="c2melt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset=".5" stop-color="#ff9a3c"/><stop offset="1" stop-color="#e0532b"/></linearGradient>
          <linearGradient id="c2ingot" x1="0" x2="1"><stop offset="0" stop-color="#6f7e93"/><stop offset=".3" stop-color="#e6edf5"/><stop offset=".55" stop-color="#a7b5c7"/><stop offset="1" stop-color="#5d6b7f"/></linearGradient>
          <radialGradient id="c2glow"><stop offset="0" stop-color="#ffb347" stop-opacity=".5"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
        </defs>
        <ellipse cx="200" cy="295" rx="160" ry="80" fill="url(#c2glow)"/>
        <line x1="200" y1="0" x2="200" y2="262" class="rod" id="c2rod"/>
        <path id="c2ingot" fill="url(#c2ingot)" stroke="#5d6b7f" stroke-width="1"/>
        <path d="M123 262 L131 328 Q200 344 269 328 L277 262 Z" fill="url(#c2melt)"/>
        <ellipse cx="200" cy="262" rx="77" ry="7" fill="#ffe0a3"/>
        <path d="M116 246 L127 332 Q200 352 273 332 L284 246" class="crucible"/>
        <text x="226" y="34" class="spin">↻</text>
        <text x="200" y="366" class="caption" id="c2cap"></text>`;
      const rod = svg.querySelector('#c2rod'), ingot = svg.querySelector('#c2ingot'), cap = svg.querySelector('#c2cap');
      cap.textContent = api.pick('Melted silicon (super hot!)', 'Molten silicon, 1414 °C');

      /* inset: atoms freezing into a lattice */
      const inset = h('div', { class: 'inset' }, h('span', { class: 'inset-label' }, api.pick('Atoms', 'Zoom: atoms')));
      const body = h('div', { class: 'inset-body' });
      inset.appendChild(body); viz.appendChild(inset);
      const N = 6, atoms = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) atoms.push({ r, c, jx: Math.random() - 0.5, jy: Math.random() - 0.5, vx: 0, vy: 0 });
      let p = 0, said = false;
      const icv = api.canvas(body);
      const colSi = api.cssVar('si'), colWarm = api.cssVar('warm'), colLine = api.cssVar('line-strong');
      api.loop(dt => {
        const ctx = icv.ctx, w = icv.w, hh = icv.h; if (!w) return;
        ctx.clearRect(0, 0, w, hh);
        const sp = Math.min(w, hh) / N, ox = (w - sp * (N - 1)) / 2, oy = (hh - sp * (N - 1)) / 2;
        const frozen = Math.round(p * N);
        ctx.strokeStyle = colLine; ctx.lineWidth = 2;
        for (const a of atoms) {
          if (a.r >= frozen) continue;
          const x = ox + a.c * sp, y = oy + a.r * sp;
          if (a.c < N - 1) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sp, y); ctx.stroke(); }
          if (a.r < frozen - 1) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + sp); ctx.stroke(); }
        }
        for (const a of atoms) {
          const isFrozen = a.r < frozen;
          if (!isFrozen) {
            a.vx += (Math.random() - 0.5) * 8 * dt; a.vy += (Math.random() - 0.5) * 8 * dt;
            a.vx *= 0.96; a.vy *= 0.96;
            a.jx = Math.max(-0.6, Math.min(0.6, a.jx + a.vx * dt * 6)); a.jy = Math.max(-0.6, Math.min(0.6, a.jy + a.vy * dt * 6));
          }
          const x = ox + a.c * sp + (isFrozen ? 0 : a.jx * sp * 0.7), y = oy + a.r * sp + (isFrozen ? 0 : a.jy * sp * 0.7);
          ctx.fillStyle = isFrozen ? colSi : colWarm;
          ctx.beginPath(); ctx.arc(x, y, sp * 0.2, 0, Math.PI * 2); ctx.fill();
        }
      });

      function update(v) {
        p = v / 100;
        const L = p * 200, bottom = 262, top = bottom - L;
        const neck = Math.min(L, 14), sh = Math.min(Math.max(L - 14, 0), 26), w2 = Math.max(3, 44 * sh / 26);
        ingot.setAttribute('d', `M197,${top} L203,${top} L203,${top + neck} L${200 + w2},${top + neck + sh} L${200 + w2},${bottom} L${200 - w2},${bottom} L${200 - w2},${top + neck + sh} L197,${top + neck} Z`);
        rod.setAttribute('y2', top);
        sliceBtn.disabled = p < 1;
        if (p > 0.35 && !said) {
          said = true;
          api.say(api.pick('I\'m growing! Look in the little box: the atoms are lining up in neat rows.',
            'Liquid atoms (orange) move randomly. At the solid interface they lock into the seed\'s lattice (grey).'));
        }
        if (p >= 1) api.say(api.pick('Ta-da! A giant shiny crystal. Now let\'s slice it!', 'A single-crystal ingot. Every atom is part of one continuous lattice. Time to slice.'));
      }

      function slice() {
        svg.style.display = 'none'; inset.style.display = 'none';
        const view = h('div', { class: 'wafer-view fill', style: { position: 'absolute', justifyContent: 'center' } },
          h('div', { class: 'slices' }, Array.from({ length: 14 }, (_, i) => h('span', { style: { animationDelay: i * 0.05 + 's' } }))),
          h('div', { class: 'wafer', role: 'img', 'aria-label': 'A shiny silicon wafer with a grid of chips' }),
          h('p', { class: 'caption-html' }, api.pick('A wafer! Thin as a fingernail and shiny like a rainbow. Each little square will become a chip.',
            'A 300 mm wafer. Each square (a "die") becomes one chip after hundreds of processing steps.')));
        viz.appendChild(view);
        controls.innerHTML = '';
        controls.append(api.btn('↺ Grow another crystal', api.restart));
        api.say(api.pick('Slice, slice, slice! Now we have wafers to build on.', 'Hundreds of chips fit on one wafer. Now we need to make the silicon do something useful.'));
      }

      const sliceBtn = api.btn(api.pick('🔪 Slice into wafers', '🔪 Slice into wafers'), slice, 'primary');
      controls.append(api.slider({ label: api.pick('Pull up ↑', 'Pull & rotate'), min: 0, max: 100, value: 0, onInput: update, format: v => Math.round(v) + '%' }), sliceBtn);
      update(0);
  }

  /* ═════════ 3. Doping ═════════ */
  chapter({
    id: 'doping', short: 'Doping', kid: 'Magic dust', sil: 'crystal',
    text: {
      explorer: {
        title: 'A pinch of magic dust',
        sil: 'Choose a friend, then tap the atoms in my crystal!',
        body: [
          'In pure silicon, every atom holds hands with 4 neighbours. With all the hands busy, nobody is free to move, so electricity can\'t flow.',
          'Now add a tiny bit of <b>phosphorus</b>. It has 5 hands! One hand is left over, so a tiny <b>electron</b> can run free and carry electricity.',
          'Or add <b>boron</b>, which has only 3 hands. That leaves an empty spot, a <b>hole</b>. Neighbours hop into the hole, so the hole moves around too.',
          'Adding these helpers is called <b>doping</b>. It lets us decide exactly where electricity is allowed to go.',
        ],
        try: 'Pick phosphorus or boron, tap some atoms, then turn on the battery.',
      },
      deep: {
        title: 'Doping: engineering conductivity',
        sil: 'Add dopants, then turn on the electric field and watch the current meter.',
        body: [
          'Silicon has 4 valence electrons. In the crystal each one forms a covalent bond, so at room temperature pure (<i>intrinsic</i>) silicon has very few free carriers and conducts poorly. That is the "semi" in <b>semiconductor</b>.',
          'Replace a few Si atoms with <b>phosphorus</b> (5 valence electrons) and the 5th electron is only weakly bound, so it becomes a free carrier. This is <b>n-type</b> silicon (negative carriers).',
          'Replace them with <b>boron</b> (3 valence electrons) and one bond is missing an electron. That vacancy, a <b>hole</b>, acts like a positive charge that moves as neighbouring electrons hop in. This is <b>p-type</b>.',
          'In an electric field, electrons drift toward + and holes drift toward −, and both carry current. Where p-type meets n-type you get a <b>p–n junction</b>, the building block of diodes and transistors.',
        ],
        facts: [
          'Silicon has ≈ 5 × 10²² atoms/cm³. Typical doping is 10¹⁵–10¹⁹ dopant atoms/cm³.',
          'Just one dopant per ten million atoms makes silicon about 100,000× more conductive.',
          'Holes are slower than electrons in silicon (roughly 3× lower mobility).',
        ],
      },
    },
    mount(stage, api) {
      const { h } = api;
      const { viz, controls } = api.layout();
      const col = { si: api.cssVar('si'), p: api.cssVar('p'), b: api.cssVar('b'), e: api.cssVar('accent'), hole: api.cssVar('warm'), line: api.cssVar('line-strong'), ink: api.cssVar('ink'), muted: api.cssVar('muted'), soft: api.cssVar('accent-soft'), warmSoft: api.cssVar('warm-soft') };
      let tool = 'P', field = false, atoms = [], cols = 0, rows = 0, sp = 56, ox = 0, oy = 0, carriers = [], hover = -1, current = 0;
      const said = {};

      const cv = api.canvas(viz, (w, hh) => {
        sp = Math.max(42, Math.min(66, Math.min(w, hh) / 6.5));
        const nc = Math.max(4, Math.floor((w - sp * 0.6) / sp)), nr = Math.max(3, Math.floor((hh - sp * 0.9) / sp));
        const old = atoms, oldCols = cols;
        cols = nc; rows = nr; atoms = [];
        ox = (w - (cols - 1) * sp) / 2; oy = (hh - (rows - 1) * sp) / 2 + 8;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const prev = old.find(a => a.r === r && a.c === c && oldCols);
          atoms.push({ r, c, x: ox + c * sp, y: oy + r * sp, kind: prev ? prev.kind : 'Si' });
        }
        carriers = [];
        atoms.forEach((a, i) => { if (a.kind !== 'Si') spawn(i); });
      });

      function spawn(i) {
        const a = atoms[i];
        carriers.push({ type: a.kind === 'P' ? 'e' : 'h', owner: i, x: a.x + sp * 0.3, y: a.y - sp * 0.3, vx: 0, vy: 0 });
      }
      function setAtom(i) {
        const a = atoms[i];
        const kind = a.kind === tool ? 'Si' : tool;
        if (kind === a.kind) return;
        carriers = carriers.filter(c => c.owner !== i);
        a.kind = kind;
        if (kind !== 'Si') spawn(i);
        if (kind === 'P' && !said.p) { said.p = 1; api.say(api.pick('Phosphorus has 5 hands, so one electron is free! See the blue dot wiggling?', 'n-type: the 5th electron is free to wander (blue).')); }
        if (kind === 'B' && !said.b) { said.b = 1; api.say(api.pick('Boron has only 3 hands, so there is an empty spot: a <b>hole</b>! It wanders too.', 'p-type: a missing bond electron, a hole (orange ring), drifts as neighbours fill it.')); }
      }
      function pickAtom(e) {
        const r = cv.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        let best = -1, bd = sp * 0.8;
        atoms.forEach((a, i) => { const d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = i; } });
        return best;
      }
      cv.canvas.style.cursor = 'pointer';
      cv.canvas.addEventListener('click', e => { const i = pickAtom(e); if (i >= 0) setAtom(i); });
      cv.canvas.addEventListener('pointermove', e => { hover = pickAtom(e); });
      cv.canvas.addEventListener('pointerleave', () => { hover = -1; });

      const meterFill = h('div', { class: 'meter-fill' });
      const meter = h('div', { class: 'meter' }, h('span', {}, api.pick('Electricity', 'Current')), h('div', { class: 'meter-track' }, meterFill));

      api.loop((dt, t) => {
        const ctx = cv.ctx, w = cv.w, hh = cv.h; if (!w) return;
        ctx.clearRect(0, 0, w, hh);
        const left = ox - sp * 0.5, right = ox + (cols - 1) * sp + sp * 0.5;
        if (field) {
          ctx.fillStyle = col.soft; ctx.fillRect(left - 16, oy - sp * 0.6, 10, (rows - 1) * sp + sp * 1.2);
          ctx.fillStyle = col.warmSoft; ctx.fillRect(right + 6, oy - sp * 0.6, 10, (rows - 1) * sp + sp * 1.2);
          ctx.fillStyle = col.ink; ctx.font = '700 18px system-ui'; ctx.textAlign = 'center';
          ctx.fillText('−', left - 11, oy - sp * 0.7); ctx.fillText('+', right + 11, oy - sp * 0.7);
        }
        ctx.strokeStyle = col.line; ctx.lineWidth = 2;
        for (const a of atoms) {
          for (const [dc, dr] of [[1, 0], [0, 1]]) {
            if (a.c + dc >= cols || a.r + dr >= rows) continue;
            const bx = a.x + dc * sp, by = a.y + dr * sp, nx = dr * 3, ny = dc * 3;
            ctx.beginPath(); ctx.moveTo(a.x + nx, a.y + ny); ctx.lineTo(bx + nx, by + ny); ctx.moveTo(a.x - nx, a.y - ny); ctx.lineTo(bx - nx, by - ny); ctx.stroke();
          }
        }
        const R = sp * 0.27;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `700 ${Math.round(R * 0.8)}px system-ui`;
        atoms.forEach((a, i) => {
          ctx.fillStyle = a.kind === 'P' ? col.p : a.kind === 'B' ? col.b : col.si;
          ctx.beginPath(); ctx.arc(a.x, a.y, i === hover ? R * 1.12 : R, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText(a.kind, a.x, a.y + 1);
        });
        let ne = 0, nh = 0;
        for (const c of carriers) {
          const m = c.type === 'e' ? 1 : 0.55;
          c.vx += (Math.random() - 0.5) * 900 * dt * m; c.vy += (Math.random() - 0.5) * 900 * dt * m;
          if (field) c.vx += (c.type === 'e' ? 1 : -1) * 260 * dt * m;
          c.vx *= 0.9; c.vy *= 0.9;
          c.x += c.vx * dt; c.y += c.vy * dt;
          if (c.x > right) c.x = left; if (c.x < left) c.x = right;
          const top = oy - sp * 0.5, bot = oy + (rows - 1) * sp + sp * 0.5;
          if (c.y < top) { c.y = top; c.vy = Math.abs(c.vy); } if (c.y > bot) { c.y = bot; c.vy = -Math.abs(c.vy); }
          if (c.type === 'e') {
            ne++;
            ctx.fillStyle = col.e; ctx.shadowColor = col.e; ctx.shadowBlur = 8;
            ctx.beginPath(); ctx.arc(c.x, c.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
          } else {
            nh++;
            ctx.strokeStyle = col.hole; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(c.x, c.y, 5.5, 0, Math.PI * 2); ctx.stroke();
          }
        }
        const target = field ? Math.min(1, 0.02 + (ne + nh * 0.45) / 10) : 0;
        current += (target - current) * Math.min(1, dt * 4);
        meterFill.style.width = (current * 100).toFixed(1) + '%';
      });

      const toolSeg = api.seg([
        { value: 'P', label: api.pick('Phosphorus (5 hands)', 'Phosphorus → n') },
        { value: 'B', label: api.pick('Boron (3 hands)', 'Boron → p') },
      ], tool, v => { tool = v; }, 'Dopant');
      const fieldBtn = api.toggle(v => (v ? '🔋 Battery ON' : '🔋 Battery OFF'), false, v => {
        field = v;
        if (v && carriers.length === 0) api.say(api.pick('The battery is pushing… but nobody is free to move! Add some magic dust.', 'Field on, but intrinsic Si has almost no free carriers, so ~no current. Add dopants.'));
        else if (v) api.say(api.pick('Electricity is flowing! Electrons run toward +, holes drift toward −.', 'Drift current: electrons move toward +, holes toward −. Both add to the current.'));
      });
      controls.append(toolSeg, fieldBtn, meter, api.btn('↺ Reset', api.restart));
    },
  });

  /* ═════════ 4. Transistor ═════════ */
  chapter({
    id: 'transistor', short: 'Transistor', kid: 'The switch', sil: 'chip',
    text: {
      explorer: {
        title: 'The tiny switch',
        sil: 'Press the gate button. Can you turn on the light?',
        body: [
          'Now we use the magic dust to build a <b>transistor</b>: a switch with no moving parts.',
          'It has three parts: a <b>source</b> where the electrons start, a <b>drain</b> where they want to go, and a <b>gate</b> on top that works like a door.',
          'When the gate gets a little electricity, it pulls electrons into a thin path called the <b>channel</b>. The door opens and electricity flows! Take it away and the door closes.',
          'On or off. <b>1</b> or <b>0</b>. That\'s all a transistor does. It just does it unbelievably fast, and it is unbelievably small.',
        ],
        try: 'Press the gate button on and off and watch the light.',
      },
      deep: {
        title: 'The MOSFET',
        sil: 'Raise the gate voltage past the threshold and watch the channel appear.',
        body: [
          'The workhorse of every chip is the <b>MOSFET</b> (metal–oxide–semiconductor field-effect transistor). In an n-channel MOSFET, two heavily n-doped regions, the <b>source</b> and <b>drain</b>, sit in p-type silicon. Above the gap between them is a <b>gate</b> electrode, insulated by a very thin oxide.',
          'With the gate at 0 V, the p–n junctions block current, so the transistor is <b>off</b>. A positive gate voltage pushes holes away from the surface and pulls electrons toward it. Past the <b>threshold voltage</b> V<sub>t</sub>, a thin <i>inversion layer</i> of electrons forms an n-type channel that connects source and drain: <b>on</b>.',
          'Nothing moves except electrons, and the insulated gate draws almost no steady current. A <i>voltage</i> controls a <i>current</i>, so the MOSFET works as a switch and also as an amplifier.',
          'Pair an n-channel MOSFET with a p-channel one and you get <b>CMOS</b>, which uses power mainly while switching. That is why billions of them can run on a battery.',
        ],
        facts: [
          'First transistor: Bell Labs, 1947 (Bardeen, Brattain, Shockley).',
          'MOSFET invented 1959 at Bell Labs (Atalla &amp; Kahng).',
          'Modern gate insulators are about a nanometre thick, only a few atomic layers.',
        ],
      },
    },
    mount(stage, api) {
      const { s } = api;
      const { viz, controls } = api.layout();
      const svg = s('svg', { viewBox: '0 0 520 350', class: 'fill', preserveAspectRatio: 'xMidYMid meet' });
      viz.appendChild(svg);
      const add = (tag, attrs, txt) => svg.appendChild(s(tag, attrs, txt));

      const wire = add('path', { d: 'M135 150 V50 H385 V150', class: 'wire' });
      add('rect', { x: 306, y: 30, width: 24, height: 40, class: 'mask' });
      add('line', { x1: 312, y1: 38, x2: 312, y2: 62, class: 'plate thick' });
      add('line', { x1: 324, y1: 28, x2: 324, y2: 72, class: 'plate' });
      add('text', { x: 300, y: 24, class: 'tiny' }, '−'); add('text', { x: 338, y: 24, class: 'tiny' }, '+');
      const glow = add('circle', { cx: 200, cy: 50, r: 34, class: 'bulb-glow', opacity: 0 });
      const bulb = add('circle', { cx: 200, cy: 50, r: 16, class: 'bulb' });
      add('path', { d: 'M193 54 L197 44 L200 54 L203 44 L207 54', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, style: 'color:var(--muted)' });
      add('text', { x: 200, y: 92, class: 'tiny' }, api.pick('light', 'load'));

      add('rect', { x: 60, y: 150, width: 400, height: 170, rx: 6, class: 'p-type' });
      add('rect', { x: 80, y: 150, width: 110, height: 72, rx: 16, class: 'n-type' });
      add('rect', { x: 330, y: 150, width: 110, height: 72, rx: 16, class: 'n-type' });
      const holes = [];
      for (let i = 0; i < 22; i++) {
        let x, y;
        do { x = 70 + Math.random() * 380; y = 160 + Math.random() * 150; } while ((y < 228 && (x < 196 || x > 324)));
        holes.push({ el: add('circle', { cx: x, cy: y, r: 4, class: 'hole' }), x, y });
      }
      const channel = add('rect', { x: 190, y: 150, width: 140, height: 9, class: 'channel', opacity: 0 });
      add('rect', { x: 180, y: 137, width: 160, height: 13, class: 'oxide' });
      add('rect', { x: 180, y: 101, width: 160, height: 36, rx: 4, class: 'gate' });
      add('text', { x: 260, y: 124, class: 'lbl light' }, 'Gate');
      add('line', { x1: 260, y1: 101, x2: 260, y2: 82, class: 'wire', style: 'stroke:var(--ink)' });
      const term = add('circle', { cx: 260, cy: 75, r: 8, class: 'terminal' });
      add('text', { x: 135, y: 192, class: 'lbl' }, 'Source'); add('text', { x: 385, y: 192, class: 'lbl' }, 'Drain');
      if (api.deep) {
        add('text', { x: 135, y: 210, class: 'tiny' }, 'n⁺'); add('text', { x: 385, y: 210, class: 'tiny' }, 'n⁺');
        add('text', { x: 346, y: 147, class: 'tiny', style: 'text-anchor:start' }, '← oxide');
      }
      add('text', { x: 260, y: 343, class: 'caption' }, api.pick('silicon with boron dust (p-type)', 'p-type substrate (orange rings = holes)'));
      const chanLbl = add('text', { x: 260, y: 176, class: 'tiny', style: 'fill:var(--accent)', opacity: 0 }, api.pick('channel', 'inversion layer (n-channel)'));
      const vgLbl = api.deep ? add('text', { x: 274, y: 79, class: 'tiny', style: 'text-anchor:start' }, 'V_g = 0.00 V') : null;

      const PTS = [[135, 178], [185, 155], [335, 155], [385, 178], [385, 50], [135, 50], [135, 178]];
      const seglen = []; let total = 0;
      for (let i = 0; i < PTS.length - 1; i++) { const l = Math.hypot(PTS[i + 1][0] - PTS[i][0], PTS[i + 1][1] - PTS[i][1]); seglen.push(l); total += l; }
      const posAt = d => {
        d = ((d % total) + total) % total;
        for (let i = 0; i < seglen.length; i++) {
          if (d <= seglen[i]) { const f = d / seglen[i]; return [PTS[i][0] + (PTS[i + 1][0] - PTS[i][0]) * f, PTS[i][1] + (PTS[i + 1][1] - PTS[i][1]) * f]; }
          d -= seglen[i];
        }
        return PTS[0];
      };
      const NE = 30, electrons = Array.from({ length: NE }, () => add('circle', { r: 4, class: 'electron', opacity: 0 }));

      const VT = 0.45, VMAX = 1.2;
      let vg = 0, level = 0, target = 0, phase = 0, wasOn = false;
      const currentOf = v => (v > VT ? Math.pow((v - VT) / (VMAX - VT), 2) : 0);

      let plotDot = null;
      if (api.deep) {
        const inset = api.h('div', { class: 'inset wide' }, api.h('span', { class: 'inset-label' }, 'Current vs gate voltage'));
        const ps = s('svg', { viewBox: '0 0 180 100', class: 'inset-body', style: 'width:calc(100% - 12px);height:calc(100% - 28px)' });
        const X = v => 12 + v / VMAX * 160, Y = i => 88 - i * 76;
        ps.append(s('path', { d: 'M12 6 V88 H174', class: 'plot-axis' }));
        ps.append(s('line', { x1: X(VT), y1: 6, x2: X(VT), y2: 88, class: 'plot-vt' }));
        ps.append(s('text', { x: X(VT), y: 98, class: 'tiny', 'font-size': 9 }, 'V_t'));
        let d = ''; for (let v = 0; v <= VMAX + 1e-6; v += 0.02) d += (d ? 'L' : 'M') + X(v).toFixed(1) + ' ' + Y(currentOf(v)).toFixed(1);
        ps.append(s('path', { d, class: 'plot-line' }));
        plotDot = s('circle', { r: 4.5, class: 'plot-dot', cx: X(0), cy: Y(0) });
        ps.append(plotDot); inset.appendChild(ps); viz.appendChild(inset);
        plotDot._X = X; plotDot._Y = Y;
      }

      api.loop(dt => {
        level += (target - level) * Math.min(1, dt * 5);
        const I = api.deep ? level : level;
        channel.setAttribute('opacity', Math.min(1, I * 1.4).toFixed(2));
        chanLbl.setAttribute('opacity', I > 0.05 ? 1 : 0);
        glow.setAttribute('opacity', (I * 0.8).toFixed(2));
        bulb.style.fill = I > 0.05 ? `rgba(255,201,77,${0.3 + I * 0.7})` : '';
        wire.classList.toggle('on', I > 0.05);
        const fieldAmt = api.deep ? Math.min(1, vg / VT) : level;
        holes.forEach(o => {
          const under = o.x > 186 && o.x < 334 && o.y < 230;
          o.el.setAttribute('cy', (o.y + (under ? fieldAmt * 34 : 0)).toFixed(1));
        });
        phase += dt * (40 + I * 140) * (I > 0.02 ? 1 : 0);
        electrons.forEach((e, i) => {
          const [x, y] = posAt(phase + (i / NE) * total);
          e.setAttribute('cx', x.toFixed(1)); e.setAttribute('cy', y.toFixed(1));
          e.setAttribute('opacity', I > 0.02 ? Math.min(1, 0.35 + I).toFixed(2) : 0);
        });
        if (plotDot) { plotDot.setAttribute('cx', plotDot._X(vg)); plotDot.setAttribute('cy', plotDot._Y(currentOf(vg))); }
      });

      if (api.young) {
        const b = api.toggle(v => (v ? '🚪 Gate: ON' : '🚪 Gate: OFF'), false, v => {
          target = v ? 1 : 0; term.classList.toggle('on', v);
          api.say(v ? 'Click! The door is open. Electrons flow and the light turns <b>ON</b>. That\'s a <b>1</b>!'
            : 'Door closed. No electrons can pass. Light <b>OFF</b>. That\'s a <b>0</b>.');
        });
        b.classList.add('big');
        controls.append(b);
      } else {
        const pill = api.h('span', { class: 'pill' }, 'OFF');
        const read = api.h('span', { class: 'readout' }, 'I_D = 0.00');
        controls.append(api.slider({
          label: 'Gate voltage V_g', min: 0, max: VMAX, step: 0.01, value: 0, format: v => v.toFixed(2) + ' V',
          onInput: v => {
            vg = v; target = currentOf(v);
            const on = v > VT;
            term.classList.toggle('on', on);
            pill.textContent = on ? 'ON' : 'OFF'; pill.classList.toggle('on', on);
            read.innerHTML = `I<sub>D</sub> = <b>${target.toFixed(2)}</b> (relative)`;
            if (vgLbl) vgLbl.textContent = `V_g = ${v.toFixed(2)} V`;
            if (on !== wasOn) {
              wasOn = on;
              api.say(on ? 'Past V<sub>t</sub> = 0.45 V the inversion layer forms. The channel conducts and the transistor is ON.' : 'Below threshold there is no channel and almost no current. OFF.');
            }
          },
        }), pill, read);
      }
    },
  });
})();
