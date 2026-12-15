/* Chapters 9–10: shrinking & Moore's law → GPUs and parallelism */
(function () {
  'use strict';
  const { chapter } = STT;

  const fmtLen = m => {
    const u = [[1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm']];
    for (const [f, n] of u) if (m >= f * 0.999) { const v = m / f; return (v >= 10 ? Math.round(v) : v.toFixed(1)) + ' ' + n; }
    return (m / 1e-9).toFixed(2) + ' nm';
  };
  const fmtCount = n => {
    if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + ' billion';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + ' million';
    return n.toLocaleString('en-US');
  };

  /* ═════════ 9. Scaling ═════════ */
  chapter({
    id: 'scaling', short: 'Scaling', kid: 'Tiny!', sil: 'chip',
    text: {
      explorer: {
        title: 'Smaller, smaller, smaller',
        sil: 'Drag the slider to shrink down. How small can we go?',
        body: [
          'The very first transistor, built in 1947, was about the size of your thumb.',
          'Engineers kept making them smaller and smaller. Today a chip the size of your fingernail can hold <b>more than 10 billion</b> transistors. That\'s more than the number of people on Earth!',
          'They\'re so tiny that more than a thousand would fit side by side across one hair. They are even smaller than a virus! They\'re printed with light, layer after layer, like the world\'s most careful stamp.',
        ],
        try: 'Drag the zoom slider, then open "Through time".',
      },
      deep: {
        title: 'Scaling: Moore\'s law',
        sil: 'Zoom through nine powers of ten, then look at 75 years of transistor counts.',
        body: [
          'In 1965 Gordon Moore noticed that the number of transistors on a chip was doubling every year. In 1975 he revised that to about every 2 years. This trend, <b>Moore\'s law</b>, held for five decades and powers this whole story.',
          'Chips are made by <b>photolithography</b>: a pattern is projected with light onto a light-sensitive coating on the wafer, then etched, doped and filled with metal, layer after layer. The most advanced factories use <b>extreme ultraviolet</b> light (13.5 nm wavelength) to print the finest features.',
          'Names like "3 nm" are now marketing labels. Real gate pitches are around 40–50 nm. Still, the smallest features are only a few dozen atoms wide, and transistors are no longer flat: fins and stacked nanosheets let the gate wrap around the channel.',
          'Smaller transistors are faster, cheaper and more power-efficient, until physics (heat, leakage, quantum tunnelling) pushes back. That is one reason the next chapter turns to <b>parallelism</b>.',
        ],
        facts: [
          'Intel 4004 (1971): 2,300 transistors · Apple M1 (2020): 16 billion · NVIDIA B200 (2024): 208 billion.',
          'A human hair (~70 µm) is as wide as about 1,500 modern transistors side by side.',
        ],
      },
    },
    mount(stage, api) {
      const { h } = api;
      const { viz, controls } = api.layout();
      const zoomView = h('div', { class: 'fill' });
      const timeView = h('div', { class: 'fill viz scroll center', hidden: true });
      viz.append(zoomView, timeView);

      /* ── zoom ── */
      const OBJ = [
        { s: 0.18, name: api.pick('your hand ✋', 'a hand (18 cm)'), draw: 'hand' },
        { s: 0.012, name: api.pick('a computer chip', 'a chip die (~1 cm)'), draw: 'chip' },
        { s: 7e-5, name: api.pick('one hair', 'a human hair (~70 µm)'), draw: 'hair' },
        { s: 8e-6, name: api.pick('a red blood cell', 'a red blood cell (~8 µm)'), draw: 'rbc' },
        { s: 1.5e-6, name: api.pick('a tiny bacterium', 'a bacterium (~1.5 µm)'), draw: 'bact' },
        { s: 1e-7, name: api.pick('a virus', 'a virus (~100 nm)'), draw: 'virus' },
        { s: 4.5e-8, name: api.pick('ONE transistor!', 'one transistor (~45 nm gate pitch)'), draw: 'tr' },
        { s: 2e-9, name: api.pick('DNA, the recipe of life', 'a DNA double helix (2 nm wide)'), draw: 'dna' },
        { s: 2.2e-10, name: api.pick('one silicon atom', 'a silicon atom (~0.2 nm)'), draw: 'atom' },
      ];
      const col = { sand: api.cssVar('sand'), chip: api.cssVar('chip'), pin: api.cssVar('pin'), o: api.cssVar('o'), b: api.cssVar('b'), p: api.cssVar('p'), si: api.cssVar('si'), accent: api.cssVar('accent'), warm: api.cssVar('warm'), ink: api.cssVar('ink'), muted: api.cssVar('muted'), line: api.cssVar('line-strong'), hair: api.isDark ? '#8a6a4a' : '#6b4a2b' };
      const L0 = Math.log10(0.5), L1 = Math.log10(1e-9);
      let z = 0, auto = false, lastBest = -1;
      const cv = api.canvas(zoomView);

      function shape(ctx, o, cx, cy, d, W, H) {
        ctx.save();
        switch (o.draw) {
          case 'hand': ctx.font = `${d}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✋', cx, cy); break;
          case 'chip': {
            ctx.fillStyle = col.pin;
            for (let i = 0; i < 8; i++) { const p = cx - d / 2 + d * (i + 0.5) / 8 - d * 0.02; ctx.fillRect(p, cy - d * 0.62, d * 0.04, d * 0.14); ctx.fillRect(p, cy + d * 0.48, d * 0.04, d * 0.14); }
            ctx.fillStyle = col.chip; ctx.beginPath(); ctx.roundRect(cx - d / 2, cy - d / 2, d, d, d * 0.08); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
            for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(cx - d / 2 + d * i / 8, cy - d / 2); ctx.lineTo(cx - d / 2 + d * i / 8, cy + d / 2); ctx.moveTo(cx - d / 2, cy - d / 2 + d * i / 8); ctx.lineTo(cx + d / 2, cy - d / 2 + d * i / 8); ctx.stroke(); }
            break;
          }
          case 'hair': {
            const g = ctx.createLinearGradient(0, cy - d / 2, 0, cy + d / 2);
            g.addColorStop(0, col.hair); g.addColorStop(0.45, '#a07850'); g.addColorStop(1, col.hair);
            ctx.fillStyle = g; ctx.fillRect(-W, cy - d / 2, W * 3, d);
            ctx.strokeStyle = 'rgba(0,0,0,.15)';
            for (let x = -d; x < W + d; x += d * 0.35) { ctx.beginPath(); ctx.moveTo(x, cy - d / 2); ctx.lineTo(x + d * 0.2, cy + d / 2); ctx.stroke(); }
            break;
          }
          case 'rbc': {
            ctx.fillStyle = col.o; ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(cx, cy, d * 0.22, 0, Math.PI * 2); ctx.fill();
            break;
          }
          case 'bact': {
            ctx.fillStyle = col.b; ctx.beginPath(); ctx.roundRect(cx - d / 2, cy - d / 5, d, d / 2.5, d / 5); ctx.fill();
            break;
          }
          case 'virus': {
            ctx.strokeStyle = col.p; ctx.lineWidth = Math.max(1, d * 0.04);
            for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * d * 0.38, cy + Math.sin(a) * d * 0.38); ctx.lineTo(cx + Math.cos(a) * d * 0.52, cy + Math.sin(a) * d * 0.52); ctx.stroke(); }
            ctx.fillStyle = col.p; ctx.beginPath(); ctx.arc(cx, cy, d * 0.38, 0, Math.PI * 2); ctx.fill();
            break;
          }
          case 'tr': {
            ctx.fillStyle = col.si; for (let i = 0; i < 3; i++) ctx.fillRect(cx - d * 0.36 + i * d * 0.3, cy - d / 2, d * 0.12, d);
            ctx.fillStyle = col.warm; ctx.globalAlpha = 0.9; ctx.fillRect(cx - d / 2, cy - d * 0.12, d, d * 0.24); ctx.globalAlpha = 1;
            break;
          }
          case 'dna': {
            ctx.lineWidth = Math.max(1, d * 0.12);
            for (const [ph, c] of [[0, col.accent], [Math.PI, col.warm]]) {
              ctx.strokeStyle = c; ctx.beginPath();
              for (let x = -10; x <= W + 10; x += 3) { const y = cy + Math.sin(x / (d * 1.7) + ph) * d / 2; if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
              ctx.stroke();
            }
            break;
          }
          case 'atom': {
            const g = ctx.createRadialGradient(cx - d * 0.15, cy - d * 0.15, d * 0.05, cx, cy, d / 2);
            g.addColorStop(0, '#dfe7f2'); g.addColorStop(1, col.si);
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.fill();
            break;
          }
        }
        ctx.restore();
      }

      api.loop(dt => {
        if (auto) { z = Math.min(1, z + dt * 0.08); zoomSlider.set(Math.round(z * 1000)); if (z >= 1) { auto = false; autoBtn.set(false); } }
        const ctx = cv.ctx, W = cv.w, H = cv.h; if (!W || zoomView.hidden) return;
        ctx.clearRect(0, 0, W, H);
        const view = Math.pow(10, L0 + (L1 - L0) * z);
        const cx = W / 2, cy = H / 2 - 10;
        let best = -1, bestScore = 1e9;
        OBJ.forEach((o, i) => {
          const d = o.s / view * W;
          const k = Math.log10(d / (0.45 * Math.min(W, H)));
          const a = Math.max(0, 1 - Math.abs(k) / 0.9);
          if (Math.abs(k) < bestScore) { bestScore = Math.abs(k); best = i; }
          if (a <= 0.01) return;
          ctx.globalAlpha = a; shape(ctx, o, cx, cy, d, W, H); ctx.globalAlpha = 1;
        });
        const o = OBJ[best];
        ctx.fillStyle = col.ink; ctx.font = '650 18px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(o.name, cx, 34);
        const barPx = W * 0.25;
        ctx.strokeStyle = col.muted; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - barPx / 2, H - 26); ctx.lineTo(cx + barPx / 2, H - 26); ctx.moveTo(cx - barPx / 2, H - 32); ctx.lineTo(cx - barPx / 2, H - 20); ctx.moveTo(cx + barPx / 2, H - 32); ctx.lineTo(cx + barPx / 2, H - 20); ctx.stroke();
        ctx.fillStyle = col.muted; ctx.font = '13px ui-monospace, Menlo, monospace';
        ctx.fillText(fmtLen(view * 0.25), cx, H - 36);
        if (best !== lastBest) {
          lastBest = best;
          const msgs = api.young
            ? ['That\'s your hand. Now let\'s shrink!', 'A computer chip. Billions of switches live in there!', 'One single hair. Look how thick it seems now!', 'A red blood cell. Even smaller than a hair!', 'A tiny bacterium.', 'A virus, way too small to see even with a normal microscope.', 'THIS is one transistor. It\'s even smaller than a virus!', 'DNA, the recipe inside every living thing.', 'One single silicon atom. You can\'t get much smaller!']
            : ['18 cm. Watch the scale bar as we zoom.', 'A ~1 cm die can hold tens of billions of transistors.', '70 µm. About 1,500 transistors fit across this.', '8 µm. Still ~170× wider than a transistor.', 'Bacteria: ~1–2 µm.', 'Viruses: ~20–300 nm.', 'A modern transistor cell (~45 nm). The fins (grey) are a few nm wide and the gate (orange) wraps them.', 'DNA: 2 nm. The finest transistor features are approaching this.', 'Si atoms are ~0.235 nm apart. A fin is only ~20–30 atoms wide.'];
          api.say(msgs[best]);
        }
      });

      const zoomSlider = api.slider({ label: 'Zoom', min: 0, max: 1000, value: 0, format: () => '', onInput: v => { z = v / 1000; auto = false; autoBtn.set(false); } });
      const autoBtn = api.toggle(v => (v ? '⏸ Stop' : '▶ Auto-zoom'), false, v => { auto = v; if (v && z >= 1) z = 0; });

      /* ── through time ── */
      const CHIPS = [
        [1947, 'First transistor', 1], [1971, 'Intel 4004', 2300], [1978, 'Intel 8086', 29000], [1989, 'Intel 486', 1.2e6],
        [1993, 'Pentium', 3.1e6], [2000, 'Pentium 4', 4.2e7], [2006, 'Core 2 Duo', 2.91e8], [2012, 'Core i7 (Ivy Bridge)', 1.4e9],
        [2016, 'NVIDIA P100', 1.53e10, 1], [2020, 'Apple M1', 1.6e10], [2022, 'NVIDIA H100', 8e10, 1], [2024, 'NVIDIA B200', 2.08e11, 1],
      ];
      const MAX = Math.log10(2.08e11);
      const pct = n => Math.max(0.8, Math.log10(n) / MAX * 100);
      const fills = [];
      const bars = h('div', { class: 'bars' }, CHIPS.map(([y, n, c, gpu]) => {
        const f = h('div', { class: 'bar-fill' + (gpu ? ' gpu' : '') }, h('span', { class: 'bar-num' }, fmtCount(c)));
        fills.push([f, pct(c)]);
        return h('div', { class: 'bar-row' }, h('span', { class: 'yr' }, String(y)), h('span', { class: 'nm', title: n }, n), h('div', { class: 'bar-track' }, f));
      }));
      const tracksNote = h('div', { class: 'legend' },
        h('span', {}, h('i', { style: { background: 'var(--accent)' } }), 'CPU / first transistor'),
        h('span', {}, h('i', { style: { background: 'var(--warm)' } }), 'GPU'),
        h('span', {}, api.pick('Each step to the right = 10× more', 'Log scale: each gridline step = 10×')));
      const timeWrap = h('div', { style: { width: '100%', maxWidth: '820px' } }, h('h3', { style: { margin: '0 0 22px', fontSize: '16px' } }, 'Transistors on one chip'), bars, tracksNote);
      timeView.append(timeWrap);
      let marker = null;
      function placeMarker() {
        const track = bars.querySelector('.bar-track');
        if (!track) return;
        const off = track.offsetLeft, frac = Math.log10(8.1e9) / MAX;
        if (!marker) { marker = h('div', { class: 'people' }, h('span', {}, api.pick('people on Earth', '≈ 8.1 billion people'))); bars.appendChild(marker); }
        marker.style.left = (off + track.offsetWidth * frac) + 'px';
      }
      api.observe(bars, () => { if (!timeView.hidden) placeMarker(); });

      const tabs = api.seg([{ value: 'zoom', label: api.pick('🔍 Zoom in', '🔍 Powers of ten') }, { value: 'time', label: '📈 Through time' }], 'zoom', v => {
        zoomView.hidden = v !== 'zoom'; timeView.hidden = v !== 'time';
        zoomSlider.hidden = autoBtn.hidden = v !== 'zoom';
        if (v === 'time') {
          fills.forEach(([f]) => { f.style.width = '0'; });
          requestAnimationFrame(() => requestAnimationFrame(() => fills.forEach(([f, p], i) => { f.style.transitionDelay = i * 0.06 + 's'; f.style.width = p + '%'; })));
          requestAnimationFrame(placeMarker);
          api.say(api.pick('From 1 switch to 208 billion! The green line is how many people live on Earth.', 'Roughly a doubling every two years for 50 years: that\'s ~10× every 7 years, a straight line on a log scale.'));
        }
      }, 'View');
      controls.append(tabs, zoomSlider, autoBtn);
    },
  });

  /* ═════════ 10. GPU ═════════ */
  chapter({
    id: 'gpu', short: 'GPU', kid: 'Helpers', sil: 'chip',
    text: {
      explorer: {
        title: 'Many helpers: the GPU',
        sil: 'Press Race! One super-fast painter against thousands of helpers.',
        body: [
          'A CPU is like one super-smart chef who can cook anything, one dish at a time, very fast.',
          'But some jobs are simple and HUGE, like colouring every dot on a screen. A screen has millions of dots!',
          'A <b>GPU</b> (Graphics Processing Unit) is built from the very same tiny transistors, but arranged as <b>thousands of simple helpers</b>. Each helper colours its own dot, all at the same time. Together they finish in a flash!',
          'Later, people discovered that thinking machines need exactly this kind of huge, simple, all-at-once maths.',
        ],
        try: 'Press Race and watch both pictures fill in.',
      },
      deep: {
        title: 'Parallelism: the GPU',
        sil: 'Same transistors, different architecture: less cleverness per core, many more cores.',
        body: [
          'A CPU core is built for <b>latency</b>: finishing one stream of instructions as fast as possible. It spends transistors on big caches, branch predictors and out-of-order execution. A desktop CPU has roughly 8–24 such cores.',
          'A GPU is built for <b>throughput</b>. It packs thousands of simpler arithmetic units, grouped so that dozens of them run the <b>same instruction on different data</b> at once (SIMD/SIMT). Graphics is <i>embarrassingly parallel</i>: each pixel\'s colour can be computed independently.',
          'Neural networks turned out to be the same kind of problem. Their core operation is <b>matrix multiplication</b>: millions of independent multiply-adds. Modern GPUs add <b>tensor cores</b> that multiply small matrices in a single step.',
          'In 2012 a neural network trained on two gaming GPUs (<b>AlexNet</b>) won the ImageNet image-recognition contest by a wide margin. That was the spark of the modern AI boom.',
        ],
        facts: [
          'NVIDIA H100: 80 billion transistors and 16,896 FP32 CUDA cores.',
          'Top AI chips perform ~10¹⁵ (a quadrillion) low-precision operations per second.',
        ],
      },
    },
    mount(stage, api) {
      const { h } = api;
      const { viz, controls } = api.layout();
      const GW = 120, GH = 75, NPIX = GW * GH, HELPERS = 2048, CPU_RATE = 30, GPU_EVERY = 6;
      const blank = api.isDark ? [36, 39, 46] : [236, 233, 226];
      const target = new Uint8ClampedArray(NPIX * 4);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        const u = x / GW, v = y / GH, i = (y * GW + x) * 4;
        let c = [120 + 135 * v, 170 + 30 * v, 235 - 85 * v];
        if (Math.hypot(u - 0.72, (v - 0.32) * GH / GW) < 0.08) c = [255, 214, 90];
        const hill1 = 0.62 + 0.07 * Math.sin(u * 6.5 + 0.5), hill2 = 0.74 + 0.05 * Math.sin(u * 9 + 2);
        if (v > hill1) c = [104, 170, 118];
        if (v > hill2) c = [70, 135, 96];
        const gx = (u - 0.3) * GW / GH, gy = v - 0.7;
        if (Math.hypot(gx, gy * 1.15) < 0.075) {
          c = [227, 196, 141];
          if (Math.hypot(gx + 0.022, gy + 0.012) < 0.011 || Math.hypot(gx - 0.022, gy + 0.012) < 0.011) c = [42, 33, 24];
          if (Math.abs(Math.hypot(gx, gy + 0.005) - 0.03) < 0.006 && gy > 0.012) c = [42, 33, 24];
        }
        target.set([c[0], c[1], c[2], 255], i);
      }

      const mkPanel = (title, sub) => {
        const timer = h('span', { class: 'timer' }, '0.0 s');
        const box = h('div', { class: 'race-canvas' });
        const panel = h('div', { class: 'race-panel' }, h('div', { class: 'race-head' }, h('div', {}, h('b', {}, title), h('br'), h('span', {}, sub)), timer), box);
        const img = new ImageData(GW, GH);
        for (let i = 0; i < NPIX; i++) img.data.set([...blank, 255], i * 4);
        const off = document.createElement('canvas'); off.width = GW; off.height = GH;
        return { panel, box, timer, img, off, idx: 0, t: 0, done: false };
      };
      const cpu = mkPanel(api.pick('CPU: 1 super-fast painter', 'CPU: 1 fast core'), api.pick('one dot at a time', 'sequential, ~30 px per frame'));
      const gpu = mkPanel(api.pick(`GPU: ${HELPERS.toLocaleString()} helpers`, `GPU: ${HELPERS.toLocaleString()} simple cores`), api.pick('each helper is slower, but they all work at once', `each core paints 1 px every ${GPU_EVERY} frames, all in parallel`));
      viz.append(h('div', { class: 'race' }, cpu.panel, gpu.panel));
      const cvC = api.canvas(cpu.box), cvG = api.canvas(gpu.box);
      let racing = false, frame = 0, finished = false;

      function blit(p, cv, cursor) {
        const ctx = cv.ctx; if (!cv.w) return;
        p.off.getContext('2d').putImageData(p.img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        const sc = Math.min(cv.w / GW, cv.h / GH), w = GW * sc, hh = GH * sc, ox = (cv.w - w) / 2, oy = (cv.h - hh) / 2;
        ctx.clearRect(0, 0, cv.w, cv.h);
        ctx.drawImage(p.off, ox, oy, w, hh);
        if (cursor != null && cursor < NPIX) {
          const x = cursor % GW, y = Math.floor(cursor / GW);
          ctx.strokeStyle = '#ff3b6b'; ctx.lineWidth = 2;
          ctx.strokeRect(ox + x * sc - 3, oy + y * sc - 3, sc + 6, sc + 6);
        }
      }
      const paint = (p, i) => { p.img.data.set(target.subarray(i * 4, i * 4 + 4), i * 4); };
      const BATCHES = Math.ceil(NPIX / HELPERS);

      api.loop(dt => {
        if (racing) {
          frame++;
          if (!cpu.done) {
            for (let k = 0; k < CPU_RATE && cpu.idx < NPIX; k++) paint(cpu, cpu.idx++);
            cpu.t += dt; cpu.timer.textContent = cpu.t.toFixed(1) + ' s';
            if (cpu.idx >= NPIX) cpu.done = true;
          }
          if (!gpu.done) {
            gpu.t += dt; gpu.timer.textContent = gpu.t.toFixed(1) + ' s';
            if (frame % GPU_EVERY === 0) {
              const b = gpu.idx++;
              for (let i = b; i < NPIX; i += BATCHES) paint(gpu, i);
              if (gpu.idx >= BATCHES) { gpu.done = true; gpu.timer.classList.add('win'); api.say(api.pick('The helpers finished already! The single painter is still going…', `GPU done in ${BATCHES} parallel steps. The CPU still has ~${Math.round((NPIX - cpu.idx) / CPU_RATE)} frames to go.`)); }
            }
          }
          if (cpu.done && gpu.done && !finished) {
            finished = true; racing = false;
            const ratio = (cpu.t / Math.max(0.01, gpu.t)).toFixed(0);
            api.say(api.pick(`The helpers won by a mile, about <b>${ratio}× faster</b>! Each helper is slower, but there are SO many of them.`,
              `GPU ≈ <b>${ratio}×</b> faster here, even though each GPU core is far slower per pixel than the CPU. Throughput beats latency for parallel work.`));
            raceBtn.textContent = '↺ Race again';
          }
        }
        blit(cpu, cvC, racing && !cpu.done ? cpu.idx : null);
        blit(gpu, cvG, null);
      });

      const raceBtn = api.btn('🏁 Race!', () => {
        if (finished || racing) { api.restart(); return; }
        racing = true; raceBtn.textContent = '…racing';
      }, 'primary big');
      controls.append(raceBtn, h('span', { class: 'readout' }, `${NPIX.toLocaleString()} ${api.pick('dots to colour', 'pixels')}`));
    },
  });
})();
