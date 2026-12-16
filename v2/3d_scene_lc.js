// Light clay scenes: lens effects (c02 c03 c04 c09 c10), colour (d01 d02 d05 d10), focus (l10).
// Lens effects are 2D post-processing on top of one 3D render. Labels use tr(ko,en).
(function () {
  const TAU = Math.PI * 2, PI = Math.PI;
  const lp = (a, b, k) => a + (b - a) * k;
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const io = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const ping = (t, p) => { const u = ((t % p) + p) % p / p; return u < .5 ? u * 2 : 2 - u * 2; };
  const tog = (t, P) => io(cl((ping(t, P) - .18) / .64));
  // hold 0 → rise → hold 1 → fall (same profile as the 2D colour cards)
  const ph = (t, P) => { const u = ((t % P) + P) % P / P; return u < .1 ? 0 : u < .4 ? io((u - .1) / .3) : u < .6 ? 1 : u < .9 ? 1 - io((u - .6) / .3) : 0; };
  const fs = w => (w < 420 ? 12 : 13);
  const tag = (on, w) => ({bg: on ? 'rgba(232,164,0,.92)' : 'rgba(0,0,0,.55)', fg: on ? '#111' : '#fff', size: fs(w)});
  const mixA = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const css = (a, al = 1) => `rgba(${a.map(v => Math.round(v)).join(',')},${al})`;
  const grayA = a => { const l = a[0] * .3 + a[1] * .59 + a[2] * .11; return [l, l, l]; };
  const DPR = () => Math.min(devicePixelRatio || 1, 2);

  // Offscreen 2D buffer matched to the card canvas (pixel size).
  const buf = () => {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    return {c, x, fit(src) {
      if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.filter = 'none';
      x.clearRect(0, 0, c.width, c.height);
    }};
  };
  // Blurred copy of the card, kept only where mask(bx, W, H) paints (destination-in). One ctx.filter pass.
  const blurOver = (B, x, w, h, px, mask) => {
    const src = x.canvas, d = DPR(), W = src.width, H = src.height, pad = Math.ceil(px * d * 2);
    B.fit(src);
    B.x.filter = `blur(${(px * d).toFixed(1)}px)`;
    B.x.drawImage(src, -pad, -pad, W + pad * 2, H + pad * 2);
    B.x.filter = 'none';
    B.x.globalCompositeOperation = 'destination-in'; mask(B.x, W, H, d); B.x.globalCompositeOperation = 'source-over';
    x.drawImage(B.c, 0, 0, w, h);
  };

  // three.js helpers (called inside setup, after G3 exists)
  const srgb = (T, a) => new T.Color().setRGB(a[0] / 255, a[1] / 255, a[2] / 255, T.SRGBColorSpace);
  const dual = (G, a, b, rough = .7) => { const T = G.THREE, m = G.clay(0xffffff, rough); m.userData.a = srgb(T, a); m.userData.b = srgb(T, b); m.color.copy(m.userData.a); return m; };
  const setK = (m, k) => m.color.lerpColors(m.userData.a, m.userData.b, k);
  const keyLight = (T, color, I, pos, size = 6) => {
    const l = new T.DirectionalLight(color, I); l.position.set(...pos); l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, {left: -size, right: size, top: size, bottom: -size, near: .5, far: 80});
    l.shadow.camera.updateProjectionMatrix(); l.shadow.radius = 4; l.shadow.bias = -.0005; l.shadow.normalBias = .02;
    return l;
  };
  const mesh = (T, geo, mat, pos, scene, shadow = true) => { const o = new T.Mesh(geo, mat); if (pos) o.position.set(...pos); o.castShadow = o.receiveShadow = shadow; scene && scene.add(o); return o; };
  const proj = (S, v, w, h) => { const p = S._p || (S._p = v.clone()); p.copy(v).project(S.cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; };
  const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  // Ray through screen point (u,v in 0..1) at distance D from the camera.
  const atScreen = (S, u, v, D, out) => { S._r = S._r || out.clone(); S._r.set(u * 2 - 1, 1 - v * 2, .5).unproject(S.cam).sub(S.cam.position).normalize(); return out.copy(S.cam.position).addScaledVector(S._r, D); };

  const glow = (x, px, py, r, col) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); };

  const C = {};

  /* c02 bokeh balls: clay cup in front, string lights behind. Focus moves to the cup → bulbs bloom into discs. */
  C.c02 = el => {
    const B = buf();
    const L = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) { const u = i / 12; L.push({x: .04 + u * .92, y: .14 + r * .24 + .1 * Math.sin(u * PI) * (r ? -1 : 1) * .6 + .035 * Math.sin(i * 2.3), c: (i + r) % 3}); }
    const cols = [[255, 190, 110], [255, 230, 170], [255, 150, 120]];
    return g3card(el, G => {
      const T = G.THREE, scene = new T.Scene();
      scene.background = new T.Color(0x0d1020);
      const table = mesh(T, new T.PlaneGeometry(10, 10), G.clay(0x3a2a24, .85), [0, 0, -1], scene); table.rotation.x = -PI / 2; table.castShadow = false;
      const pr = [[0, 0], [.3, 0], [.33, .03], [.36, .3], [.41, .82], [.43, .86], [.39, .86], [.35, .32], [.32, .08], [0, .08]].map(([a, b]) => new T.Vector2(a, b));
      const cupM = G.clay(0xe9e1d4, .42), cup = new T.Group(); scene.add(cup);
      mesh(T, new T.LatheGeometry(pr, 48), cupM, null, cup);
      const hd = mesh(T, new T.TorusGeometry(.19, .05, 12, 32, PI), cupM, [.4, .46, 0], cup); hd.rotation.z = -PI / 2;
      const cof = mesh(T, new T.CircleGeometry(.385, 40), G.clay(0x3b2418, .25), [0, .76, 0], cup, false); cof.rotation.x = -PI / 2;
      cup.rotation.y = -.6;
      const bulbs = L.map(p => { const b = new T.Mesh(new T.SphereGeometry(.07, 12, 8), new T.MeshBasicMaterial({color: srgb(T, cols[p.c])})); scene.add(b); return b; });
      const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(new Float32Array(2 * 12 * 2 * 3), 3));
      const wireM = new T.LineBasicMaterial({color: 0x5a5a66, transparent: true}); scene.add(new T.LineSegments(wg, wireM));
      const key = keyLight(T, 0xffe6c8, 2.6, [-3, 5, 4], 3);
      const rim = new T.DirectionalLight(0xffb070, 1.6); rim.position.set(1, 3, -6);
      scene.add(key, rim, new T.HemisphereLight(0x8fa0d0, 0x1a1418, .5));
      const cam = new T.PerspectiveCamera(36, 4 / 3, .1, 100); cam.position.set(0, 1.8, 5.2); cam.lookAt(0, 1.45, 0);
      return {scene, cam, bulbs, wg, wireM, cupC: new T.Vector3(0, .43, 0)};
    }, (S, t) => {
      const k = tog(t, 7); S.k = k;
      S.cam.updateMatrixWorld();
      const pa = S.wg.attributes.position;
      L.forEach((p, i) => atScreen(S, p.x, p.y, 13, S.bulbs[i].position));
      let n = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const a = S.bulbs[r * 13 + i].position, b = S.bulbs[r * 13 + i + 1].position; pa.setXYZ(n++, a.x, a.y + .06, a.z); pa.setXYZ(n++, b.x, b.y + .06, b.z); }
      pa.needsUpdate = true;
      S.wireM.opacity = .9 * (1 - k);
      S.bulbs.forEach(b => b.visible = k < .3);
    }, (x, t, w, h, S) => {
      const k = S.k, m = Math.min(w, h), cx = w / 2, cy = h / 2, md = Math.hypot(cx, cy);
      // cup goes soft when focus sits on the far bulbs
      const bl = (1 - k) * m * .022;
      if (bl > .3) {
        const [ux, uy] = proj(S, S.cupC, w, h);
        blurOver(B, x, w, h, bl, (b, W, H, d) => { const R = m * .34 * d, g = b.createRadialGradient(ux * d, uy * d, R * .55, ux * d, uy * d, R); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); b.fillStyle = g; b.fillRect(0, 0, W, H); });
      }
      x.globalCompositeOperation = 'lighter';
      for (const p of L) {
        const px = p.x * w, py = p.y * h, r = 1.8 + k * m * .075, c = cols[p.c], a = lp(1, .45, k);
        if (k > .02) {
          x.save();
          const dd = Math.hypot(px - cx, py - cy) / md, dl = Math.hypot(px - cx, py - cy) || 1;
          if (dd > .3) { const o = r * .8 * (dd - .3) / .7; x.beginPath(); x.arc(px + (cx - px) / dl * o, py + (cy - py) / dl * o, r, 0, TAU); x.clip(); }
          const g = x.createRadialGradient(px, py, 0, px, py, r);
          g.addColorStop(0, css(c, a * k * .5)); g.addColorStop(.82, css(c, a * k * .65)); g.addColorStop(.95, css(c, a * k)); g.addColorStop(1, css(c, 0));
          x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); x.restore();
        }
        if (k < .3) glow(x, px, py, m * .03, css(c, .55 * (1 - k / .3)));
      }
      x.globalCompositeOperation = 'source-over';
      pill(x, k < .5 ? tr('초점: 뒤 전구 (작은 점)', 'Focus: far bulbs (dots)') : tr('초점 앞 컵: 전구가 빛망울로', 'Focus: cup → bulbs bloom'), 12, 12, tag(k >= .5, w));
    });
  };

  /* c03 tilt-shift miniature: clay town from above; top/bottom blur + saturation turns it into a toy. */
  C.c03 = el => {
    const B = buf();
    return g3card(el, G => {
      const T = G.THREE, scene = new T.Scene(), R = rnd(9);
      scene.background = new T.Color(0x6f8f4e);
      const sat = (c, f) => { const s = {}; c.getHSL(s, T.SRGBColorSpace); return new T.Color().setHSL(s.h, Math.min(1, s.s * f), s.l * (f > 1 ? .97 : 1), T.SRGBColorSpace); };
      const mats = [];
      const dm = (hex, rough = .8) => { const m = G.clay(hex, rough); m.userData.a = m.color.clone(); m.userData.b = sat(m.color, 1.7); mats.push(m); return m; };
      const ground = mesh(T, new T.PlaneGeometry(80, 80), dm(0x6f8f4e, .95), null, scene); ground.rotation.x = -PI / 2; ground.castShadow = false;
      const road = mesh(T, new T.PlaneGeometry(80, 1.3), dm(0x55585c, .9), [0, .01, 0], scene); road.rotation.x = -PI / 2; road.castShadow = false;
      const dash = new T.InstancedMesh(new T.PlaneGeometry(.45, .06), G.clay(0xe8e2c8, .8), 40);
      const M4 = new T.Matrix4(), Q = new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, 0)), V1 = new T.Vector3(1, 1, 1), P = new T.Vector3();
      for (let i = 0; i < 40; i++) dash.setMatrixAt(i, M4.compose(P.set(-20 + i, .02, 0), Q, V1)); scene.add(dash);
      const roofG = new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-.62, 0), new T.Vector2(.62, 0), new T.Vector2(0, .45)]), {depth: .9, bevelEnabled: false}); roofG.translate(0, 0, -.45);
      const H = [];
      for (let r = 0; r < 9; r++) { if (r === 4) continue; for (let i = 0; i < 12; i++) H.push({x: (i - 5.5 + (r % 2) * .5) * 1.75 + (R() - .5) * .3, z: (r - 4) * 1.55, s: .75 + R() * .4, c: Math.floor(R() * 5), ry: (R() - .5) * .3}); }
      const walls = new T.InstancedMesh(new T.BoxGeometry(1, .7, .8), G.clay(0xe9e0cc, .8), H.length);
      const roofs = new T.InstancedMesh(roofG, G.clay(0xffffff, .7), H.length);
      const trees = new T.InstancedMesh(new T.IcosahedronGeometry(.3, 2), G.clay(0xffffff, .85), H.length);
      const roofC = [0xb5452f, 0x3f5f8a, 0x8a5a3a, 0xc9a03a, 0x596b4a].map(h => new T.Color(h)), treeC = new T.Color(0x2f5a35);
      const rA = [], rB = [], tA = treeC.clone(), tB = sat(treeC, 1.7);
      H.forEach((q, i) => {
        const e = new T.Quaternion().setFromEuler(new T.Euler(0, q.ry, 0)), sc = new T.Vector3(q.s, q.s, q.s);
        walls.setMatrixAt(i, M4.compose(P.set(q.x, .35 * q.s, q.z), e, sc));
        roofs.setMatrixAt(i, M4.compose(P.set(q.x, .7 * q.s, q.z), e, sc));
        trees.setMatrixAt(i, M4.compose(P.set(q.x + .85 * q.s, .3, q.z + .2), e, sc));
        rA.push(roofC[q.c]); rB.push(sat(roofC[q.c], 1.6)); roofs.setColorAt(i, roofC[q.c]); trees.setColorAt(i, treeC);
      });
      [walls, roofs, trees].forEach(o => { o.castShadow = o.receiveShadow = true; scene.add(o); });
      const carC = [0xee3333, 0xffdd33, 0x3399ff, 0xffffff, 0x33cc66].map(h => new T.Color(h));
      const cars = new T.InstancedMesh(new T.BoxGeometry(.5, .22, .28), G.clay(0xffffff, .5), 10); cars.castShadow = true;
      const CA = []; for (let i = 0; i < 10; i++) { CA.push({o: R(), v: (.05 + R() * .05) * (i % 2 ? 1 : -1), c: i % 5}); cars.setColorAt(i, carC[i % 5]); } scene.add(cars);
      const cA = carC.map(c => c.clone()), cB = carC.map(c => sat(c, 1.5));
      scene.add(keyLight(T, 0xfff0d8, 2.8, [-6, 10, 5], 11), new T.HemisphereLight(0xdfeaff, 0x55603f, 1.0));
      const cam = new T.PerspectiveCamera(30, 4 / 3, .1, 200); cam.position.set(0, 11, 8.5); cam.lookAt(0, 0, .2);
      return {scene, cam, mats, roofs, trees, rA, rB, tA, tB, cars, CA, cA, cB, M4, P, Q2: new T.Quaternion(), V1, tmp: new T.Color(), road0: new T.Vector3(0, 0, 0)};
    }, (S, t) => {
      const k = tog(t, 7); S.k = k;
      S.mats.forEach(m => setK(m, k));
      S.rA.forEach((a, i) => S.roofs.setColorAt(i, S.tmp.lerpColors(a, S.rB[i], k)));
      S.tmp.lerpColors(S.tA, S.tB, k); for (let i = 0; i < S.rA.length; i++) S.trees.setColorAt(i, S.tmp);
      S.roofs.instanceColor.needsUpdate = S.trees.instanceColor.needsUpdate = true;
      S.CA.forEach((c, i) => {
        const X = ((((c.o + t * c.v) % 1) + 1) % 1) * 24 - 12;
        S.cars.setMatrixAt(i, S.M4.compose(S.P.set(X, .13, c.v > 0 ? .3 : -.3), S.Q2, S.V1));
        S.cars.setColorAt(i, S.tmp.lerpColors(S.cA[c.c], S.cB[c.c], k));
      });
      S.cars.instanceMatrix.needsUpdate = S.cars.instanceColor.needsUpdate = true;
    }, (x, t, w, h, S) => {
      const k = S.k, m = Math.min(w, h), fc = proj(S, S.road0, w, h)[1], band = h * .1, bl = k * m * .022;
      if (bl > .3) blurOver(B, x, w, h, bl, (b, W, H, d) => {
        const g = b.createLinearGradient(0, 0, 0, H), s = v => cl(v / h);
        g.addColorStop(0, '#000'); g.addColorStop(s(fc - band * 2.6), '#000'); g.addColorStop(s(fc - band), 'rgba(0,0,0,0)');
        g.addColorStop(s(fc + band), 'rgba(0,0,0,0)'); g.addColorStop(s(fc + band * 2.6), '#000'); g.addColorStop(1, '#000');
        b.fillStyle = g; b.fillRect(0, 0, W, H);
      });
      if (k > .5) { x.globalAlpha = (k - .5) * 2; x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1; x.setLineDash([5, 5]); x.beginPath(); x.moveTo(0, fc - band); x.lineTo(w, fc - band); x.moveTo(0, fc + band); x.lineTo(w, fc + band); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
      pill(x, k < .5 ? tr('일반 촬영', 'Normal shot') : tr('틸트 시프트: 모형처럼', 'Tilt-shift: looks like a toy'), 12, h - 12 - fs(w) - 10, tag(k >= .5, w));
    });
  };

  /* c04 anamorphic flare: clay car at night; headlights flare round (spherical) vs long blue streak (anamorphic). */
  C.c04 = el => g3card(el, G => {
    const T = G.THREE, scene = new T.Scene(), R = rnd(4);
    scene.background = new T.Color(0x05070d);
    const road = mesh(T, new T.PlaneGeometry(60, 40), G.clay(0x1a1d24, .55), [0, 0, -5], scene); road.rotation.x = -PI / 2; road.castShadow = false;
    const bM = G.clay(0x1e2332, .9), winM = new T.MeshBasicMaterial({color: 0x6b5a3c});
    const win = new T.InstancedMesh(new T.PlaneGeometry(.28, .36), winM, 60); let wn = 0; const M4 = new T.Matrix4();
    for (let i = 0; i < 14; i++) {
      const bw = 1.7, bh = 2 + R() * 4.5, bx = -12 + i * 1.75; mesh(T, new T.BoxGeometry(bw, bh, 1.6), bM, [bx, bh / 2, -9], scene, false);
      for (let j = 0; j < 4 && wn < 60; j++) if (R() < .5) win.setMatrixAt(wn++, M4.makeTranslation(bx + (R() - .5) * 1.1, .6 + R() * (bh - 1), -8.19));
    }
    win.count = wn; scene.add(win);
    const car = new T.Group(); scene.add(car);
    const paint = G.clay(0xd8d2c6, .45), dark = G.clay(0x15161a, .6);
    mesh(T, new T.BoxGeometry(1.8, .5, 3.6), paint, [0, .55, 0], car);
    mesh(T, new T.BoxGeometry(1.5, .45, 1.7), paint, [0, 1.02, -.3], car);
    mesh(T, new T.BoxGeometry(1.42, .36, .05), G.clay(0x20283a, .15), [0, 1.02, .56], car); // windscreen
    [[-.8, 1.2], [.8, 1.2], [-.8, -1.2], [.8, -1.2]].forEach(([wx, wz]) => { const wh = mesh(T, new T.CylinderGeometry(.32, .32, .25, 20), dark, [wx, .32, wz], car); wh.rotation.z = PI / 2; });
    mesh(T, new T.BoxGeometry(.8, .16, .05), dark, [0, .5, 1.81], car);
    const hm = new T.MeshBasicMaterial({color: 0xffffff});
    const hl = [-.62, .62].map(hx => mesh(T, new T.SphereGeometry(.11, 16, 10), hm, [hx, .62, 1.79], car, false));
    const spot = new T.SpotLight(0xfff2dc, 14, 14, .6, .7, 1.6); spot.position.set(0, .6, 1.9); spot.target.position.set(0, 0, 8); car.add(spot, spot.target);
    const moon = new T.DirectionalLight(0x9aa8ff, 1.6); moon.position.set(-5, 7, 5);
    scene.add(moon, new T.HemisphereLight(0x4a5a8a, 0x05060a, 1.2));
    const cam = new T.PerspectiveCamera(34, 4 / 3, .1, 100);
    return {scene, cam, hl, mid: new T.Vector3(), a: new T.Vector3(), b: new T.Vector3()};
  }, (S, t) => {
    S.ana = io(cl((ping(t, 8) - .2) / .6));
    const p = io(ping(t + 1, 8)), cx = lp(2.3, -2.3, p);
    S.cam.position.set(cx, 1.2, 10); S.cam.lookAt(cx, .9, 0);
  }, (x, t, w, h, S) => {
    const m = Math.min(w, h), ana = S.ana, cx = w / 2, cy = h / 2;
    S.hl[0].getWorldPosition(S.a); S.hl[1].getWorldPosition(S.b);
    const A = proj(S, S.a, w, h), Bp = proj(S, S.b, w, h), lx = (A[0] + Bp[0]) / 2, ly = (A[1] + Bp[1]) / 2;
    x.globalCompositeOperation = 'lighter';
    for (const [px, py] of [A, Bp]) { glow(x, px, py, m * .09, 'rgba(255,250,240,.85)'); x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, m * .014, 0, TAU); x.fill(); }
    const sp = 1 - ana;
    if (sp > .01) {
      glow(x, lx, ly, m * .3, `rgba(255,220,180,${.25 * sp})`);
      x.strokeStyle = `rgba(255,240,220,${.5 * sp})`; x.lineWidth = 1.5;
      for (const [px, py] of [A, Bp]) for (let i = 0; i < 6; i++) { const a = i / 6 * PI; x.beginPath(); x.moveTo(px - Math.cos(a) * m * .13, py - Math.sin(a) * m * .13); x.lineTo(px + Math.cos(a) * m * .13, py + Math.sin(a) * m * .13); x.stroke(); }
      for (const [f, r, c] of [[.6, .05, '120,255,160'], [1.3, .09, '255,140,90'], [1.7, .04, '140,170,255']]) { const gx = lx + (cx - lx) * f * 1.4, gy = ly + (cy - ly) * f * 1.4; x.fillStyle = `rgba(${c},${.22 * sp})`; x.beginPath(); x.arc(gx, gy, m * r, 0, TAU); x.fill(); }
    }
    if (ana > .01) {
      const sg = x.createLinearGradient(0, 0, w, 0), p = cl(lx / w);
      sg.addColorStop(0, 'rgba(60,120,255,0)'); sg.addColorStop(Math.max(0, p - .35), `rgba(70,140,255,${.3 * ana})`); sg.addColorStop(p, `rgba(200,230,255,${.95 * ana})`); sg.addColorStop(Math.min(1, p + .35), `rgba(70,140,255,${.3 * ana})`); sg.addColorStop(1, 'rgba(60,120,255,0)');
      x.fillStyle = sg; x.fillRect(0, ly - m * .007, w, m * .014);
      x.save(); x.translate(lx, ly); x.scale(6, .6); glow(x, 0, 0, m * .08, `rgba(80,140,255,${.4 * ana})`); x.restore();
      for (const [f, r] of [[.7, .05], [1.25, .08], [1.6, .035]]) { const gx = lx + (cx - lx) * f * 1.4, gy = ly + (cy - ly) * f * 1.4; x.save(); x.translate(gx, gy); x.scale(.55, 1.25); x.fillStyle = `rgba(90,150,255,${.22 * ana})`; x.beginPath(); x.arc(0, 0, m * r, 0, TAU); x.fill(); x.restore(); }
    }
    x.globalCompositeOperation = 'source-over';
    const lb = h * .1 * ana; x.fillStyle = '#000'; x.fillRect(0, 0, w, lb); x.fillRect(0, h - lb, w, lb);
    pill(x, ana < .5 ? tr('일반 렌즈: 둥근 번짐', 'Spherical lens: round glow') : tr('아나모픽: 가로 줄기 플레어', 'Anamorphic: horizontal streak'), 12, 12 + lb, {bg: ana >= .5 ? 'rgba(43,91,184,.95)' : 'rgba(255,255,255,.16)', fg: '#fff', size: fs(w)});
  });

  /* c09 chromatic aberration: white clay window grid on a dark wall; R/G/B split grows toward the edges. */
  C.c09 = el => {
    const BB = [buf(), buf(), buf()], CH = ['#ff0000', '#00ff00', '#0000ff'];
    return g3card(el, G => {
      const T = G.THREE, scene = new T.Scene();
      scene.background = new T.Color(0x060608);
      mesh(T, new T.PlaneGeometry(40, 24), G.clay(0x141418, .95), [0, 0, 0], scene).castShadow = false;
      const wM = G.clay(0xf4f1ea, .5);
      const vG = new T.BoxGeometry(.11, 14, .2), hG = new T.BoxGeometry(24, .11, .2);
      for (let i = -7; i <= 7; i++) mesh(T, vG, wM, [i * 1.25, 0, .1], scene);
      for (let j = -4; j <= 4; j++) mesh(T, hG, wM, [0, j * 1.25 + .625, .1], scene);
      mesh(T, new T.SphereGeometry(.42, 40, 24), wM, [0, 0, .6], scene);
      scene.add(keyLight(T, 0xfff4e6, 2.6, [-3, 4, 8], 9), new T.HemisphereLight(0xffffff, 0x303030, .7));
      const cam = new T.PerspectiveCamera(40, 4 / 3, .1, 100);
      return {scene, cam};
    }, (S, t) => {
      S.a = .004 + .028 * tog(t, 6);
      S.cam.position.set(Math.sin(t * TAU / 6) * .35, Math.cos(t * TAU / 6) * .12, 8.5); S.cam.lookAt(0, 0, .6);
    }, (x, t, w, h, S) => {
      const src = x.canvas, a = S.a, cx = w / 2, cy = h / 2, m = Math.min(w, h);
      BB.forEach((B, i) => { B.fit(src); B.x.drawImage(src, 0, 0); B.x.globalCompositeOperation = 'multiply'; B.x.fillStyle = CH[i]; B.x.fillRect(0, 0, src.width, src.height); B.x.globalCompositeOperation = 'source-over'; });
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
      [1 + a, 1, 1 - a].forEach((s, i) => x.drawImage(BB[i].c, cx - w * s / 2, cy - h * s / 2, w * s, h * s));
      x.globalCompositeOperation = 'source-over';
      pill(x, tr('중심: 깨끗', 'Center: clean'), cx, cy + m * .13, {align: 'center', bg: 'rgba(30,30,30,.85)', size: fs(w)});
      pill(x, tr('가장자리: 색 번짐', 'Edges: color fringing'), w - 12, h - 12 - fs(w) - 10, {align: 'right', bg: 'rgba(138,59,107,.95)', size: fs(w)});
    });
  };

  /* c10 vignetting: clay valley with a tiny hiker on the path; corners darken and pull the eye to the centre. */
  C.c10 = el => g3card(el, G => {
    const T = G.THREE, scene = new T.Scene(), R = rnd(12);
    scene.background = new T.Color(0xf1d7a6); scene.fog = new T.Fog(0xf0cf9c, 16, 46);
    const gr = mesh(T, new T.PlaneGeometry(120, 120), G.clay(0x7d8f5a, .95), null, scene); gr.rotation.x = -PI / 2; gr.castShadow = false;
    const mM = G.clay(0xa5876a, .9);
    [[-9, -34, 8, 5], [4, -38, 10, 7.5], [14, -32, 7, 4.5], [-20, -36, 9, 6]].forEach(([x, z, r, hh]) => mesh(T, new T.ConeGeometry(r, hh, 9), mM, [x, hh / 2, z], scene, false));
    const sh = new T.Shape([new T.Vector2(-1.4, 0), new T.Vector2(1.4, 0), new T.Vector2(.18, 18), new T.Vector2(-.18, 18)]);
    const path = mesh(T, new T.ShapeGeometry(sh), G.clay(0xd6c39a, .9), [0, .02, 5], scene, false); path.rotation.x = -PI / 2; path.receiveShadow = true;
    const coneG = new T.ConeGeometry(.55, 1.6, 10), trunkG = new T.CylinderGeometry(.08, .1, .45, 8), pine = G.clay(0x3f5a2c, .85), bark = G.clay(0x5a4030, .9);
    for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, z = 3 - i * 1.3, xx = side * (2 + R() * 4.5), s = .8 + R() * .6; const g = new T.Group(); g.position.set(xx, 0, z); g.scale.setScalar(s); mesh(T, trunkG, bark, [0, .22, 0], g); mesh(T, coneG, pine, [0, 1.2, 0], g); scene.add(g); }
    const hiker = new T.Group(); hiker.position.set(0, 0, -4); scene.add(hiker);
    mesh(T, new T.CapsuleGeometry(.11, .26, 4, 10), G.clay(0xc0392b, .6), [0, .3, 0], hiker);
    mesh(T, new T.SphereGeometry(.1, 16, 12), G.clay(0x2a1d16, .7), [0, .62, 0], hiker);
    mesh(T, new T.BoxGeometry(.16, .2, .1), G.clay(0x3b4a2c, .8), [0, .36, .12], hiker);
    scene.add(keyLight(T, 0xffe6c0, 2.8, [-6, 9, 4], 10), new T.HemisphereLight(0xfff0dc, 0x51613f, 1.1));
    const cam = new T.PerspectiveCamera(40, 4 / 3, .1, 200);
    return {scene, cam};
  }, (S, t) => {
    S.k = tog(t, 6);
    S.cam.position.set(Math.sin(t * TAU / 6) * .25, 1.7, 5); S.cam.lookAt(0, .75, -4);
  }, (x, t, w, h, S) => {
    const k = S.k, R = Math.hypot(w, h) / 2, g = x.createRadialGradient(w / 2, h * .55, R * .3, w / 2, h / 2, R);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.6, `rgba(0,0,0,${.4 * k})`); g.addColorStop(1, `rgba(0,0,0,${.88 * k})`);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    pill(x, k < .5 ? tr('비네팅 없음', 'No vignette') : tr('비네팅: 시선이 중앙으로', 'Vignette: eye goes to center'), 12, 12, tag(k >= .5, w));
  });

  /* d01 60-30-10: clay living room. Three colours scattered evenly → wall/floor 60, sofa/rug 30, cushions/lamp/art 10. */
  const P0 = [233, 226, 214], P1 = [47, 74, 107], P2 = [232, 100, 60], PAL = [P0, P1, P2];
  C.d01 = el => g3card(el, G => {
    const T = G.THREE, scene = new T.Scene();
    scene.background = new T.Color(0xf7f5f1);
    const parts = [];
    const add = (geo, before, after, pos, rough = .8, extra) => { const m = dual(G, PAL[before], after === 'floor' ? [214, 204, 188] : PAL[after], rough); const o = mesh(T, geo, m, pos, scene); if (extra) extra(o); parts.push({m, d: (parts.length * .37) % .45}); return o; };
    add(new T.BoxGeometry(4.2, 5, .1), 2, 0, [-3.6, 2.5, -2.2], .95);
    add(new T.BoxGeometry(3, 5, .1), 0, 0, [0, 2.5, -2.2], .95);
    add(new T.BoxGeometry(4.2, 5, .1), 1, 0, [3.6, 2.5, -2.2], .95);
    add(new T.PlaneGeometry(12, 8), 1, 'floor', [0, 0, 1.8], .95, o => { o.rotation.x = -PI / 2; o.castShadow = false; });
    add(new T.BoxGeometry(5.6, .05, 2.9), 1, 1, [0, .03, .55], .95);
    add(new T.BoxGeometry(1.1, .5, .75), 0, 1, [-2.3, .25, .7], .75);
    add(new T.BoxGeometry(1.2, 4.6, .12), 2, 1, [4.2, 2.4, -2.05], .9);
    add(new T.BoxGeometry(3.6, .5, 1.1), 2, 1, [0, .45, -1.2], .75);
    add(new T.BoxGeometry(3.6, .9, .32), 1, 1, [0, 1.0, -1.66], .75);
    add(new T.BoxGeometry(.32, .75, 1.2), 0, 1, [-1.96, .55, -1.2], .75);
    add(new T.BoxGeometry(.32, .75, 1.2), 1, 1, [1.96, .55, -1.2], .75);
    add(new T.SphereGeometry(.46, 24, 16), 1, 2, [-.85, .95, -1.32], .7, o => { o.scale.set(1, .95, .38); o.rotation.z = .15; });
    add(new T.SphereGeometry(.42, 24, 16), 0, 2, [.9, .92, -1.32], .7, o => { o.scale.set(1, .95, .38); o.rotation.z = -.2; });
    add(new T.BoxGeometry(1.5, 1.05, .06), 0, 2, [-2.6, 2.7, -2.12], .8);
    add(new T.CylinderGeometry(.36, .6, .62, 28, 1, true), 0, 2, [2.85, 1.95, -1.4], .8, o => { o.material.side = T.DoubleSide; });
    add(new T.SphereGeometry(.24, 20, 14), 2, 2, [-2.4, .76, .7], .45, o => o.scale.set(1, 1.3, 1));
    const stand = G.clay(0x3a3a3c, .5);
    mesh(T, new T.CylinderGeometry(.03, .03, 1.7, 8), stand, [2.85, .85, -1.4], scene);
    mesh(T, new T.CylinderGeometry(.25, .28, .05, 20), stand, [2.85, .03, -1.4], scene);
    scene.add(keyLight(T, 0xfff2e2, 2.2, [-3, 6, 5], 6), new T.HemisphereLight(0xfff8ee, 0x9a8f80, 1.25));
    const cam = new T.PerspectiveCamera(40, 4 / 3, .1, 100); cam.position.set(0, 2.2, 6.0); cam.lookAt(0, 1.2, -1);
    return {scene, cam, parts};
  }, (S, t) => {
    const k = ph(t, 7); S.k = k;
    S.parts.forEach(p => setK(p.m, io(cl(k * 1.45 - p.d))));
  }, (x, t, w, h, S) => {
    const k = S.k, f = fs(w);
    pill(x, k > .5 ? tr('적용 후 · 면적에 차등', 'After · 60-30-10') : tr('적용 전 · 3등분', 'Before · equal thirds'), 12, 12, tag(k > .5, w));
    const pc = [lp(34, 60, k), lp(33, 30, k), lp(33, 10, k)], bw = w - 24, bh = f + 8, by = h - bh - 12;
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.roundRect(10, by - 2, bw + 4, bh + 4, 6); x.fill();
    let bx = 12; x.font = `700 ${f - 1}px Pretendard,sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'center';
    pc.forEach((p, i) => { const sw = bw * p / 100; x.fillStyle = css(PAL[i]); x.fillRect(bx, by, sw, bh); x.fillStyle = i ? '#fff' : '#333'; if (sw > 22) x.fillText(Math.round(p) + '', bx + sw / 2, by + bh / 2 + 1); bx += sw; });
    x.textAlign = 'left';
  });

  /* d02 selective colour: clay street in the rain fades to grey; only the red umbrella keeps its colour. */
  C.d02 = el => {
    const rain = (() => { const R = rnd(3), a = []; for (let i = 0; i < 70; i++) a.push([R(), R()]); return a; })();
    return g3card(el, G => {
      const T = G.THREE, scene = new T.Scene(), R = rnd(3), mats = [];
      const dm = (a, rough = .8) => { const m = dual(G, a, grayA(a), rough); mats.push(m); return m; };
      const skyA = srgb(T, [150, 185, 220]), skyB = srgb(T, grayA([150, 185, 220]));
      scene.background = skyA.clone();
      const road = mesh(T, new T.PlaneGeometry(60, 30), dm([70, 72, 80], .6), [0, 0, 2], scene); road.rotation.x = -PI / 2; road.castShadow = false;
      const walk = mesh(T, new T.BoxGeometry(60, .12, 2.2), dm([150, 146, 140], .9), [0, .06, -2.6], scene);
      const lane = dm([235, 220, 120]); for (let i = -6; i <= 6; i++) { const d = mesh(T, new T.PlaneGeometry(.9, .1), lane, [i * 1.8, .015, 1.6], scene, false); d.rotation.x = -PI / 2; }
      const BC = [[180, 120, 90], [90, 130, 170], [200, 170, 90], [120, 150, 110], [170, 100, 120]];
      const winG = new T.BoxGeometry(.3, .4, .05);
      let X = -9, n = 0;
      while (X < 9) {
        const bw = 1.4 + R() * 1.4, bh = 2.6 + R() * 3.4, c = BC[n++ % 5];
        mesh(T, new T.BoxGeometry(bw - .06, bh, 2), dm(c), [X + bw / 2, bh / 2, -4.7], scene);
        const wm = dm(mixA(c, [250, 240, 200], .5), .6);
        for (let r = 0; r < Math.floor((bh - .6) / .9); r++) for (let q = 0; q < 2; q++) mesh(T, winG, wm, [X + bw * (.3 + q * .4), .9 + r * .9, -3.68], scene, false);
        X += bw;
      }
      const tree = new T.Group(); tree.position.set(-3.6, 0, -2.4); scene.add(tree);
      mesh(T, new T.CylinderGeometry(.09, .13, 1.6, 10), dm([100, 70, 50]), [0, .8, 0], tree);
      mesh(T, new T.IcosahedronGeometry(.8, 3), dm([70, 150, 80]), [0, 2, 0], tree);
      const fig = new T.Group(); scene.add(fig);
      mesh(T, new T.CapsuleGeometry(.2, .75, 4, 12), dm([40, 40, 60]), [0, .58, 0], fig);
      mesh(T, new T.SphereGeometry(.16, 20, 14), dm([220, 180, 150]), [0, 1.3, 0], fig);
      mesh(T, new T.CylinderGeometry(.015, .015, 1.0, 6), G.clay(0x333333, .5), [.03, 1.55, 0], fig);
      const um = new T.MeshStandardMaterial({color: 0xd8262c, roughness: .45, flatShading: true, side: T.DoubleSide});
      mesh(T, new T.SphereGeometry(.85, 8, 4, 0, TAU, 0, PI / 2.6), um, [.03, 1.55, 0], fig);
      scene.add(keyLight(T, 0xfff4ea, 2.0, [-4, 8, 6], 8), new T.HemisphereLight(0xeef2ff, 0x5a5a60, 1.2));
      const cam = new T.PerspectiveCamera(38, 4 / 3, .1, 100); cam.position.set(0, 1.7, 7.4); cam.lookAt(0, 1.7, 0);
      return {scene, cam, mats, fig, skyA, skyB};
    }, (S, t) => {
      const k = ph(t, 6); S.k = k;
      S.mats.forEach(m => setK(m, k)); S.scene.background.lerpColors(S.skyA, S.skyB, k);
      S.fig.position.set(1.6 + Math.sin(t * TAU / 6) * .35, 0, .3);
    }, (x, t, w, h, S) => {
      const m = Math.min(w, h);
      x.strokeStyle = 'rgba(210,218,230,.45)'; x.lineWidth = 1; x.beginPath();
      for (const r of rain) { const ry = (((r[1] + t * .6) % 1) + 1) % 1; x.moveTo(r[0] * w, ry * h); x.lineTo(r[0] * w - 3, ry * h + m * .04); } x.stroke();
      pill(x, S.k > .5 ? tr('강조색 하나만 남김', 'Only one accent color left') : tr('일반 컬러', 'Full color'), 12, 12, tag(S.k > .5, w));
    });
  };

  /* d05 Morandi: five clay bottles go from pure primaries to greyed, dusty tones. */
  C.d05 = el => {
    const V = [[40, 90, 200], [220, 40, 50], [240, 190, 30], [30, 160, 90], [230, 110, 40]];
    const M = [[150, 160, 170], [190, 150, 145], [205, 190, 160], [150, 165, 150], [200, 170, 150]];
    return g3card(el, G => {
      const T = G.THREE, scene = new T.Scene();
      const bgA = srgb(T, [250, 250, 252]), bgB = srgb(T, [225, 219, 210]);
      scene.background = bgA.clone();
      const wall = mesh(T, new T.PlaneGeometry(30, 14), dual(G, [246, 246, 248], [222, 215, 205], .95), [0, 5, -2.5], scene); wall.castShadow = false;
      const table = mesh(T, new T.PlaneGeometry(30, 10), dual(G, [200, 200, 205], [196, 188, 176], .9), [0, 0, 2.5], scene); table.rotation.x = -PI / 2; table.castShadow = false;
      // bottle profile: body radius r, height H, neck radius nr
      const prof = (r, H, nr, sh) => [[0, 0], [r * .92, 0], [r, .05 * H], [r, sh * H], [r * .75, (sh + .1) * H], [nr * 1.05, (sh + .2) * H], [nr, .9 * H], [nr * 1.25, .97 * H], [nr * 1.1, H], [0, H]].map(([a, b]) => new T.Vector2(a, b));
      const shapes = [[.42, 1.7, .13, .55, -2.4, -.2], [.3, 2.4, .1, .62, -1.2, .35], [.5, 1.35, .2, .45, 0, -.1], [.36, 2.05, .09, .6, 1.2, .3], [.26, 2.6, .08, .7, 2.3, -.25]];
      const mats = shapes.map(([r, H, nr, s, px, pz], i) => { const m = dual(G, V[i], M[i], .5); mesh(T, new T.LatheGeometry(prof(r, H, nr, s), 40), m, [px, 0, pz], scene); return m; });
      scene.add(keyLight(T, 0xfff4e6, 2.4, [-3, 6, 4], 4), new T.HemisphereLight(0xffffff, 0xa09a90, 1.1));
      const cam = new T.PerspectiveCamera(34, 4 / 3, .1, 100);
      return {scene, cam, mats, wall, table, bgA, bgB};
    }, (S, t) => {
      const k = ph(t, 6); S.k = k;
      S.mats.forEach(m => setK(m, k)); setK(S.wall.material, k); setK(S.table.material, k); S.scene.background.lerpColors(S.bgA, S.bgB, k);
      const a = Math.sin(t * TAU / 6) * .12;
      S.cam.position.set(Math.sin(a) * 7.2, 1.9, Math.cos(a) * 7.2); S.cam.lookAt(0, 1.05, 0);
    }, (x, t, w, h, S) => {
      const k = S.k, s = Math.max(14, Math.min(w, h) * .065), y = h - s - 12;
      V.forEach((c, i) => { const X = 12 + i * (s + 5); x.fillStyle = css(mixA(c, M[i], k)); x.beginPath(); x.roundRect(X, y, s, s, 3); x.fill(); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 1.5; x.stroke(); });
      pill(x, k > .5 ? tr('회색을 섞어 채도↓', 'Grey mixed in: chroma ↓') : tr('원색 그대로', 'Pure primaries'), 12, 12, {bg: 'rgba(255,255,255,.75)', fg: '#333', size: fs(w)});
    });
  };

  /* d10 tonal separation: five clay ridges, all the same black → each layer one value lighter toward the back. */
  C.d10 = el => {
    const D0 = [18, 20, 26], SS = [[78, 88, 108], [58, 66, 84], [42, 48, 62], [28, 32, 42], [14, 16, 20]];
    return g3card(el, G => {
      const T = G.THREE, scene = new T.Scene(), R = rnd(5);
      const bgA = srgb(T, [22, 24, 30]), bgB = srgb(T, [98, 108, 128]);
      scene.background = bgA.clone();
      const tn = Math.tan(20 * PI / 180), Ds = [30, 21, 14.5, 9.5, 6];
      const ridges = Ds.map((D, i) => {
        const q = []; for (let j = 0; j < 4; j++) q.push([R() * TAU, 1 + R() * 3, R()]);
        const half = D * tn * 1.9 + 2, base = (1 - 2 * (.4 + i * .105)) * tn * D, amp = .07 * tn * D, pts = [];
        for (let s = 0; s <= 90; s++) { const X = -half + 2 * half * s / 90, u = X / (2 * D * tn * 1.5) + .5; let y = base; q.forEach(p => y += Math.sin(u * p[1] * TAU * .5 + p[0]) * amp * (p[2] + .4)); pts.push(new T.Vector2(X, y)); }
        pts.push(new T.Vector2(half, -D), new T.Vector2(-half, -D));
        const geo = new T.ExtrudeGeometry(new T.Shape(pts), {depth: .4, bevelEnabled: true, bevelThickness: .12 * D / 10, bevelSize: .1 * D / 10, bevelSegments: 2, curveSegments: 4});
        const m = dual(G, D0, SS[i], .9); m.emissive = new T.Color(); m.userData.e = .55;
        const o = mesh(T, geo, m, [0, 0, -D], scene, false); return o;
      });
      const moon = new T.Mesh(new T.SphereGeometry(1.6, 24, 16), new T.MeshBasicMaterial({color: 0xebebe1, transparent: true})); scene.add(moon);
      const rim = new T.DirectionalLight(0xc8d4ff, 1.2); rim.position.set(4, 5, -10);
      scene.add(rim, new T.HemisphereLight(0x9aa6c0, 0x101216, .9));
      const cam = new T.PerspectiveCamera(40, 4 / 3, .1, 200); cam.position.set(0, 0, 0); cam.lookAt(0, 0, -1);
      return {scene, cam, ridges, moon, bgA, bgB, Ds};
    }, (S, t) => {
      const k = ph(t, 6); S.k = k;
      S.scene.background.lerpColors(S.bgA, S.bgB, k);
      S.ridges.forEach((o, i) => { setK(o.material, k); o.material.emissive.copy(o.material.color).multiplyScalar(o.material.userData.e); o.position.x = Math.sin(t * TAU / 6 + i) * .015 * S.Ds[i]; });
      S.cam.updateMatrixWorld(); atScreen(S, .78, .2, 60, S.moon.position); S.moon.material.opacity = .3 + .7 * k;
    }, (x, t, w, h, S) => {
      const k = S.k, s = Math.max(14, Math.min(w, h) * .06);
      for (let i = 0; i < 5; i++) { const X = 12 + i * (s + 4); x.fillStyle = css(mixA(D0, SS[i], k)); x.fillRect(X, 12, s, s); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1; x.strokeRect(X + .5, 12.5, s - 1, s - 1); }
      pill(x, k > .5 ? tr('명도 단계로 층 분리', 'Value steps separate layers') : tr('모두 같은 검정', 'All the same black'), 12, 18 + s, tag(k > .5, w));
    });
  };

  /* l10 single focal point: four bright clay objects compete; three sink (grey, smaller, dimmer), the red ball holds the gaze. */
  C.l10 = el => g3card(el, G => {
    const T = G.THREE, scene = new T.Scene();
    const bgA = srgb(T, [74, 79, 92]), bgB = srgb(T, [35, 38, 45]); scene.background = bgA.clone();
    const sweepM = dual(G, [96, 102, 116], [46, 49, 57], .95);
    const floor = mesh(T, new T.PlaneGeometry(30, 20), sweepM, [0, 0, 2], scene); floor.rotation.x = -PI / 2; floor.castShadow = false;
    mesh(T, new T.PlaneGeometry(30, 12), sweepM, [0, 6, -3.5], scene).castShadow = false;
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 8; const sx = sc.getContext('2d');
    for (let i = 0; i < 16; i++) { sx.fillStyle = i % 2 ? '#7a8192' : '#5d6372'; sx.fillRect(i * 16, 0, 8, 8); }
    const st = new T.CanvasTexture(sc); st.colorSpace = T.SRGBColorSpace; st.wrapS = T.RepeatWrapping; st.repeat.set(3, 1);
    const stripeM = new T.MeshBasicMaterial({map: st, transparent: true}); const stripes = new T.Mesh(new T.PlaneGeometry(30, 12), stripeM); stripes.position.set(0, 6, -3.48); scene.add(stripes);
    const starS = new T.Shape(); for (let q = 0; q < 10; q++) { const r = q % 2 ? .24 : .58, a = q * PI / 5 + PI / 2; q ? starS.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starS.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const starG = new T.ExtrudeGeometry(starS, {depth: .22, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 3}); starG.translate(0, 0, -.11);
    const defs = [
      {geo: new T.SphereGeometry(.55, 40, 24), c: [224, 49, 49], p: [1.2, .55, .6]},
      {geo: starG, c: [250, 176, 5], p: [-2.1, .72, -1.3]},
      {geo: new T.BoxGeometry(.8, .8, .8), c: [21, 170, 191], p: [-.7, .4, 1.1], ry: .5},
      {geo: new T.ConeGeometry(.6, 1.05, 4), c: [190, 75, 219], p: [2.9, .525, -1.6], ry: .3},
    ];
    const objs = defs.map((d, i) => { const m = dual(G, d.c, i ? mixA(d.c, [92, 96, 106], .85) : d.c, i ? .6 : .35); const o = mesh(T, d.geo, m, d.p, scene); o.rotation.y = d.ry || 0; o.userData.y = d.p[1]; return o; });
    const key = keyLight(T, 0xfff2e6, 2.4, [-3, 6, 5], 5), hemi = new T.HemisphereLight(0xe6ecff, 0x3a3630, 1.1);
    const spot = new T.SpotLight(0xffe8d8, 0, 0, .38, .7, 0); spot.position.set(2.2, 5, 3.5); spot.target = objs[0]; scene.add(key, hemi, spot);
    const cam = new T.PerspectiveCamera(38, 4 / 3, .1, 100); cam.position.set(0, 2.3, 6.8); cam.lookAt(0, .65, 0);
    return {scene, cam, objs, key, hemi, spot, sweepM, stripeM, bgA, bgB};
  }, (S, t) => {
    const k = io(cl(ping(t, 8) * 1.5 - .25)); S.k = k;
    S.scene.background.lerpColors(S.bgA, S.bgB, k); setK(S.sweepM, k); S.stripeM.opacity = (1 - k) * .55;
    S.objs.forEach((o, i) => { if (!i) return; setK(o.material, k); const s = lp(1, .72, k); o.scale.setScalar(s); o.position.y = o.userData.y * s; });
    S.objs[1].rotation.y = Math.sin(t * TAU / 8) * .5;
    S.key.intensity = lp(2.4, 1.4, k); S.hemi.intensity = lp(1.1, .6, k); S.spot.intensity = 9 * k;
  }, (x, t, w, h, S) => {
    const k = S.k, m = Math.min(w, h), O = S.objs.map(o => proj(S, o.position, w, h));
    const n = Math.floor(t / .4), ai = n % 4 === 0 ? 1 : n % 4, bi = (n + 1) % 4 === 0 ? 2 : (n + 1) % 4, u = 1 - (1 - cl((t % .4) / .15)) ** 3;
    const hp = [lp(O[ai][0], O[bi][0], u), lp(O[ai][1], O[bi][1], u)], Ex = lp(hp[0], O[0][0], k), Ey = lp(hp[1], O[0][1], k);
    x.strokeStyle = '#fff'; x.lineWidth = 2; x.setLineDash([4, 3]); x.beginPath(); x.arc(Ex, Ey, m * (.13 + .01 * Math.sin(t * 4)), 0, TAU); x.stroke(); x.setLineDash([]);
    const y = h - 12 - fs(w) - 10;
    x.globalAlpha = 1 - cl(k * 3); pill(x, tr('시선이 갈 곳이 여럿', 'Eye pulled many ways'), 12, y, {bg: 'rgba(201,42,42,.95)', size: fs(w)});
    x.globalAlpha = cl(k * 3 - 2); pill(x, tr('시각 중심 하나', 'One focal point'), 12, y, {bg: 'rgba(43,138,62,.95)', size: fs(w)});
    x.globalAlpha = 1;
  });

  Object.assign(window.A3, C);
})();
