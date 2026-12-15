/* Chapter 2 in 3D: Czochralski crystal growth, built with three.js (lazy-loaded).
   Falls back to the 2D scene if WebGL or the module is unavailable. */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  window.STT_crystal3D = function (stage, api, fallback) {
    const { h } = api;
    const { viz, controls } = api.layout();
    const loading = h('div', { class: 'loading3d' }, api.pick('Heating the furnace…', 'Loading 3D scene…'));
    const labelsBox = h('div', { class: 'labels3d', 'aria-hidden': 'true' });
    const insetBox = h('div', { class: 'inset3d' }, h('span', { class: 'inset-label' }, api.pick('Atoms', 'Atoms: diamond cubic')));
    const cap = h('div', { class: 'cap3d' }, api.pick('Melted silicon (super hot!)', 'Molten silicon, 1414 °C'));
    viz.append(loading, labelsBox, insetBox, cap);

    let target = 0, startSlice = () => {};
    const slider = api.slider({ label: api.pick('Pull up ↑', 'Pull & rotate'), min: 0, max: 100, value: 0, format: v => Math.round(v) + '%', onInput: v => { target = v / 100; } });
    const sliceBtn = api.btn('🔪 Slice into wafers', () => startSlice(), 'primary');
    sliceBtn.disabled = true;
    controls.append(slider, sliceBtn, h('span', { class: 'readout' }, api.pick('👆 Drag to spin it around', 'Drag to orbit · pinch or scroll to zoom')));

    api.three().then(THREE => { if (api.alive()) build(THREE); }).catch(err => {
      console.error(err);
      if (!api.alive()) return;
      stage.innerHTML = '';
      fallback(stage, api);
    });

    function build(THREE) {
      /* ── renderers ── */
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.domElement.className = 'fill canvas3d';
      viz.insertBefore(renderer.domElement, labelsBox);
      const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      r2.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      insetBox.appendChild(r2.domElement);
      loading.remove();

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

      /* a procedural soft-box studio so the metal ingot has something to reflect */
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = new THREE.Scene();
      env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: 0x9aa1ad, side: THREE.BackSide })));
      const softbox = (w, hh, x, y, z, c, k) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
      };
      softbox(16, 6, 0, 12, 3, 0xffffff, 7); softbox(6, 10, -12, 3, 5, 0xcfe0ff, 4); softbox(6, 10, 12, 2, -4, 0xffe2c0, 4); softbox(10, 6, 0, 3, 14, 0xffffff, 3); softbox(16, 3, 0, -5, 12, 0xff8a30, 2.5);
      const envTex = pmrem.fromScene(env, 0.04).texture;
      scene.environment = envTex;

      scene.add(new THREE.HemisphereLight(0xffffff, 0x3c3c48, 0.9));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.4); keyLight.position.set(4, 8, 6); scene.add(keyLight);
      const glow = new THREE.PointLight(0xff8a2a, 14, 9, 1.4); glow.position.set(0, 1.2, 0); scene.add(glow);

      /* ── furnace ── */
      const furnace = new THREE.Group(); scene.add(furnace);
      const fade = [];
      const std = o => { const m = new THREE.MeshStandardMaterial(Object.assign({ transparent: true }, o)); fade.push([m, m.opacity]); return m; };
      const MELT_TOP = 0.85;
      const crucible = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.12, 1.15, 72, 1, true), std({ color: 0xece6da, roughness: 0.2, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));
      crucible.position.y = 0.575; furnace.add(crucible);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.035, 12, 96), std({ color: 0xf3eee6, roughness: 0.3 }));
      rim.rotation.x = Math.PI / 2; rim.position.y = 1.15; furnace.add(rim);
      const meltMat = std({ color: 0xff8a2a, emissive: 0xff5a10, emissiveIntensity: 1.4, roughness: 0.35 });
      const melt = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.1, 0.84, 72), meltMat);
      melt.position.y = 0.42; furnace.add(melt);
      const coilMat = std({ color: 0x4a1a0c, emissive: 0xff3a10, emissiveIntensity: 0.8, roughness: 0.6 });
      for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.04, 10, 96), coilMat);
        c.rotation.x = Math.PI / 2; c.position.y = 0.14 + i * 0.29; furnace.add(c);
      }
      const shadowTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      })();
      const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
      fade.push([shadowMat, 1]);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), shadowMat);
      shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.01; furnace.add(shadow);

      /* ── ingot: neck + shoulder + body, with four faint growth ridges so you can see it spin ── */
      const ridgeTex = (() => {
        const c = document.createElement('canvas'); c.width = 256; c.height = 4;
        const g = c.getContext('2d'); g.fillStyle = '#dfe5ec'; g.fillRect(0, 0, 256, 4);
        g.fillStyle = '#7d8896'; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 30, 0, 3, 4);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
      })();
      const ingotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ridgeTex, metalness: 0.9, roughness: 0.18 });
      const R = 0.58, MAXL = 3.0;
      const ingot = new THREE.Group(); scene.add(ingot);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1, 72), ingotMat);
      const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.06, R, 1, 72), ingotMat);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 16), ingotMat);
      ingot.add(body, shoulder, neck);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 12), new THREE.MeshStandardMaterial({ color: 0x8a919c, metalness: 0.8, roughness: 0.4 }));
      scene.add(rod);
      let L = 0;
      function layoutIngot() {
        const n = Math.min(L, 0.25), sh = clamp(L - 0.25, 0, 0.4), b = Math.max(0, L - 0.65), top = MELT_TOP + L;
        neck.scale.y = Math.max(n, 1e-3); neck.position.y = top - n / 2;
        shoulder.visible = sh > 0.002; const sr = Math.max(sh / 0.4, 0.08);
        shoulder.scale.set(sr, Math.max(sh, 1e-3), sr); shoulder.position.y = top - n - sh / 2;
        body.visible = b > 0.002; body.scale.y = Math.max(b, 1e-3); body.position.y = MELT_TOP - 0.02 + b / 2;
        rod.scale.y = 9 - top; rod.position.y = top + (9 - top) / 2;
      }

      /* ── inset: a diamond-cubic lattice that freezes from the top as the crystal grows ── */
      const scene2 = new THREE.Scene();
      scene2.add(new THREE.HemisphereLight(0xffffff, 0x50505c, 1.4));
      const k2 = new THREE.DirectionalLight(0xffffff, 1.6); k2.position.set(2, 3, 4); scene2.add(k2);
      const cam2 = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam2.position.set(0, 0.6, 6.4); cam2.lookAt(0, 0, 0);
      const pts = [];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++)
        for (const b of [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]])
          for (const o of [0, 0.25]) pts.push([b[0] + o + i - 0.875, b[1] + o + j - 0.875, b[2] + o + k - 0.875]);
      const bonds = [];
      for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
        const d = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1], pts[a][2] - pts[b][2]);
        if (Math.abs(d - Math.sqrt(3) / 4) < 0.02) bonds.push([a, b]);
      }
      const S = 1.25;
      const latt = new THREE.Group(); scene2.add(latt);
      const atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 20, 14), new THREE.MeshStandardMaterial({ roughness: 0.35 }), pts.length);
      const lp = new Float32Array(bonds.length * 6);
      const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(lp, 3));
      const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x8d9db3 }));
      latt.add(atoms, lines);
      const cSi = new THREE.Color(0x9fb0c6), cHot = new THREE.Color(0xff9a3c);
      const ph = pts.map(() => [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3, 0.7 + Math.random() * 0.8]);
      const cur = pts.map(q => q.slice()), frozen = pts.map(() => false), m4 = new THREE.Matrix4();
      function updateLattice(t, p) {
        const thr = 0.95 - p * 1.9;
        pts.forEach((q, i) => {
          frozen[i] = q[1] > thr;
          const a = frozen[i] ? 0 : 0.22, w = ph[i][3] * 2.2;
          for (let d = 0; d < 3; d++) cur[i][d] = q[d] + a * Math.sin(t * w + ph[i][d]);
          m4.makeTranslation(cur[i][0] * S, cur[i][1] * S, cur[i][2] * S);
          atoms.setMatrixAt(i, m4); atoms.setColorAt(i, frozen[i] ? cSi : cHot);
        });
        atoms.instanceMatrix.needsUpdate = true; atoms.instanceColor.needsUpdate = true;
        bonds.forEach(([a, b], k) => {
          const B = frozen[a] && frozen[b] ? cur[b] : cur[a], A = cur[a];
          lp[k * 6] = A[0] * S; lp[k * 6 + 1] = A[1] * S; lp[k * 6 + 2] = A[2] * S;
          lp[k * 6 + 3] = B[0] * S; lp[k * 6 + 4] = B[1] * S; lp[k * 6 + 5] = B[2] * S;
        });
        lineGeo.attributes.position.needsUpdate = true;
      }

      /* ── wafers ── */
      const dieTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 1024;
        const g = c.getContext('2d');
        g.fillStyle = '#c9d3e2'; g.fillRect(0, 0, 1024, 1024);
        g.save(); g.beginPath(); g.arc(512, 512, 470, 0, Math.PI * 2); g.clip();
        const step = 58;
        for (let y = 512 - step * 9; y < 1024; y += step) for (let x = 512 - step * 9; x < 1024; x += step) {
          if (Math.hypot(x + step / 2 - 512, y + step / 2 - 512) > 440) continue;
          g.fillStyle = `hsl(${215 + Math.random() * 60},${30 + Math.random() * 20}%,${62 + Math.random() * 10}%)`;
          g.fillRect(x + 3, y + 3, step - 6, step - 6);
          g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 10, y + 10, step - 32, 6);
        }
        g.restore();
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
      })();
      const sideMat = new THREE.MeshStandardMaterial({ color: 0xb8c1cd, metalness: 0.7, roughness: 0.3 });
      const plainCap = new THREE.MeshPhysicalMaterial({ color: 0xe3e8f0, metalness: 0.85, roughness: 0.12 });
      const heroCap = new THREE.MeshPhysicalMaterial({ color: 0xe3e8f0, metalness: 0.5, roughness: 0.18, iridescence: 0, iridescenceIOR: 1.8, iridescenceThicknessRange: [250, 700] });
      let wafers = [], slicing = false, sliceT = 0, sliceDone = false, patterned = false;
      const NW = 9;

      /* ── orbit camera (drag / pinch / wheel) ── */
      const orbit = { az: 0.55, el: 0.3, dist: 5.6, zoom: 1, tgt: new THREE.Vector3(0, 0.75, 0), vaz: 0 };
      let idle = 0;
      const ptrs = new Map(); let pinch0 = 0, dist0 = 0;
      const pdist = () => { const v = [...ptrs.values()]; return Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); };
      const cv = renderer.domElement;
      cv.addEventListener('pointerdown', e => {
        cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (ptrs.size === 2) { pinch0 = pdist(); dist0 = orbit.zoom; }
        idle = 0; cv.classList.add('grabbing');
      });
      cv.addEventListener('pointermove', e => {
        if (!ptrs.has(e.pointerId)) return;
        const [x0, y0] = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (ptrs.size === 1) { orbit.vaz = -(e.clientX - x0) * 0.008; orbit.az += orbit.vaz; orbit.el = clamp(orbit.el + (e.clientY - y0) * 0.006, -0.05, 1.25); }
        else if (ptrs.size === 2) orbit.zoom = clamp(dist0 * pinch0 / Math.max(10, pdist()), 0.55, 1.8);
        idle = 0;
      });
      const up = e => { ptrs.delete(e.pointerId); if (!ptrs.size) cv.classList.remove('grabbing'); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', e => { e.preventDefault(); orbit.zoom = clamp(orbit.zoom * (1 + e.deltaY * 0.001), 0.55, 1.8); idle = 0; }, { passive: false });

      /* ── HTML labels pinned to 3D points ── */
      const mkLabel = (text, cls) => { const el = h('div', { class: 'label3d ' + (cls || '') }, text); labelsBox.appendChild(el); return el; };
      const labels = [
        { el: mkLabel(api.pick('seed', 'seed crystal')), at: () => new THREE.Vector3(0.12, MELT_TOP + L + 0.05, 0), on: () => true },
        { el: mkLabel(api.pick('melted silicon', 'Si melt · 1414 °C'), 'hot'), at: () => side(1.3, 0.5), on: () => true },
        { el: mkLabel(api.pick('heaters', 'graphite heaters'), 'hot'), at: () => side(-1.62, 0.3), on: () => api.deep },
        { el: mkLabel(api.pick('the crystal!', 'single-crystal ingot')), at: () => new THREE.Vector3(R + 0.02, MELT_TOP + Math.max(0, L - 0.65) * 0.6, 0), on: () => L > 1.2 },
      ];
      const v3 = new THREE.Vector3();
      /* a point on the left/right edge of the furnace as seen from the current camera angle */
      const side = (r, y) => new THREE.Vector3(r * Math.cos(orbit.az), y, -r * Math.sin(orbit.az));

      /* ── resize ── */
      let W = 1, H = 1;
      function resize() {
        const r = viz.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
        W = r.width; H = r.height;
        renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
        const ir = insetBox.getBoundingClientRect();
        if (ir.width > 2) { r2.setSize(ir.width, ir.height, false); cam2.aspect = ir.width / ir.height; cam2.updateProjectionMatrix(); }
      }
      api.observe(viz, resize); resize();

      /* ── slicing ── */
      startSlice = () => {
        if (slicing) return;
        slicing = true; sliceT = 0; sliceBtn.disabled = true; slider.input.disabled = true;
        const b = Math.max(0, L - 0.65);
        body.visible = false;
        for (let i = 0; i < NW; i++) {
          const hero = i === NW - 1;
          const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.03, 72), [sideMat, hero ? heroCap : plainCap, plainCap]);
          m.position.set(0, MELT_TOP + b * (i + 0.5) / NW, 0);
          scene.add(m);
          const to = hero ? new THREE.Vector3(0.55, 1.65, 0.6) : new THREE.Vector3(-1.7 + i * 0.12, 1.3 + i * 0.025, -0.8 - i * 0.08);
          wafers.push({ m, from: m.position.clone(), to, rx: hero ? Math.PI / 2 - 0.12 : Math.PI / 2 - 0.4, ry: hero ? -0.12 : 0.5, delay: hero ? 0.55 : i * 0.05, hero });
        }
        insetBox.style.opacity = 0;
        cap.textContent = api.pick('Slicing into thin wafers…', 'Diamond wire saw: ~0.8 mm slices');
      };

      const said = {};
      const camFrom = { el: 0, dist: 0, az: 0, tgt: new THREE.Vector3() };
      let camCaptured = false;

      /* ── frame ── */
      api.loop((dt, tms) => {
        const t = tms / 1000;
        idle += dt;
        if (!slicing) {
          const p = target;
          L += (p * MAXL - L) * Math.min(1, dt * 3);
          layoutIngot();
          orbit.dist = 5.6 + 0.95 * L; orbit.tgt.y = 0.7 + L * 0.4;
          ingot.rotation.y += dt * 0.9;
          const prog = L / MAXL;
          if (prog > 0.35 && !said.grow) { said.grow = 1; api.say(api.pick('I\'m growing! Look at the little box: the hot atoms are lining up into neat rows.', 'Liquid atoms (orange) move randomly. At the growth front they lock into the seed\'s diamond-cubic lattice (grey).')); }
          if (prog > 0.985 && !said.done) { said.done = 1; sliceBtn.disabled = false; api.say(api.pick('Ta-da! A giant shiny crystal. Spin it around, then slice it!', 'A single-crystal ingot: one continuous lattice from seed to tail. Orbit around it, then slice.')); }
          updateLattice(t, prog);
        } else {
          sliceT += dt * 0.55;
          const k = clamp(sliceT / 0.5, 0, 1);
          fade.forEach(([m, o]) => { m.opacity = o * (1 - k); });
          glow.intensity = 14 * (1 - k);
          furnace.visible = k < 1;
          [shoulder, neck, rod].forEach(o => { o.position.y += dt * 3 * k; });
          if (!camCaptured) { camCaptured = true; camFrom.el = orbit.el; camFrom.dist = orbit.dist; camFrom.zoom = orbit.zoom; camFrom.tgt.copy(orbit.tgt); camFrom.az = orbit.az; }
          const c = ease(clamp(sliceT / 1.3, 0, 1));
          const azGoal = Math.round(camFrom.az / (Math.PI * 2)) * Math.PI * 2;
          orbit.az = camFrom.az + (azGoal - camFrom.az) * c;
          orbit.el = camFrom.el + (0.12 - camFrom.el) * c;
          orbit.dist = camFrom.dist + (6.4 - camFrom.dist) * c;
          orbit.zoom = camFrom.zoom + (1 - camFrom.zoom) * c;
          orbit.tgt.lerpVectors(camFrom.tgt, new THREE.Vector3(0, 1.6, 0), c);
          let all = true;
          wafers.forEach(w => {
            const u = clamp((sliceT - 0.3 - w.delay) / 0.9, 0, 1), e = ease(u);
            if (u < 1) all = false;
            w.m.position.lerpVectors(w.from, w.to, e); w.m.position.y += Math.sin(e * Math.PI) * 0.7;
            w.m.rotation.x = w.rx * e; w.m.rotation.y = w.ry * e;
            if (w.hero) w.m.scale.setScalar(1 + 0.7 * e);
          });
          if (all && !sliceDone) {
            sliceDone = true;
            cap.textContent = api.pick('Shiny wafers, flat as a mirror!', 'Polished wafers, flat to within nanometres');
            api.say(api.pick('Slice, slice, slice! Now we have shiny wafers to build chips on.', 'Mirror-polished wafers. Next comes months of lithography, doping and metal layers.'));
            api.timeout(() => {
              patterned = true;
              heroCap.map = dieTex; heroCap.color.set(0xffffff); heroCap.needsUpdate = true;
              cap.textContent = api.pick('After many weeks in a chip factory: every square is a chip!', 'After ~1,000 process steps: hundreds of dies per wafer');
              api.say(api.pick('Fast-forward a few weeks in a chip factory… every little square is now a <b>chip</b>! Spin it to see it shimmer.', 'Fast-forward through fabrication: each square is a <b>die</b>. The rainbow sheen is thin-film interference from the layers on top.'));
              controls.innerHTML = '';
              controls.append(api.btn('↺ Grow another crystal', api.restart, 'primary'), h('span', { class: 'readout' }, api.pick('👆 Drag to spin the wafer', 'Drag to orbit')));
            }, 1800);
          }
          if (patterned) heroCap.iridescence = Math.min(1, heroCap.iridescence + dt * 0.8);
        }
        meltMat.emissiveIntensity = 1.3 + Math.sin(t * 2.7) * 0.12 + Math.sin(t * 9.1) * 0.05;
        furnace.rotation.y -= dt * 0.15;

        if (!ptrs.size) {
          orbit.vaz *= 0.93; orbit.az += orbit.vaz;
          if (idle > 2.5 && !api.reduced) orbit.az += dt * (sliceDone ? 0.25 : 0.12);
        }
        const d = orbit.dist * orbit.zoom * Math.max(1, 1.05 / camera.aspect);
        camera.position.set(orbit.tgt.x + d * Math.cos(orbit.el) * Math.sin(orbit.az), orbit.tgt.y + d * Math.sin(orbit.el), orbit.tgt.z + d * Math.cos(orbit.el) * Math.cos(orbit.az));
        camera.lookAt(orbit.tgt);

        labels.forEach(lb => {
          const show = lb.on() && !slicing;
          if (show) {
            v3.copy(lb.at()).project(camera);
            const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H;
            lb.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateY(-50%)`;
          }
          lb.el.style.opacity = show && v3.z < 1 ? 1 : 0;
        });

        renderer.render(scene, camera);
        if (!slicing || sliceT < 1) { latt.rotation.y += dt * 0.35; r2.render(scene2, cam2); }
      });

      api.onCleanup(() => {
        [scene, scene2, env].forEach(sc => sc.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => m.dispose());
        }));
        [ridgeTex, dieTex, shadowTex, envTex].forEach(t => t.dispose());
        [heroCap, plainCap, sideMat].forEach(m => m.dispose());
        pmrem.dispose();
        [renderer, r2].forEach(r => { r.dispose(); r.forceContextLoss(); });
      });
    }
  };
})();
