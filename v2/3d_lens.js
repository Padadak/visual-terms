// 3D clay versions: lens terms (c01 c05 c06 c07 c08) and AI-control terms (l02 l03 l04 l08 l09).
// Requires shell helpers (cv, ease), v2/a3d.js (g3card, pill, A3) and v2/g3d.js (G3).
(function () {
  const loop = (t, P) => ((t % P) + P) % P / P;
  // 0..1 hold→rise→hold→fall profile. a,b,c,d are phase points in 0..1.
  const trap = (p, a, b, c, d) => p < a ? 0 : p < b ? ease.io((p - a) / (b - a)) : p < c ? 1 : p < d ? 1 - ease.io((p - c) / (d - c)) : 0;
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerpLog = (a, b, k) => Math.exp(lerp(Math.log(a), Math.log(b), k));
  const fs = w => (w < 420 ? 12 : 13);
  const GOLD = {bg: 'rgba(232,164,0,.92)', fg: '#111'};
  const DARK = {bg: 'rgba(0,0,0,.55)', fg: '#fff'};
  // 35mm-equivalent focal length from vertical fov (full-frame sensor height 24mm).
  const feq = vfovDeg => 12 / Math.tan(vfovDeg * Math.PI / 360);
  const vfovFor = (height, dist) => 2 * Math.atan(height / 2 / dist) * 180 / Math.PI;

  // Mount like g3card, but with a custom render step (multi-pass compositing).
  const mount = (el, setup, frame, render, post) => {
    let stop = null, dead = false;
    const go = () => {
      if (dead) return;
      const S = setup(window.G3);
      stop = cv(el, (x, t, w, h) => {
        if (window.FT != null) t = window.FT;
        frame(S, t);
        if (render) render(x, S, w, h, t); else G3.draw(x, S.scene, S.cam, w, h);
        post && post(x, t, w, h, S);
      });
    };
    if (window.G3) go();
    else if (window.NO3D) return null;
    else {
      el.innerHTML = '<div class="err" style="color:#9aa">3D 불러오는 중…</div>';
      addEventListener('g3-ready', () => { if (dead) return; el.innerHTML = ''; if (window.G3) go(); else if (el.__fb) stop = el.__fb(el) || null }, {once: true});
    }
    return () => { dead = true; stop && stop() };
  };

  // Offscreen 2D buffer matched to the card size (CSS px with DPR transform, like cv()).
  const buf = () => {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    return {c, x, fit(w, h) {
      const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(h * d);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      x.setTransform(d, 0, 0, d, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.filter = 'none';
    }};
  };
  const HASF = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
  const tiny = buf();
  // Draw src (a buffer canvas) blurred by px CSS pixels onto x.
  const blurDraw = (x, src, px, w, h) => {
    x.drawImage(src, 0, 0, w, h);
    if (px < 0.4) return;
    const m = px * 2; // overscan so the blurred edge does not fade to the sharp copy underneath
    if (HASF) { x.filter = `blur(${px.toFixed(2)}px)`; x.drawImage(src, -m, -m, w + 2 * m, h + 2 * m); x.filter = 'none'; return; }
    const s = Math.max(1, px * 0.7), tw = Math.max(2, Math.round(w / s)), th = Math.max(2, Math.round(h / s));
    tiny.c.width = tw; tiny.c.height = th; tiny.x.imageSmoothingQuality = 'high'; tiny.x.drawImage(src, 0, 0, tw, th);
    x.imageSmoothingQuality = 'high'; x.drawImage(tiny.c, 0, 0, w, h);
  };

  // Two-layer depth of field. The shared renderer is opaque (alpha:false), so instead of a transparent
  // subject layer we render a white-on-black subject mask and composite:
  //   out = blur(background-only) * (1 - mask) + sharp(full) * mask
  const dof = () => {
    const A = buf(), B = buf(), M = buf();
    let maskMat = null; const BLACK = new G3.THREE.Color(0);
    return (x, S, w, h, px, extra) => {
      const {scene, cam} = S;
      if (!maskMat) maskMat = new G3.THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false});
      A.fit(w, h); B.fit(w, h); M.fit(w, h);
      G3.draw(A.x, scene, cam, w, h);                               // sharp full frame
      const bg0 = scene.background, fog0 = scene.fog;
      S.bg.visible = false; scene.overrideMaterial = maskMat; scene.background = BLACK; scene.fog = null;
      G3.draw(M.x, scene, cam, w, h);                               // subject mask
      scene.overrideMaterial = null; scene.background = bg0; scene.fog = fog0; S.bg.visible = true;
      A.x.globalCompositeOperation = 'multiply'; A.x.drawImage(M.c, 0, 0, w, h); A.x.globalCompositeOperation = 'source-over';
      M.x.globalCompositeOperation = 'difference'; M.x.fillStyle = '#fff'; M.x.fillRect(0, 0, w, h); M.x.globalCompositeOperation = 'source-over';
      S.subj.visible = false; G3.draw(B.x, scene, cam, w, h); S.subj.visible = true; // background only
      blurDraw(x, B.c, px, w, h);
      extra && extra(x);
      x.globalCompositeOperation = 'multiply'; x.drawImage(M.c, 0, 0, w, h);
      x.globalCompositeOperation = 'lighter'; x.drawImage(A.c, 0, 0, w, h);
      x.globalCompositeOperation = 'source-over';
    };
  };

  // Project a world point to card pixels (call after G3.draw so the camera matrices are current).
  const proj = (G, v, cam, w, h) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h, p.z]; };

  // Top-view diagram: subject on the right, camera at distance d (scaled to maxD), wedge = horizontal fov.
  const camMap = (x, w, h, d, maxD, vfovDeg, {top = false, txt = ''} = {}) => {
    const pw = Math.max(120, Math.min(w * 0.36, 230)), ph = Math.max(46, Math.min(h * 0.16, 70));
    const px = top ? (w - pw) / 2 : w - pw - 12, py = top ? 12 : h - ph - 12;
    x.save();
    x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.roundRect(px, py, pw, ph, 10); x.fill(); x.clip();
    const sx = px + pw - 18, sy = py + ph / 2, cx = sx - 8 - (pw - 34) * Math.min(1, d / maxD), cy = sy;
    const hf = Math.atan(Math.tan(vfovDeg * Math.PI / 360) * (w / h)), L = pw * 1.5;
    x.fillStyle = 'rgba(255,216,138,.18)'; x.strokeStyle = 'rgba(255,216,138,.8)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(hf) * L, cy - Math.sin(hf) * L); x.lineTo(cx + Math.cos(hf) * L, cy + Math.sin(hf) * L); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(cx + Math.cos(hf) * L, cy - Math.sin(hf) * L); x.lineTo(cx, cy); x.lineTo(cx + Math.cos(hf) * L, cy + Math.sin(hf) * L); x.stroke();
    x.fillStyle = '#d8c6b4'; x.beginPath(); x.arc(sx, sy, 6, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.fillRect(cx - 7, cy - 5, 9, 10); x.beginPath(); x.moveTo(cx + 2, cy); x.lineTo(cx + 7, cy - 4); x.lineTo(cx + 7, cy + 4); x.fill();
    x.fillStyle = 'rgba(255,255,255,.7)'; x.font = '600 11px Pretendard,sans-serif'; x.textAlign = 'left'; x.textBaseline = 'top';
    x.fillText(txt || '위에서 본 카메라·화각', px + 8, py + 5);
    x.restore();
  };

  // Rounded box with bevel radius r (vertices concentrated in the bevel band).
  const roundedBox = (T, s, r, m = 6) => {
    const S = 2 * m + 4, g = new T.BoxGeometry(s, s, s, S, S, S), h = s / 2;
    const map = c => { const u = (c + h) / s, a = m / S; return u < a ? -h + r * u / a : u > 1 - a ? h - r + r * (u - 1 + a) / a : -h + r + (s - 2 * r) * (u - a) / (1 - 2 * a); };
    const p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), q = h - r;
    for (let i = 0; i < p.count; i++) {
      v.set(map(p.getX(i)), map(p.getY(i)), map(p.getZ(i)));
      c.set(Math.max(-q, Math.min(q, v.x)), Math.max(-q, Math.min(q, v.y)), Math.max(-q, Math.min(q, v.z)));
      const d = v.clone().sub(c);
      if (d.lengthSq() > 1e-12) { d.normalize(); v.copy(c).addScaledVector(d, r); n.setXYZ(i, d.x, d.y, d.z); }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  };
  // Seeded random.
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  // Height canvas → tangent-space normal map canvas (wraps).
  const toNormal = (src, k) => {
    const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
    const [c, g] = canvas(w, h), o = g.createImageData(w, h), H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      o.data[i] = (-dx / l * .5 + .5) * 255; o.data[i + 1] = (dy / l * .5 + .5) * 255; o.data[i + 2] = (1 / l * .5 + .5) * 255; o.data[i + 3] = 255;
    }
    g.putImageData(o, 0, 0); return c;
  };
  const tex = (T, c, {srgb = false, rep = 1} = {}) => {
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
    if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
  };
  // Simple studio: floor + back wall, key light with shadow, hemisphere fill, env reflections.
  const studio = (G, {bg = 0x1c1c20, floor = 0x2a2a2e, fill = 0.35, fov = 30} = {}) => {
    const T = G.THREE, scene = new T.Scene();
    scene.background = new T.Color(bg); scene.environment = G.envTex; scene.environmentIntensity = 0.6;
    const fl = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({color: floor, roughness: 0.9}));
    fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
    const wall = new T.Mesh(new T.PlaneGeometry(40, 20), new T.MeshStandardMaterial({color: bg, roughness: 1}));
    wall.position.set(0, 10, -6); wall.receiveShadow = true; scene.add(wall);
    const key = new T.DirectionalLight(0xfff1e0, 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera; sc.left = sc.bottom = -4; sc.right = sc.top = 4; sc.near = 0.5; sc.far = 30;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
    key.position.set(-4, 7, 4); scene.add(key, key.target);
    const amb = new T.HemisphereLight(0xdfe8ff, 0x3a3027, fill); scene.add(amb);
    const cam = new T.PerspectiveCamera(fov, 4 / 3, 0.05, 200);
    return {scene, key, amb, cam, floor: fl, wall};
  };
  // Clay pedestal under a bust (head bottom is at y=-1).
  const pedestal = (G, y0, color = 0x8a8178) => {
    const m = new G.THREE.Mesh(new G.THREE.CylinderGeometry(0.42, 0.5, -1 - y0 + 0.05, 48), G.clay(color, 0.8));
    m.position.y = (y0 + -0.95) / 2; m.castShadow = m.receiveShadow = true; return m;
  };
  // Vertical wipe: draw A everywhere, B left of the line at fraction p.
  const wipe = (x, w, h, p, drawA, drawB) => {
    if (p < 1) drawA();
    if (p > 0) {
      x.save(); x.beginPath(); x.rect(0, 0, w * p, h); x.clip(); drawB(); x.restore();
      if (p < 1) { x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(w * p - 1, 0, 2, h); }
    }
  };

  Object.assign(window.A3, {
    // ---------- c01 shallow depth of field ----------
    c01(el) {
      const P = 8, STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11];
      let comp = null;
      return mount(el, G => {
        const T = G.THREE, S = G.headScene({bg: 0x4a6680, fill: 0.35, backdrop: false});
        S.subj = S.mesh; S.mesh.position.x = -0.6; S.mesh.rotation.y = 0.35; S.aim(35, 25);
        S.cam.position.set(0.3, 0.35, 9.5); S.cam.lookAt(0.3, 0.3, 0); S.cam.far = 200;
        const bg = S.bg = new T.Group(); S.scene.add(bg);
        const moon = new T.DirectionalLight(0xbcd0ff, 0.9); moon.position.set(-6, 5, -2); S.scene.add(moon);
        const ground = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshStandardMaterial({color: 0x3a3530, roughness: 1}));
        ground.rotation.x = -Math.PI / 2; ground.position.set(0, -1.2, -30); bg.add(ground);
        const [wc, wg] = canvas(64, 128); wg.fillStyle = '#000'; wg.fillRect(0, 0, 64, 128); const r = rng(7);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) if (r() > .35) { wg.fillStyle = r() > .5 ? '#ffd88a' : '#ffbf6a'; wg.fillRect(6 + i * 15, 6 + j * 12, 8, 7); }
        const wt = tex(T, wc, {srgb: true});
        const bmat = new T.MeshStandardMaterial({color: 0x2c3c4c, roughness: 0.9, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: 1.3});
        const bx = new T.BoxGeometry(1, 1, 1);
        [[-7, 6, 2.2], [-4.6, 8.5, 2.4], [-2.1, 5.5, 2], [0.4, 9.5, 2.6], [3, 6.5, 2.2], [5.6, 8, 2.6], [8.2, 5.8, 2.3]].forEach(([x0, hh, ww], i) => {
          const b = new T.Mesh(bx, bmat); b.scale.set(ww, hh, 2); b.position.set(x0, -1.2 + hh / 2, -13 - (i % 3) * 1.5); bg.add(b);
        });
        const leaf = G.clay(0x2f5a35, 1), trunk = G.clay(0x4a3a2c, 1), sg = new T.SphereGeometry(1, 24, 16), cg = new T.CylinderGeometry(.12, .16, 1.6, 10);
        [-5.5, -2.8, 2.2, 5, 7.6].forEach((x0, i) => {
          const tr = new T.Mesh(cg, trunk); tr.position.set(x0, -0.4, -7 - i % 2); bg.add(tr);
          const cr = new T.Mesh(sg, leaf); cr.scale.setScalar(1 + (i % 3) * .2); cr.position.set(x0, 1.0, -7 - i % 2); bg.add(cr);
        });
        S.lamps = []; const lm = new T.MeshBasicMaterial({color: 0xffd9a0}), lg = new T.SphereGeometry(0.07, 10, 8);
        for (let i = 0; i < 18; i++) {
          const u = i / 17, lx = -6 + u * 12.5, ly = 2.3 - Math.sin(u * Math.PI) * 0.6 + (i % 2) * 0.05;
          const l = new T.Mesh(lg, lm); l.position.set(lx, ly, -5); bg.add(l); S.lamps.push(l.position);
        }
        return S;
      }, (S, t) => {
        const k = trap(loop(t, P), .14, .42, .7, .95);
        S.N = 11 * Math.pow(1.4 / 11, k);
      }, (x, S, w, h) => {
        comp = comp || dof();
        S.blur = h * 0.048 * (1.4 / S.N);
        comp(x, S, w, h, S.blur, x => {
          if (S.blur < 3) return;
          const r = S.blur * 1.15, a = Math.min(.55, 2.2 / Math.sqrt(r));
          x.globalCompositeOperation = 'lighter';
          S.lamps.forEach(p => {
            const [px, py] = proj(G3, p, S.cam, w, h);
            const g = x.createRadialGradient(px, py, 0, px, py, r);
            g.addColorStop(0, `rgba(255,205,140,${a * .7})`); g.addColorStop(.82, `rgba(255,205,140,${a * .8})`); g.addColorStop(.95, `rgba(255,225,170,${a})`); g.addColorStop(1, 'rgba(255,205,140,0)');
            x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
          });
          x.globalCompositeOperation = 'source-over';
        });
      }, (x, t, w, h, S) => {
        const N = STOPS.reduce((a, b) => Math.abs(Math.log(b / S.N)) < Math.abs(Math.log(a / S.N)) ? b : a);
        const open = S.N < 3;
        pill(x, `조리개 f/${N}`, 12, 12, {...(open ? GOLD : DARK), size: fs(w)});
        pill(x, open ? (w < 420 ? '배경 녹음·불빛은 둥근 원' : '얕은 심도: 배경이 녹고 불빛은 둥근 원') : S.N > 7 ? (w < 420 ? '배경도 또렷' : '깊은 심도: 배경도 또렷') : '조리개 여닫는 중…', 12, 12 + fs(w) + 16, {size: fs(w) - 1});
        // aperture icon: opening radius ∝ 1/N
        const R = Math.max(14, Math.min(w, h) * 0.06), cx = w - R - 18, cy = h - R - 18;
        x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.arc(cx, cy, R + 6, 0, 7); x.fill();
        x.fillStyle = '#3a3a40'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
        const o = R * 0.92 * (1.4 / S.N) ** 0.75;
        x.fillStyle = '#ffd88a'; x.beginPath();
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 - Math.PI / 2; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * o, cy + Math.sin(a) * o); }
        x.fill();
      });
    },

    // ---------- c05 wide-angle distortion ----------
    c05(el) {
      const P = 8, FR = 2.1;
      return g3card(el, G => {
        const S = G.headScene({bg: 0x1c1b20, fill: 0.12});
        S.mesh.rotation.y = 0.3; S.aim(38, 28); S.cam.near = 0.03;
        return S;
      }, (S, t) => {
        const k = trap(loop(t, P), .17, .44, .69, .95);
        S.k = k; S.d = lerpLog(11, 1.58, k); S.fov = vfovFor(FR, S.d);
        S.cam.fov = S.fov; S.cam.position.set(0, 0.3, S.d); S.cam.lookAt(0, 0.3, 0);
      }, (x, t, w, h, S) => {
        const wide = S.k > .6;
        pill(x, `${Math.round(feq(S.fov))}mm · 거리 ${(S.d * 0.12).toFixed(2)}m`, 12, 12, {...(wide ? GOLD : DARK), size: fs(w)});
        pill(x, wide ? (w < 420 ? '코 커짐·귀 숨음' : '근접 광각: 코 커지고 귀 숨음') : S.k < .4 ? (w < 420 ? '자연스러운 비율' : '멀리서: 자연스러운 비율') : '다가가는 중…', 12, 12 + fs(w) + 16, {size: fs(w)});
        camMap(x, w, h, S.d, 11.5, S.fov);
      });
    },

    // ---------- c06 telephoto compression ----------
    c06(el) {
      const P = 8, FR = 4.5;
      return g3card(el, G => {
        const T = G.THREE, scene = new T.Scene(), sky = 0xb9c6cf;
        scene.background = new T.Color(sky); scene.fog = new T.Fog(sky, 35, 330);
        const ground = new T.Mesh(new T.PlaneGeometry(800, 800), new T.MeshStandardMaterial({color: 0x9a9080, roughness: 1}));
        ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
        const road = new T.Mesh(new T.PlaneGeometry(3, 520), new T.MeshStandardMaterial({color: 0x5e5a56, roughness: 1}));
        road.rotation.x = -Math.PI / 2; road.position.set(-0.6, 0.01, -170); road.receiveShadow = true; scene.add(road);
        const clay = G.clay(0xd8c6b4, .6), pole = new T.CylinderGeometry(.05, .07, 3, 12), arm = new T.BoxGeometry(.5, .05, .05), bulb = new T.SphereGeometry(.13, 16, 12);
        const lit = new T.MeshStandardMaterial({color: 0xfff0c8, emissive: 0xffc870, emissiveIntensity: 1.4});
        for (let i = 0; i < 8; i++) {
          const g = new T.Group(), z = -i * 6;
          const p = new T.Mesh(pole, clay); p.position.y = 1.5; const a = new T.Mesh(arm, clay); a.position.set(-.22, 2.97, 0); const b = new T.Mesh(bulb, lit); b.position.set(-.42, 2.86, 0);
          [p, a].forEach(m => { m.castShadow = true; m.receiveShadow = true; }); g.add(p, a, b); g.position.set(1, 0, z); scene.add(g);
        }
        const mt = G.clay(0x7f8c99, .95), r = rng(3);
        [[-5, 8.4, 15, -140], [9, 6, 13, -128], [-19, 6.8, 17, -152], [20, 5, 15, -150]].forEach(([mx, mh, mr, mz]) => {
          const g = new T.ConeGeometry(mr, mh, 9, 4); const pp = g.attributes.position;
          for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); if (y < mh / 2 - .01) { pp.setX(i, pp.getX(i) * (0.85 + r() * .3)); pp.setZ(i, pp.getZ(i) * (0.85 + r() * .3)); pp.setY(i, y + (r() - .5) * mh * .08); } }
          g.computeVertexNormals(); const m = new T.Mesh(g, mt); m.position.set(mx, mh / 2, mz); scene.add(m);
        });
        const sun = new T.DirectionalLight(0xfff1e0, 2.4); sun.position.set(-8, 12, 6); sun.target.position.set(0, 0, -18);
        sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
        scene.add(sun, sun.target, new T.HemisphereLight(0xe6eeff, 0x6b5a48, 0.9));
        const cam = new T.PerspectiveCamera(40, 4 / 3, 0.1, 800);
        return {scene, cam};
      }, (S, t) => {
        const k = trap(loop(t, P), .14, .44, .66, .95);
        S.k = k; S.d = lerpLog(5, 60, k); S.fov = vfovFor(FR, S.d);
        S.cam.fov = S.fov; S.cam.position.set(-0.5, 1.5, S.d); S.cam.lookAt(-0.5, 1.5, S.d - 10);
      }, (x, t, w, h, S) => {
        const tele = S.k > .6;
        pill(x, `${Math.round(feq(S.fov))}mm · ${Math.round(S.d)}m 뒤에서`, 12, 12, {...(tele ? GOLD : DARK), size: fs(w)});
        pill(x, tele ? (w < 420 ? '산이 바로 뒤에' : '망원 압축: 산이 바로 뒤에') : S.k < .4 ? (w < 420 ? '거리감이 깊음' : '광각: 거리감이 깊음') : '물러나며 줌인…', 12, 12 + fs(w) + 16, {size: fs(w)});
        pill(x, '첫 가로등 크기는 그대로', 12, h - fs(w) - 22, {size: fs(w) - 1, bg: 'rgba(0,0,0,.4)'});
        camMap(x, w, h, S.d, 62, S.fov);
      });
    },

    // ---------- c07 dolly zoom ----------
    c07(el) {
      const P = 7, FR = 2.9;
      return g3card(el, G => {
        const T = G.THREE, S = G.headScene({bg: 0x1b1a22, fill: 0.3, backdrop: false});
        S.scene.fog = new T.Fog(0x1b1a22, 12, 55); S.aim(30, 32); S.cam.far = 200;
        S.scene.add(pedestal(G, -1.6));
        const [fc, fg] = canvas(128, 128); fg.fillStyle = '#6d6258'; fg.fillRect(0, 0, 128, 128); fg.fillStyle = '#4c443e'; fg.fillRect(0, 0, 64, 64); fg.fillRect(64, 64, 64, 64);
        const ft = tex(G.THREE, fc, {srgb: true}); ft.repeat.set(4, 40);
        const floor = new T.Mesh(new T.PlaneGeometry(4, 40), new T.MeshStandardMaterial({map: ft, roughness: .85}));
        floor.rotation.x = -Math.PI / 2; floor.position.set(0, -1.6, -16); floor.receiveShadow = true; S.scene.add(floor);
        const wm = G.clay(0x3a3640, 1);
        [-2, 2].forEach(sx => { const wl = new T.Mesh(new T.PlaneGeometry(40, 3.8), wm); wl.rotation.y = -Math.sign(sx) * Math.PI / 2; wl.position.set(sx, 0.3, -16); S.scene.add(wl); });
        const fm = G.clay(0xcdb9a3, .7), post = new T.BoxGeometry(.28, 3.6, .3), lint = new T.BoxGeometry(3.96, .3, .3);
        for (let i = 0; i < 10; i++) {
          const z = -2.4 - i * 3.2;
          [-1.84, 1.84].forEach(px => { const m = new T.Mesh(post, fm); m.position.set(px, .2, z); S.scene.add(m); });
          const l = new T.Mesh(lint, fm); l.position.set(0, 2.0, z); S.scene.add(l);
        }
        const hall = new T.PointLight(0xffd7a8, 18, 0, 2); hall.position.set(0, 1.6, -9); S.scene.add(hall);
        return S;
      }, (S, t) => {
        const k = trap(loop(t, P), .1, .45, .58, .93);
        S.k = k; S.d = lerp(2.4, 14, k); S.fov = vfovFor(FR, S.d);
        S.cam.fov = S.fov; S.cam.position.set(0, 0.2, S.d); S.cam.lookAt(0, 0.2, 0);
      }, (x, t, w, h, S) => {
        pill(x, `${Math.round(feq(S.fov))}mm · 거리 ${(S.d * 0.12).toFixed(1)}m`, w - 12, h - fs(w) - 22, {align: 'right', size: fs(w)});
        pill(x, w < 420 ? '얼굴 크기 그대로' : '얼굴 크기 그대로, 배경만 변함', 12, h - fs(w) - 22, {...GOLD, size: fs(w)});
        camMap(x, w, h, S.d, 14.5, S.fov, {top: true, txt: '카메라 뒤로 + 화각 좁힘'});
      });
    },

    // ---------- c08 macro ----------
    c08(el) {
      const P = 8, A = buf();
      return mount(el, G => {
        const T = G.THREE, scene = new T.Scene();
        scene.background = new T.Color(0x14201a); scene.environment = G.envTex; scene.environmentIntensity = 0.7;
        // leaf colour map with veins
        const LW = 2048, LH = 1229, [lc, lg] = canvas(LW, LH), [ac, ag] = canvas(512, 307);
        const gr = lg.createLinearGradient(0, 0, LW, LH); gr.addColorStop(0, '#3f7a34'); gr.addColorStop(1, '#2d5e2a'); lg.fillStyle = gr; lg.fillRect(0, 0, LW, LH);
        const r = rng(21);
        for (let i = 0; i < 4000; i++) { lg.fillStyle = `rgba(${r() > .5 ? '120,170,80' : '20,50,20'},${.05 + r() * .08})`; lg.beginPath(); lg.arc(r() * LW, r() * LH, 4 + r() * 18, 0, 7); lg.fill(); }
        lg.strokeStyle = '#a9cf7c'; lg.lineCap = 'round'; lg.lineWidth = 14; lg.beginPath(); lg.moveTo(60, LH / 2); lg.quadraticCurveTo(LW / 2, LH / 2 - 30, LW - 60, LH / 2); lg.stroke();
        for (let i = 1; i < 12; i++) for (const s of [-1, 1]) {
          const x0 = 60 + i * (LW - 160) / 12, y0 = LH / 2 - 15 * Math.sin(i / 12 * Math.PI);
          lg.lineWidth = 4; lg.strokeStyle = 'rgba(150,195,105,.6)'; lg.beginPath(); lg.moveTo(x0, y0); lg.quadraticCurveTo(x0 + 120, y0 + s * 180, x0 + 300, y0 + s * 470); lg.stroke();
          for (let j = 0; j < 10; j++) { lg.lineWidth = 1.5; lg.strokeStyle = 'rgba(140,185,100,.35)'; const u = .2 + j * .08, px = x0 + 300 * u, py = y0 + s * 470 * u * u; lg.beginPath(); lg.moveTo(px, py); lg.lineTo(px + 60 + r() * 60, py + (r() - .5) * 80); lg.stroke(); }
        }
        ag.fillStyle = '#000'; ag.fillRect(0, 0, 512, 307); ag.fillStyle = '#fff'; ag.beginPath(); ag.moveTo(8, 153); ag.bezierCurveTo(140, -40, 380, -20, 505, 153); ag.bezierCurveTo(380, 330, 140, 350, 8, 153); ag.fill();
        // tiling micro bump: cells + tertiary veins
        const [bc, bg] = canvas(256, 256); bg.fillStyle = '#808080'; bg.fillRect(0, 0, 256, 256);
        const pts = []; for (let i = 0; i < 70; i++) pts.push([r() * 256, r() * 256]);
        const id = bg.getImageData(0, 0, 256, 256);
        for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
          let d1 = 1e9, d2 = 1e9; for (const [px, py] of pts) { const dx = Math.min(Math.abs(x - px), 256 - Math.abs(x - px)), dy = Math.min(Math.abs(y - py), 256 - Math.abs(y - py)), d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
          const e = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) / 6), v = 70 + e * 150, i = (y * 256 + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
        }
        bg.putImageData(id, 0, 0);
        const leafM = new T.MeshPhysicalMaterial({map: tex(T, lc, {srgb: true}), alphaMap: tex(T, ac), alphaTest: .5, side: T.DoubleSide, bumpMap: tex(T, bc, {rep: 22}), bumpScale: 2.2, roughness: .5, clearcoat: .6, clearcoatRoughness: .25});
        leafM.map.repeat.set(1, 1); leafM.alphaMap.repeat.set(1, 1);
        const leaf = new T.Mesh(new T.PlaneGeometry(4, 2.4, 40, 24), leafM);
        { const p = leaf.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i); p.setZ(i, -0.12 * Y * Y + 0.05 * Math.sin(X * 1.5)); } leaf.geometry.computeVertexNormals(); }
        leaf.rotation.x = -Math.PI / 2; leaf.rotation.z = 0.25; leaf.castShadow = leaf.receiveShadow = true; scene.add(leaf);
        const soil = new T.Mesh(new T.PlaneGeometry(40, 40), G.clay(0x141c11, 1)); soil.rotation.x = -Math.PI / 2; soil.position.y = -1.4; soil.receiveShadow = true; scene.add(soil);
        const pebM = G.clay(0x262e20, 1), sg = new T.SphereGeometry(1, 20, 14);
        for (let i = 0; i < 26; i++) { const m = new T.Mesh(sg, pebM); m.scale.set(.1 + r() * .25, .06 + r() * .1, .1 + r() * .25); m.position.set((r() - .5) * 14, -1.35, (r() - .5) * 10 - 2); scene.add(m); }
        const water = new T.MeshPhysicalMaterial({color: 0xffffff, metalness: 0, roughness: 0, transmission: 1, thickness: .45, ior: 1.33, envMapIntensity: 2.2, specularIntensity: 1});
        const drop = (x0, z0, rr) => {
          const m = new T.Mesh(new T.SphereGeometry(1, 64, 40), water);
          const y = -0.12 * z0 * z0 + 0.05 * Math.sin(x0 * 1.5);
          const v = new T.Vector3(x0, -z0, 0).applyEuler(leaf.rotation); // leaf-local (X, Y) → world
          m.scale.set(rr, rr * .62, rr); m.position.set(v.x, y + rr * .5, v.z); scene.add(m); return m;
        };
        const d0 = drop(0.55, 0.35, 0.1); drop(-0.9, -0.4, 0.07); drop(1.2, -0.2, 0.05); drop(0.72, 0.18, 0.035);
        const sun = new T.DirectionalLight(0xfff3dc, 2.6); sun.position.set(-3, 6, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
        const sc = sun.shadow.camera; sc.left = sc.bottom = -3; sc.right = sc.top = 3; sc.near = 1; sc.far = 20; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.01;
        scene.add(sun, new T.HemisphereLight(0xe8f4ff, 0x203018, 0.7));
        const cam = new T.PerspectiveCamera(32, 4 / 3, 0.01, 100);
        return {scene, cam, focus: d0.position.clone(), c0: new T.Vector3(0, 0, 0), tmp: new T.Vector3(), dir: new T.Vector3(0.2, 0.5, 1).normalize()};
      }, (S, t) => {
        const k = trap(loop(t, P), .12, .5, .7, .95);
        S.k = k; S.dist = lerpLog(5.6, 0.62, k);
        S.tmp.lerpVectors(S.c0, S.focus, Math.min(1, k * 1.6));
        S.cam.position.copy(S.tmp).addScaledVector(S.dir, S.dist); S.cam.lookAt(S.tmp);
      }, (x, S, w, h) => {
        A.fit(w, h); G3.draw(A.x, S.scene, S.cam, w, h);
        const px = h * 0.035 * S.k ** 1.5;
        blurDraw(x, A.c, px, w, h);
        if (px >= 0.4) { // thin focal band around the droplet stays sharp
          const [, fy] = proj(G3, S.focus, S.cam, w, h), band = lerp(h * .9, h * .17, S.k);
          const g = A.x.createLinearGradient(0, fy - band, 0, fy + band);
          g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.35, 'rgba(0,0,0,1)'); g.addColorStop(.65, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          A.x.globalCompositeOperation = 'destination-in'; A.x.fillStyle = g; A.x.fillRect(0, 0, w, h); A.x.globalCompositeOperation = 'source-over';
          x.drawImage(A.c, 0, 0, w, h);
        }
      }, (x, t, w, h, S) => {
        const mag = 0.11 * 5.6 / S.dist;
        pill(x, mag > .92 ? '배율 1:1 (매크로)' : `배율 ${mag.toFixed(2)}×`, 12, 12, {...(mag > .92 ? GOLD : DARK), size: fs(w)});
        pill(x, S.k > .7 ? '잎맥·세포 결·물방울 굴절' : '잎 전체', w - 12, h - fs(w) - 22, {align: 'right', size: fs(w)});
        if (S.k > .7) pill(x, '초점면이 아주 얇음', 12, h - fs(w) - 22, {size: fs(w) - 1});
      });
    },

    // ---------- l02 material anchoring ----------
    l02(el) {
      const P = 9;
      return mount(el, G => {
        const T = G.THREE, S = studio(G, {bg: 0x1d1d22, floor: 0x26262b, fill: .25, fov: 26});
        S.scene.environmentIntensity = 1;
        const [rc, rg] = canvas(1024, 512); rg.fillStyle = '#5a5a5a'; rg.fillRect(0, 0, 1024, 512); const r = rng(5);
        for (let i = 0; i < 2600; i++) { const v = 40 + r() * 70; rg.fillStyle = `rgba(${v},${v},${v},${.25 + r() * .5})`; rg.fillRect(r() * 1100 - 60, r() * 512, 60 + r() * 400, .6 + r()); }
        const rt = tex(T, rc);
        const vague = new T.MeshStandardMaterial({color: 0x767676, roughness: .5, metalness: .35});
        const alu = new T.MeshPhysicalMaterial({color: 0xd6dadf, metalness: 1, roughness: .55, roughnessMap: rt, anisotropy: .9, anisotropyRotation: Math.PI / 2});
        const cel = new T.MeshPhysicalMaterial({color: 0x86b39c, roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, ior: 1.52, specularIntensity: 1, sheen: .2, sheenColor: new T.Color(0xcfe9dc)});
        S.mats = [vague, alu, cel];
        S.ball = new T.Mesh(new T.SphereGeometry(1, 128, 96), vague); S.ball.position.y = 1; S.ball.castShadow = true; S.ball.receiveShadow = true; S.scene.add(S.ball);
        S.key.position.set(-4, 6, 4); S.key.intensity = 2.2;
        S.cam.position.set(0, 1.55, 6.6); S.cam.lookAt(0, .95, 0);
        return S;
      }, (S, t) => {
        const p = loop(t, P), seg = [0, .25, .58, .91];
        S.ball.rotation.y = p * Math.PI * 2; S.ball.rotation.x = 0.25;
        // state index and wipe progress
        if (p < seg[1]) { S.a = p < .09 ? 2 : 0; S.b = 0; S.w = p < .09 ? ease.io(p / .09) : 1; }
        else if (p < seg[2]) { S.a = 0; S.b = 1; S.w = ease.io(Math.min(1, (p - seg[1]) / .09)); }
        else if (p < seg[3]) { S.a = 1; S.b = 2; S.w = ease.io(Math.min(1, (p - seg[2]) / .09)); }
        else { S.a = 2; S.b = 2; S.w = 1; }
      }, (x, S, w, h) => {
        wipe(x, w, h, S.w, () => { S.ball.material = S.mats[S.a]; G3.draw(x, S.scene, S.cam, w, h); }, () => { S.ball.material = S.mats[S.b]; G3.draw(x, S.scene, S.cam, w, h); });
      }, (x, t, w, h, S) => {
        const i = S.w > .5 ? S.b : S.a;
        const L = [['막연: "금속"', 'metal'], ['헤어라인 알루미늄', 'brushed aluminum'], ['유광 청자 유약', 'celadon glaze']][i];
        pill(x, L[0], 12, 12, {...(i ? GOLD : DARK), size: fs(w)});
        pill(x, `"${L[1]}"`, 12, 12 + fs(w) + 16, {size: fs(w) - 1, bg: 'rgba(0,0,0,.45)'});
        pill(x, ['반사가 흐릿·정체 불명', '결 방향으로 길게 늘어진 반사', '작고 또렷한 유약 반사점'][i], w / 2, h - fs(w) - 22, {align: 'center', size: fs(w) - 1});
      });
    },

    // ---------- l03 consistent key-light direction ----------
    l03(el) {
      const P = 8;
      return g3card(el, G => {
        const T = G.THREE, S = studio(G, {bg: 0x45423e, floor: 0xcfc6b8, fill: .45, fov: 30});
        S.key.intensity = 0; S.key.castShadow = false; S.scene.environmentIntensity = .35;
        S.objs = [
          new T.Mesh(new T.SphereGeometry(.62, 64, 40), G.clay(0xd9602a, .5)),
          new T.Mesh(new T.BoxGeometry(1.05, 1.05, 1.05), G.clay(0x2f78c4, .5)),
          new T.Mesh(new T.CylinderGeometry(.5, .5, 1.25, 64), G.clay(0x3b9450, .5)),
        ];
        S.objs.forEach((m, i) => { m.position.set((i - 1) * 2.3, i === 0 ? .62 : i === 1 ? .525 : .625, 0); m.castShadow = m.receiveShadow = true; S.scene.add(m); });
        S.objs[1].rotation.y = .5;
        // each object starts with its own light from a different direction; all converge to top-left
        S.dirs0 = [new T.Vector3(3.5, 2.2, 1.5), new T.Vector3(-1.5, 3, -4.5), new T.Vector3(1, 6, 4)].map(v => v.normalize());
        S.dir1 = new T.Vector3(-3.5, 5, 2.5).normalize();
        S.spots = S.objs.map(o => {
          const l = new T.SpotLight(0xfff1e0, 60, 0, .26, .55, 0); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; l.shadow.normalBias = .02;
          l.target = o; S.scene.add(l); return l;
        });
        S.cam.position.set(0, 3.6, 9.2); S.cam.lookAt(0, .4, 0); S.tmp = new T.Vector3();
        return S;
      }, (S, t) => {
        const k = trap(loop(t, P), .25, .48, .85, .98); S.k = k;
        S.spots.forEach((l, i) => {
          S.tmp.copy(S.dirs0[i]).lerp(S.dir1, k).normalize();
          l.position.copy(S.objs[i].position).addScaledVector(S.tmp, 7.5); l.intensity = 2.6;
        });
      }, (x, t, w, h, S) => {
        // sun icons: near each object along its light direction, merging into one top-left sun
        const T = G3.THREE, one = [w * .1, h * .2];
        S.objs.forEach((o, i) => {
          const [ox, oy] = proj(G3, o.position, S.cam, w, h);
          const [lx, ly] = proj(G3, S.tmp.copy(S.spots[i].position).sub(o.position).normalize().multiplyScalar(1.4).add(o.position), S.cam, w, h);
          const sx = lerp(lx, one[0], S.k), sy = lerp(ly, one[1], S.k);
          x.strokeStyle = 'rgba(255,216,138,.55)'; x.setLineDash([4, 4]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(sx, sy); x.lineTo(lerp(sx, ox, .75), lerp(sy, oy, .75)); x.stroke(); x.setLineDash([]);
          x.fillStyle = '#ffd88a'; x.shadowColor = '#ffb84a'; x.shadowBlur = 12; x.beginPath(); x.arc(sx, sy, 7, 0, 7); x.fill(); x.shadowBlur = 0;
          x.strokeStyle = '#ffd88a'; x.lineWidth = 1.5;
          for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; x.beginPath(); x.moveTo(sx + Math.cos(a) * 10, sy + Math.sin(a) * 10); x.lineTo(sx + Math.cos(a) * 14, sy + Math.sin(a) * 14); x.stroke(); }
        });
        const ok = S.k > .9;
        pill(x, ok ? '왼쪽 위 광원 하나로 통일' : S.k < .1 ? '광원 제각각: 그림자 방향 엉망' : '광원을 한쪽으로 모으는 중…', 12, h - fs(w) - 22, {...(ok ? GOLD : DARK), size: fs(w)});
        if (ok) pill(x, '그림자 모두 오른쪽 뒤로', 12, h - 2 * fs(w) - 38, {size: fs(w) - 1});
      });
    },

    // ---------- l04 focal length 35mm vs 85mm ----------
    l04(el) {
      const P = 8, FR = 2.7, ARZ = 30;
      return g3card(el, G => {
        const T = G.THREE, S = G.headScene({bg: 0x23222a, fill: 0.3, backdrop: false});
        S.mesh.rotation.y = 0.45; S.aim(35, 30); S.cam.far = 200;
        S.scene.add(pedestal(G, -1.6));
        const fl = new T.Mesh(new T.PlaneGeometry(200, 120), G.clay(0x4a4540, 1)); fl.rotation.x = -Math.PI / 2; fl.position.set(0, -1.6, -30); fl.receiveShadow = true; S.scene.add(fl);
        // colonnade of arches far behind (z = -ARZ), scaled up so it reads at both focal lengths
        const am = G.clay(0xb7a48e, .8), pil = new T.BoxGeometry(.34, 2.6, .34), arc = new T.TorusGeometry(1.0, .17, 10, 32, Math.PI), row = new T.Group();
        for (let i = -4; i <= 4; i++) {
          const x0 = i * 2.34;
          [-1, 1].forEach(s => { const p = new T.Mesh(pil, am); p.position.set(x0 + s, 1.3, 0); row.add(p); });
          const a = new T.Mesh(arc, am); a.position.set(x0, 2.6, 0); row.add(a);
        }
        row.scale.setScalar(2.0); row.position.set(0, -1.6, -ARZ); S.scene.add(row);
        const wall = new T.Mesh(new T.PlaneGeometry(200, 80), G.clay(0x2c2a33, 1)); wall.position.set(0, 20, -ARZ - 4); S.scene.add(wall);
        const back = new T.DirectionalLight(0xc9d8ff, .9); back.position.set(3, 4, -2); S.scene.add(back);
        return S;
      }, (S, t) => {
        const k = trap(loop(t, P), .12, .42, .62, .92);
        S.f = lerp(35, 85, k); S.fov = 2 * Math.atan(12 / S.f) * 180 / Math.PI; S.d = FR / 2 / Math.tan(S.fov * Math.PI / 360);
        S.cam.fov = S.fov; S.cam.position.set(0, 0.15, S.d); S.cam.lookAt(0, 0.15, 0);
        const d35 = FR / 2 / Math.tan(Math.atan(12 / 35)); S.arch = (S.f / (S.d + ARZ)) / (35 / (d35 + ARZ));
      }, (x, t, w, h, S) => {
        const f = Math.round(S.f), big = f > 80, small = f < 40;
        pill(x, `${f}mm · 거리 ${(S.d * 0.12).toFixed(2)}m`, 12, 12, {...(big || small ? GOLD : DARK), size: fs(w)});
        pill(x, big ? (w < 420 ? '배경 크게 당겨짐' : '85mm: 얼굴 자연스럽고 배경 당겨짐') : small ? (w < 420 ? '코 커짐·배경 작음' : '35mm: 코 커지고 배경 넓고 작음') : '물러나며 초점거리 늘림…', 12, 12 + fs(w) + 16, {size: fs(w) - 1});
        pill(x, `아치 크기 ×${S.arch.toFixed(2)}`, 12, h - fs(w) - 22, {size: fs(w)});
        camMap(x, w, h, S.d, 9.6, S.fov);
      });
    },

    // ---------- l08 subject-to-frame ratio ----------
    l08(el) {
      const P = 8, K = [.3, .6, .92, .6], D = 9;
      return g3card(el, G => {
        const T = G.THREE, S = studio(G, {bg: 0x1f2a2c, floor: 0x31393a, fill: .35, fov: 30});
        const prof = [[0, 0], [.42, 0], [.46, .04], [.47, 1.05], [.44, 1.25], [.22, 1.5], [.16, 1.62], [.16, 1.78], [0, 1.78]].map(([a, b]) => new T.Vector2(a, b));
        const glass = new T.MeshPhysicalMaterial({color: 0xd89a4e, roughness: .06, transmission: .92, thickness: .6, ior: 1.5, attenuationColor: new T.Color(0x9a5a1c), attenuationDistance: .8});
        const body = new T.Mesh(new T.LatheGeometry(prof, 96), glass); body.castShadow = true;
        const cap = new T.Mesh(new T.CylinderGeometry(.19, .19, .24, 48), G.clay(0x2b2b30, .4)); cap.position.y = 1.9; cap.castShadow = true;
        const label = new T.Mesh(new T.CylinderGeometry(.475, .475, .5, 96, 1, true), G.clay(0xeee3cc, .7)); label.position.y = .55;
        S.bottle = new T.Group(); S.bottle.add(body, cap, label); S.scene.add(S.bottle); S.H = 2.02;
        S.key.position.set(-3, 6, 5); S.top = new T.Vector3(0, S.H, 0); S.bot = new T.Vector3(0, 0, 0);
        return S;
      }, (S, t) => {
        const p = loop(t, P) * 4, i = Math.floor(p), f = p - i, k = f < .7 ? 0 : ease.io((f - .7) / .3);
        S.r = lerp(K[i], K[(i + 1) % 4], k);
        S.bottle.rotation.y = t * .25;
        S.cam.fov = 2 * Math.atan(S.H / (2 * D * S.r)) * 180 / Math.PI;
        S.cam.position.set(0, S.H / 2, D); S.cam.lookAt(0, S.H / 2, 0);
      }, (x, t, w, h, S) => {
        const [, ty] = proj(G3, S.top, S.cam, w, h), [, by] = proj(G3, S.bot, S.cam, w, h), pct = Math.round((by - ty) / h * 100);
        const bx = w * .5 + Math.min(w, h) * .32 + 10, good = Math.abs(pct - 60) < 4;
        x.strokeStyle = good ? '#ffd88a' : 'rgba(255,255,255,.8)'; x.lineWidth = 2;
        x.beginPath(); x.moveTo(bx - 6, ty); x.lineTo(bx, ty); x.lineTo(bx, by); x.lineTo(bx - 6, by); x.stroke();
        pill(x, `높이 ${pct}%`, bx + 6, (ty + by) / 2 - 12, {...(good ? GOLD : DARK), size: fs(w)});
        // frame-height ruler on the right edge
        x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(w - 8, 0, 3, h);
        x.fillStyle = good ? '#ffd88a' : '#fff'; x.fillRect(w - 8, ty, 3, by - ty);
        pill(x, pct < 45 ? '너무 작음: 허전함' : pct > 80 ? '너무 큼: 답답함' : '약 60%: 여백 균형', 12, 12, {...(good ? GOLD : DARK), size: fs(w)});
      });
    },

    // ---------- l09 removing the plastic CG look ----------
    l09(el) {
      const P = 9;
      return mount(el, G => {
        const T = G.THREE, S = studio(G, {bg: 0x1e1d22, floor: 0x2b2a2f, fill: .3, fov: 28});
        S.scene.environmentIntensity = .8;
        const col = 0x7fa0b8;
        S.plastic = new T.Mesh(new T.BoxGeometry(1.6, 1.6, 1.6), new T.MeshStandardMaterial({color: col, roughness: .16, metalness: 0}));
        // micro height: grain + blotches + scratches
        const N = 512, r = rng(31), [hc, hg] = canvas(N, N), [rc, rg] = canvas(N, N);
        hg.fillStyle = '#808080'; hg.fillRect(0, 0, N, N); rg.fillStyle = '#b4b4b4'; rg.fillRect(0, 0, N, N);
        for (let i = 0; i < 9000; i++) { const v = r() > .5 ? 255 : 0, s = .6 + r() * 1.8; hg.fillStyle = `rgba(${v},${v},${v},${.1 + r() * .2})`; hg.fillRect(r() * N, r() * N, s * .6, s * .6); }
        for (let i = 0; i < 60; i++) { const v = 120 + r() * 110; rg.fillStyle = `rgba(${v},${v},${v},.25)`; rg.beginPath(); rg.arc(r() * N, r() * N, 10 + r() * 50, 0, 7); rg.fill(); }
        for (let i = 0; i < 4000; i++) { const v = 130 + r() * 110; rg.fillStyle = `rgba(${v},${v},${v},.5)`; rg.fillRect(r() * N, r() * N, 1.5, 1.5); }
        for (let i = 0; i < 55; i++) {
          const x0 = r() * N, y0 = r() * N, a = r() * Math.PI, L = 20 + r() * 90;
          hg.strokeStyle = 'rgba(0,0,0,.55)'; hg.lineWidth = .8; rg.strokeStyle = 'rgba(70,70,70,.8)'; rg.lineWidth = 1;
          for (const g of [hg, rg]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); g.stroke(); }
        }
        const nt = tex(T, toNormal(hc, 1.8), {rep: 2}), rt = tex(T, rc);
        S.real = new T.Mesh(roundedBox(T, 1.6, .09, 6), new T.MeshStandardMaterial({color: col, roughness: 1, roughnessMap: rt, normalMap: nt, normalScale: new T.Vector2(.55, .55), metalness: 0}));
        [S.plastic, S.real].forEach(m => { m.position.y = .8; m.castShadow = m.receiveShadow = true; S.scene.add(m); });
        S.key.position.set(-4, 6, 3.5); S.key.intensity = 2.8;
        S.cam.position.set(0, 2.3, 6.4); S.cam.lookAt(0, .75, 0);
        return S;
      }, (S, t) => {
        const p = loop(t, P);
        S.w = p < .28 ? 0 : p < .4 ? ease.io((p - .28) / .12) : p < .84 ? 1 : 1 - ease.io((p - .84) / .16);
        const ry = .62 + Math.sin(p * Math.PI * 2) * .35;
        [S.plastic, S.real].forEach(m => { m.rotation.set(0, ry, 0); });
      }, (x, S, w, h) => {
        const show = (a) => { S.plastic.visible = !a; S.real.visible = a; G3.draw(x, S.scene, S.cam, w, h); };
        wipe(x, w, h, S.w, () => show(false), () => show(true));
        S.plastic.visible = S.real.visible = true;
      }, (x, t, w, h, S) => {
        const on = S.w > .5;
        pill(x, on ? '미세 거칠기 + 노멀 결 + 모서리 베벨' : '매끈한 CG: 플라스틱 느낌', 12, 12, {...(on ? GOLD : DARK), size: fs(w)});
        if (S.w > 0 && S.w < 1) { pill(x, '적용 후', w * S.w - 8, h - fs(w) - 22, {align: 'right', size: fs(w) - 1}); pill(x, '적용 전', w * S.w + 8, h - fs(w) - 22, {size: fs(w) - 1}); }
        else pill(x, on ? '모서리가 빛을 받아 반짝, 반사가 흩어짐' : '모서리 칼같이 날카롭고 반사 균일', 12, h - fs(w) - 22, {size: fs(w) - 1});
      });
    },
  });
})();
