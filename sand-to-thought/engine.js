/* From Sand to Thought — engine: navigation, Sil, helpers shared by every chapter. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  /* ── tiny DOM helpers ─────────────────────────────── */
  function setProps(el, props) {
    if (!props) return;
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  function add(el, kids) {
    for (const k of kids.flat(Infinity)) {
      if (k == null || k === false) continue;
      el.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k)));
    }
    return el;
  }
  function el(tag, props, ...kids) { const e = document.createElement(tag); setProps(e, props); return add(e, kids); }
  function sv(tag, props, ...kids) { const e = document.createElementNS(NS, tag); setProps(e, props); return add(e, kids); }

  function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim(); }
  function rgb(n) {
    let x = cssVar(n).replace('#', '');
    if (x.length === 3) x = x.split('').map(c => c + c).join('');
    const i = parseInt(x, 16);
    return [(i >> 16) & 255, (i >> 8) & 255, i & 255];
  }
  /* three.js is loaded lazily, only when a 3D chapter opens */
  let threeP = null;
  const loadThree = () => threeP || (threeP = import('./vendor/three.module.min.js').catch(e => { threeP = null; throw e; }));
  const webgl = (() => {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (e) { return false; }
  })();
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
  const reducedMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isDark = () => { const t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : darkMQ.matches; };

  /* ── Sil, our narrator ────────────────────────────── */
  function silSVG(form) {
    let body = '', eye = '#2a2118';
    if (form === 'grain') {
      body = '<path d="M52 13C75 12 90 31 88 53C87 75 69 90 47 88C25 87 10 71 12 49C13 28 30 14 52 13Z" style="fill:var(--sand);stroke:var(--sand-dark)" stroke-width="2.5"/>' +
        '<g style="fill:var(--sand-dark)" opacity=".5"><circle cx="30" cy="33" r="2"/><circle cx="71" cy="73" r="2.4"/><circle cx="74" cy="33" r="1.6"/><circle cx="24" cy="66" r="1.5"/></g>';
    } else if (form === 'crystal') {
      body = '<polygon points="50,9 86,30 86,70 50,91 14,70 14,30" style="fill:var(--si);stroke:var(--si-dark)" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<path d="M50 9V24M86 30L72 37M14 30L28 37" stroke="#fff" stroke-width="2" opacity=".5"/>';
    } else {
      let pins = '';
      for (let i = 0; i < 4; i++) {
        const p = 30 + i * 13.3;
        pins += `<rect x="${p - 2.5}" y="10" width="5" height="12" rx="1.5"/><rect x="${p - 2.5}" y="78" width="5" height="12" rx="1.5"/>` +
          `<rect x="10" y="${p - 2.5}" width="12" height="5" rx="1.5"/><rect x="78" y="${p - 2.5}" width="12" height="5" rx="1.5"/>`;
      }
      if (form === 'spark') {
        body += '<circle class="sil-halo" cx="50" cy="50" r="47" fill="none" style="stroke:var(--accent)" stroke-width="2"/>';
        body += '<g style="fill:var(--accent)">' + [0, 60, 120, 180, 240, 300].map(a => {
          const r = a * Math.PI / 180; return `<circle cx="${(50 + 47 * Math.cos(r)).toFixed(1)}" cy="${(50 + 47 * Math.sin(r)).toFixed(1)}" r="3.2"/>`;
        }).join('') + '</g>';
      }
      body += `<g style="fill:var(--pin)">${pins}</g><rect x="20" y="20" width="60" height="60" rx="10" style="fill:var(--chip)"/>`;
      eye = '#ffffff';
    }
    const face = `<g class="sil-eyes" fill="${eye}"><circle cx="40" cy="47" r="4.6"/><circle cx="60" cy="47" r="4.6"/></g>` +
      `<path d="M41 59 Q50 66 59 59" fill="none" stroke="${eye}" stroke-width="3.2" stroke-linecap="round"/>` +
      '<circle cx="31" cy="57" r="4" fill="#ff7a8a" opacity=".35"/><circle cx="69" cy="57" r="4" fill="#ff7a8a" opacity=".35"/>';
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${body}${face}</svg>`;
  }

  /* ── state ────────────────────────────────────────── */
  const chapters = [];
  const MODES = ['explorer', 'deep'];
  let mode = null, index = 0, cleanups = [], bubbleEl = null, modeSeg = null, dots = [];
  const $ = id => document.getElementById(id);

  function runCleanups() {
    const c = cleanups; cleanups = [];
    c.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }

  function say(text) {
    if (!bubbleEl) return;
    bubbleEl.classList.remove('pop'); void bubbleEl.offsetWidth;
    bubbleEl.innerHTML = text; bubbleEl.classList.add('pop');
  }

  /* ── widgets handed to chapters ───────────────────── */
  function btn(label, onClick, cls) {
    return el('button', { class: 'btn ' + (cls || ''), type: 'button', onClick }, label);
  }
  function toggle(label, on, onChange) {
    const b = el('button', { class: 'btn toggle', type: 'button', 'aria-pressed': String(!!on) });
    const lab = typeof label === 'function' ? label : () => label;
    b.textContent = lab(!!on);
    b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.set(v); onChange(v); });
    b.set = v => { b.setAttribute('aria-pressed', String(!!v)); b.textContent = lab(!!v); };
    return b;
  }
  function seg(options, value, onChange, label) {
    const wrap = el('div', { class: 'seg', role: 'group', 'aria-label': label || '' });
    const btns = options.map(o => {
      const b = el('button', { type: 'button', 'aria-pressed': String(o.value === value) }, o.label);
      b.addEventListener('click', () => { set(o.value); onChange(o.value); });
      wrap.appendChild(b); return b;
    });
    function set(v) { options.forEach((o, i) => btns[i].setAttribute('aria-pressed', String(o.value === v))); }
    wrap.set = set;
    return wrap;
  }
  function slider(o) {
    const fmt = v => (o.format ? o.format(v) : String(v));
    const out = el('output', {}, fmt(o.value));
    const inp = el('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: o.value, 'aria-label': o.label });
    inp.addEventListener('input', () => { const v = parseFloat(inp.value); out.textContent = fmt(v); if (o.onInput) o.onInput(v); });
    const wrap = el('label', { class: 'slider ' + (o.cls || '') }, el('span', { class: 'slider-label' }, o.label), inp, out);
    wrap.input = inp;
    wrap.set = v => { inp.value = v; out.textContent = fmt(v); };
    return wrap;
  }
  /* a button that is "on" only while pressed (for SET/RESET style inputs) */
  function holdButton(label, onChange, cls) {
    const b = el('button', { class: 'btn ' + (cls || ''), type: 'button' }, label);
    let down = false;
    const set = v => { if (v === down) return; down = v; b.classList.toggle('held', v); onChange(v); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture && b.setPointerCapture(e.pointerId); set(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, () => set(false)));
    b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); set(true); } });
    b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') set(false); });
    b.addEventListener('blur', () => set(false));
    return b;
  }

  function makeApi(stage) {
    const api = {
      mode, deep: mode === 'deep', young: mode === 'explorer', isDark: isDark(), reduced: reducedMQ.matches,
      h: el, s: sv, cssVar, rgb, btn, toggle, seg, slider, holdButton, silSVG,
      webgl, three: loadThree,
      /* true until this chapter is torn down: async work checks it before touching the stage */
      alive: (() => { let a = true; cleanups.push(() => { a = false; }); return () => a; })(),
      say,
      pick: (young, deep) => (mode === 'deep' ? deep : young),
      onCleanup(fn) { cleanups.push(fn); },
      restart() { render(); },
      goto(i) { go(i, mode); },
      switchMode() { go(index, mode === 'deep' ? 'explorer' : 'deep'); },
      loop(fn) {
        let id = 0, last = performance.now(), alive = true;
        const tick = t => {
          if (!alive) return;
          const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
          fn(dt, t);
          id = requestAnimationFrame(tick);
        };
        id = requestAnimationFrame(tick);
        const stop = () => { alive = false; cancelAnimationFrame(id); };
        cleanups.push(stop);
        return stop;
      },
      timeout(fn, ms) { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id; },
      layout() {
        const viz = el('div', { class: 'viz' });
        const controls = el('div', { class: 'controls' });
        stage.append(viz, controls);
        return { viz, controls };
      },
      canvas(parent, onResize) {
        const c = el('canvas', { class: 'fill' });
        parent.appendChild(c);
        const ctx = c.getContext('2d');
        const o = { canvas: c, ctx, w: 0, h: 0 };
        const ro = new ResizeObserver(() => {
          const r = parent.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) return;
          if (Math.abs(r.width - o.w) < 0.5 && Math.abs(r.height - o.h) < 0.5) return;
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          o.w = r.width; o.h = r.height;
          c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          if (onResize) onResize(o.w, o.h);
        });
        ro.observe(parent);
        cleanups.push(() => ro.disconnect());
        return o;
      },
      /* call fn whenever an element resizes */
      observe(node, fn) { const ro = new ResizeObserver(() => fn()); ro.observe(node); cleanups.push(() => ro.disconnect()); },
    };
    return api;
  }

  /* ── rendering ────────────────────────────────────── */
  function render() {
    runCleanups();
    const def = chapters[index], t = def.text[mode];
    document.body.classList.toggle('mode-young', mode === 'explorer');
    const name = mode === 'deep' ? def.short : (def.kid || def.short);
    $('chapter-label').textContent = `${index + 1} / ${chapters.length} · ${name}`;
    if (modeSeg) modeSeg.set(mode);

    const story = $('story');
    story.innerHTML = '';
    story.scrollTop = 0;
    bubbleEl = el('div', { class: 'bubble', 'aria-live': 'polite', html: t.sil });
    add(story, [
      el('p', { class: 'kicker' }, `Chapter ${index + 1} · ${name}`),
      el('h1', {}, t.title),
      el('div', { class: 'sil-row' }, el('div', { class: 'sil sil-' + def.sil, html: silSVG(def.sil) }), bubbleEl),
      el('div', { class: 'body' }, t.body.map(p => el('p', { html: p }))),
      t.try ? el('p', { class: 'try', html: '<b>Try it</b> ' + t.try }) : null,
      t.facts ? el('div', { class: 'facts' }, el('h3', {}, 'By the numbers'), el('ul', {}, t.facts.map(f => el('li', { html: f })))) : null,
      t.links ? el('div', { class: 'facts' }, el('h3', {}, 'Go deeper'), el('ul', {}, t.links.map(l => el('li', {},
        el('a', { href: l.href, target: '_blank', rel: 'noopener' }, l.title), l.note ? ' — ' + l.note : '')))) : null,
    ]);

    const stage = $('stage');
    stage.innerHTML = '';
    stage.className = 'stage ch-' + def.id;
    try { def.mount(stage, makeApi(stage)); }
    catch (e) { console.error(e); stage.appendChild(el('p', { class: 'error' }, 'Oops, this scene could not load.')); }

    dots.forEach((d, i) => { d.setAttribute('aria-current', i === index ? 'step' : 'false'); d.classList.toggle('done', i < index); });
    $('prev').disabled = index === 0;
    $('next').textContent = index === chapters.length - 1 ? 'Start over ↺' : 'Next →';
    document.title = `${t.title} · From Sand to Thought`;
    try { localStorage.setItem('stt-mode', mode); } catch (e) { /* storage unavailable */ }
  }

  function go(i, m) {
    const target = `#${m}/${i + 1}`;
    if (location.hash === target) route();
    else location.hash = target;
  }

  function route() {
    const m = /^#(explorer|deep)\/(\d+)$/.exec(location.hash);
    if (!m) {
      runCleanups(); mode = null;
      $('app').hidden = true; $('intro').hidden = false;
      document.title = 'From Sand to Thought';
      return;
    }
    mode = m[1];
    index = Math.max(0, Math.min(chapters.length - 1, parseInt(m[2], 10) - 1));
    $('intro').hidden = true; $('app').hidden = false;
    render();
  }

  function start() {
    $('intro-sil').innerHTML = silSVG('grain');
    let remembered = null;
    try { remembered = localStorage.getItem('stt-mode'); } catch (e) { /* ignore */ }
    if (MODES.includes(remembered)) {
      const card = document.querySelector(`.choice[data-mode="${remembered}"]`);
      if (card) card.style.borderColor = 'var(--accent)';
    }

    modeSeg = seg([{ value: 'explorer', label: 'Explorer' }, { value: 'deep', label: 'Deep Dive' }], mode, v => go(index, v), 'Story mode');
    $('mode-slot').appendChild(modeSeg);

    const dotsBox = $('dots');
    dots = chapters.map((c, i) => {
      const d = el('button', { type: 'button', 'aria-label': `Chapter ${i + 1}: ${c.short}`, title: `${i + 1}. ${c.short}` });
      d.addEventListener('click', () => go(i, mode));
      dotsBox.appendChild(d); return d;
    });

    $('prev').addEventListener('click', () => { if (index > 0) go(index - 1, mode); });
    $('next').addEventListener('click', () => go(index < chapters.length - 1 ? index + 1 : 0, mode));
    $('home').addEventListener('click', () => { location.hash = ''; });

    const fs = $('fs');
    if (!document.fullscreenEnabled) fs.hidden = true;
    fs.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
    });

    document.addEventListener('keydown', e => {
      if (!mode || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowRight' && index < chapters.length - 1) go(index + 1, mode);
      if (e.key === 'ArrowLeft' && index > 0) go(index - 1, mode);
    });

    darkMQ.addEventListener('change', () => { if (mode && !document.documentElement.hasAttribute('data-theme')) render(); });
    window.addEventListener('storage', e => {
      if (e.key !== 'theme') return;
      if (e.newValue === 'light' || e.newValue === 'dark') document.documentElement.setAttribute('data-theme', e.newValue);
      else document.documentElement.removeAttribute('data-theme');
      if (mode) render();
    });
    window.addEventListener('hashchange', route);
    route();
  }

  window.STT = { chapter: def => chapters.push(def), start, chapters };
})();
