// Composition clay scenes (e01–e10). Labels use tr(ko,en).
(function () {
  const TAU = Math.PI * 2;
  // Clay scene: rule of thirds (tree + hill + sun).
  window.A3.e02 = el => g3card(el, G => {
    const T = G.THREE, scene = new T.Scene();
    scene.background = new T.Color(0xf3cf9e); scene.fog = new T.Fog(0xf3cf9e, 18, 60);
    const ground = new T.Mesh(new T.PlaneGeometry(200, 200, 60, 60), G.clay(0x7c9a6b, 0.95));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    const p = ground.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * .15) * .25 + Math.cos(y * .2) * .2); } ground.geometry.computeVertexNormals();
    scene.add(ground);
    const tree = new T.Group(), leaf = G.clay(0x3f6b45, 0.8), bark = G.clay(0x6b4a35, 0.9);
    const trunk = new T.Mesh(new T.CylinderGeometry(0.09, 0.14, 1, 12), bark); trunk.castShadow = true; tree.add(trunk);
    [[0, 0, 0, .75], [-.5, -.25, .1, .5], [.5, -.22, -.1, .52], [.1, .35, .1, .5]].forEach(([x, y, z, r]) => { const s = new T.Mesh(new T.IcosahedronGeometry(r, 3), leaf); s.position.set(x, y, z); s.castShadow = true; tree.add(s); });
    scene.add(tree);
    const sun = new T.Mesh(new T.SphereGeometry(0.9, 24, 16), new T.MeshBasicMaterial({color: 0xfff1c9})); scene.add(sun);
    const key = new T.DirectionalLight(0xffe2b8, 3.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, far: 60}); key.shadow.radius = 4;
    scene.add(key, key.target, new T.HemisphereLight(0xfff0dc, 0x51613f, 1.1));
    const cam = new T.PerspectiveCamera(36, 4 / 3, 0.1, 200); cam.position.set(0, 1.3, 0);
    return {scene, cam, tree, trunk, sun, key, T};
  }, (S, t) => {
    const P = 7, u = ((t % P) + P) % P / P, k = u < .15 ? 0 : u < .45 ? ease.io((u - .15) / .3) : u < .85 ? 1 : 1 - ease.io((u - .85) / .15);
    S.k = k;
    const T = S.T, cam = S.cam, vf = Math.tan(18 * Math.PI / 180);
    // pitch up so horizon sits at screen centre (k=0) or lower third (k=1)
    const hy = ease.lerp(0, -1 / 3, k); cam.rotation.set(Math.atan(-hy * vf), 0, 0, 'YXZ'); cam.updateMatrixWorld();
    const ty = ease.lerp(0, 1 / 3, k), tx = ease.lerp(0, -1 / 3, k), D = 7;
    const v = new T.Vector3(tx, ty, 0.5).unproject(cam).sub(cam.position).normalize(), sc = D / -v.z;
    const c = cam.position.clone().add(v.multiplyScalar(sc)); // canopy centre
    const top = c.y, H = Math.max(0.4, top - 0.4);
    S.tree.position.set(c.x, 0, c.z); S.tree.children.slice(1).forEach(m => m.position.y += 0); S.tree.children.forEach((m, i) => { if (i) m.userData.y0 ??= m.position.y, m.position.y = m.userData.y0 + top; });
    S.trunk.scale.y = H + 0.4; S.trunk.position.y = (H + 0.4) / 2;
    const sv = new T.Vector3(ease.lerp(.6, .64, k), ease.lerp(.3, .1, k), .5).unproject(cam).sub(cam.position).normalize();
    S.sun.position.copy(cam.position).add(sv.multiplyScalar(40));
    S.key.position.set(c.x - 5, 7, c.z + 6); S.key.target.position.set(c.x, 0, c.z);
  }, (x, t, w, h, S) => {
    const k = S.k, m = Math.min(w, h);
    x.strokeStyle = `rgba(255,255,255,${.85 * k})`; x.lineWidth = 1.5; x.beginPath();
    for (let i = 1; i < 3; i++) { x.moveTo(w * i / 3, 0); x.lineTo(w * i / 3, h); x.moveTo(0, h * i / 3); x.lineTo(w, h * i / 3); } x.stroke();
    x.fillStyle = `rgba(255,255,255,${k})`; for (let i = 1; i < 3; i++) for (let j = 1; j < 3; j++) { x.beginPath(); x.arc(w * i / 3, h * j / 3, 4, 0, TAU); x.fill(); }
    x.strokeStyle = `rgba(230,60,40,${k})`; x.lineWidth = 2.5; x.beginPath(); x.arc(w / 3, h / 3, m * .06, 0, TAU); x.stroke();
    pill(x, k > .5 ? tr('3등분 교차점에 배치','On a third intersection') : tr('정중앙 배치','Dead center'), 12, 12, {bg: k > .5 ? 'rgba(232,164,0,.9)' : 'rgba(0,0,0,.55)', fg: k > .5 ? '#111' : '#fff'});
  });

  // ---- shared helpers for e01, e03–e10 ----
  const PHI = (1 + Math.sqrt(5)) / 2;
  const ph = (t, P) => { const u = ((t % P) + P) % P / P; return u < .1 ? 0 : u < .4 ? ease.io((u - .1) / .3) : u < .6 ? 1 : u < .9 ? 1 - ease.io((u - .6) / .3) : 0; };
  const tag = (x, k, a, b) => pill(x, k > .5 ? b : a, 12, 12, {bg: k > .5 ? 'rgba(232,164,0,.9)' : 'rgba(0,0,0,.55)', fg: k > .5 ? '#111' : '#fff'});
  const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  let _a, _b, _f; // scratch vectors (created on first use)
  const sv = () => { if (!_a) { const T = G3.THREE; _a = new T.Vector3(); _b = new T.Vector3(); _f = new T.Vector3(); } };
  // world point at screen fraction (sx,sy) and view depth D
  const atScr = (cam, sx, sy, D, out) => {
    sv(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    _a.set(sx * 2 - 1, 1 - sy * 2, .5).unproject(cam).sub(cam.position).normalize(); cam.getWorldDirection(_f);
    return out.copy(cam.position).addScaledVector(_a, D / _a.dot(_f));
  };
  // world point -> card pixels
  const prj = (cam, v, w, h) => { sv(); _b.copy(v).project(cam); return [(_b.x + 1) / 2 * w, (1 - _b.y) / 2 * h]; };
  const skyTex = (T, top, bot) => {
    const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  };
  const base = (G, {bg = 0xeeeeee, sky, fog, kc = 0xfff0dc, ki = 3, kp = [-5, 8, 6], hs = 0xfff0dc, hg = 0x5a5040, hi = 1, sh = 8} = {}) => {
    const T = G.THREE, scene = new T.Scene();
    scene.background = sky ? skyTex(T, sky[0], sky[1]) : new T.Color(bg);
    if (fog) scene.fog = new T.Fog(fog[2] ?? bg, fog[0], fog[1]);
    const key = new T.DirectionalLight(kc, ki); key.position.set(...kp); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {left: -sh, right: sh, top: sh, bottom: -sh, near: .5, far: 120}); key.shadow.bias = -.0005; key.shadow.normalBias = .02;
    const hemi = new T.HemisphereLight(hs, hg, hi); scene.add(key, key.target, hemi);
    return {T, scene, key, hemi};
  };
  const mk = (T, geo, mat, parent, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const floorPlane = (G, scene, col, size = 200, rough = .95) => { const T = G.THREE, f = new T.Mesh(new T.PlaneGeometry(size, size), G.clay(col, rough)); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f); return f; };
  // ~1 unit tall clay figure, feet at origin
  const person = (G, col, leg = 0x3a3a44) => {
    const T = G.THREE, g = new T.Group(), c = G.clay(col, .7), s = G.clay(0xd8c6b4, .6), l = G.clay(leg, .8);
    mk(T, new T.SphereGeometry(.11, 20, 14), s, g, 0, .89, 0);
    mk(T, new T.CapsuleGeometry(.13, .24, 6, 14), c, g, 0, .58, 0);
    const lg = new T.CapsuleGeometry(.055, .3, 4, 10); mk(T, lg, l, g, -.06, .2, 0); mk(T, lg, l, g, .06, .2, 0);
    const ar = new T.CapsuleGeometry(.042, .28, 4, 10); mk(T, ar, c, g, -.17, .55, 0).rotation.z = -.15; mk(T, ar, c, g, .17, .55, 0).rotation.z = .15;
    return g;
  };

  // e01 negative space: cluttered tabletop -> props vanish, product shrinks to the side.
  window.A3.e01 = el => g3card(el, G => {
    const B = base(G, {bg: 0xefece6, kp: [-4, 8, 6], hi: 1.2, ki: 2.6, sh: 6}), {T, scene} = B;
    floorPlane(G, scene, 0xefece6);
    const wall = new T.Mesh(new T.PlaneGeometry(60, 30), G.clay(0xefece6, 1)); wall.position.set(0, 10, -3); wall.receiveShadow = true; scene.add(wall);
    const bottle = new T.Group(); scene.add(bottle);
    const prof = [[0, 0], [.3, 0], [.34, .04], [.35, .12], [.35, 1.25], [.3, 1.42], [.15, 1.55], [.12, 1.62], [.12, 1.82], [0, 1.82]].map(([a, b]) => new T.Vector2(a, b));
    mk(T, new T.LatheGeometry(prof, 48), G.clay(0x2f5d50, .35), bottle);
    mk(T, new T.CylinderGeometry(.356, .356, .38, 48, 1, true), G.clay(0xf3eee4, .7), bottle, 0, .68, 0);
    mk(T, new T.CylinderGeometry(.14, .14, .24, 32), G.clay(0x222222, .4), bottle, 0, 1.92, 0);
    const R = rnd(9), geos = [new T.BoxGeometry(.4, .4, .4), new T.SphereGeometry(.24, 24, 16), new T.ConeGeometry(.22, .5, 24), new T.CylinderGeometry(.17, .17, .5, 24), new T.TorusGeometry(.18, .07, 12, 32)];
    geos.forEach(g => g.computeBoundingBox());
    const props = [];
    const shelf = new T.Group(); shelf.position.set(0, 2.55, -1.6); scene.add(shelf);
    mk(T, new T.BoxGeometry(7.5, .12, .7), G.clay(0xb9ab98, .8), shelf);
    for (let i = 0; i < 22; i++) {
      const onShelf = i >= 15, gi = (R() * 5) | 0, geo = geos[gi], sz = .7 + R() * .7, col = new T.Color().setHSL(R(), .45, .55 + R() * .15);
      let px = (R() - .5) * 6.4, pz = -1.2 + R() * 3.4;
      if (!onShelf && Math.abs(px) < .75 && pz < 1.2) px += px < 0 ? -.9 : .9;
      if (onShelf) { px = -3.2 + (i - 15) * 1.05 + R() * .3; pz = 0; }
      const parent = onShelf ? shelf : scene, m = mk(T, geo, G.clay(col.getHex(), .6), parent, px, 0, pz);
      m.rotation.y = R() * 3;
      m.userData = {sz, y0: -geo.boundingBox.min.y * sz, off: onShelf ? .06 : 0, d: R() * .55};
      props.push(m);
    }
    const cam = new T.PerspectiveCamera(32, 4 / 3, .1, 200); cam.position.set(0, 1.5, 8); cam.lookAt(0, 1, 0);
    return {scene, cam, bottle, props, shelf};
  }, (S, t) => {
    const k = ph(t, 7); S.k = k;
    S.props.forEach(m => { const s = m.userData.sz * (1 - ease.io(ease.clamp(k * 1.6 - m.userData.d))); m.visible = s > .002; m.scale.setScalar(Math.max(s, .001)); m.position.y = m.userData.y0 * s / m.userData.sz + m.userData.off; });
    S.shelf.position.y = 2.55 + ease.io(ease.clamp(k * 1.5)) * 3;
    S.bottle.scale.setScalar(ease.lerp(1.12, .62, k)); S.bottle.position.x = ease.lerp(0, 1.15, k);
  }, (x, t, w, h, S) => {
    const k = S.k, a = ease.clamp((k - .5) * 2);
    if (a > 0) {
      x.globalAlpha = a; x.strokeStyle = 'rgba(60,60,60,.55)'; x.setLineDash([5, 5]); x.lineWidth = 1.5;
      x.beginPath(); x.roundRect(w * .07, h * .22, w * .46, h * .58, 10); x.stroke(); x.setLineDash([]);
      pill(x, tr('여백', 'Negative space'), w * .3, h * .48, {align: 'center', bg: 'rgba(255,255,255,.85)', fg: '#333', size: 12});
      x.globalAlpha = 1;
    }
    tag(x, k, tr('꽉 찬 화면', 'Cluttered'), tr('여백으로 호흡', 'Room to breathe'));
  });

  // e03 golden spiral: clay mountain mass flowing down to a small bird at the spiral's end.
  const spiral = (w, h) => {
    let RW = w * .92, RH = RW / PHI; if (RH > h * .9) { RH = h * .9; RW = RH * PHI; }
    const ox = (w - RW) / 2, oy = (h - RH) / 2; let X = ox, Y = oy, W = RW, H = RH; const arcs = [];
    for (let i = 0; i < 9; i++) {
      const d = i % 4; let s, sx, sy, cx, cy, a0;
      if (d === 0) { s = H; sx = X; sy = Y; cx = X + s; cy = Y + s; a0 = Math.PI; X += s; W -= s; }
      else if (d === 1) { s = W; sx = X; sy = Y; cx = X; cy = Y + s; a0 = -Math.PI / 2; Y += s; H -= s; }
      else if (d === 2) { s = H; sx = X + W - s; sy = Y; cx = sx; cy = Y; a0 = 0; W -= s; }
      else { s = W; sx = X; sy = Y + H - s; cx = X + s; cy = sy; a0 = Math.PI / 2; H -= s; }
      arcs.push([sx, sy, s, cx, cy, a0]);
    }
    return {ox, oy, RW, RH, arcs, fx: X + W / 2, fy: Y + H / 2};
  };
  window.A3.e03 = el => g3card(el, G => {
    const B = base(G, {sky: ['#0f2538', '#3d6787'], fog: [20, 70, 0x2e5470], kc: 0xffe6c4, ki: 3, kp: [-8, 10, 6], hs: 0x9cc0dc, hg: 0x1a2c3c, hi: 1.1, sh: 14}), {T, scene} = B;
    const sea = new T.Mesh(new T.PlaneGeometry(200, 200, 80, 80), G.clay(0x2c5d7c, .55));
    sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true;
    const p = sea.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i); p.setZ(i, Math.sin(a * .9 + b * .3) * .06 + Math.cos(b * .7) * .05); } sea.geometry.computeVertexNormals();
    scene.add(sea);
    const mGeo = new T.ConeGeometry(7, 7, 64, 24); mGeo.translate(0, 3.5, 0);
    const q = mGeo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), n = 1 + .08 * Math.sin(a * 5 + y) + .05 * Math.sin(a * 11 - y * 2); q.setX(i, x * n); q.setZ(i, z * n); } mGeo.computeVertexNormals();
    const mtn = mk(T, mGeo, G.clay(0x6d8fa3, .85), scene); mtn.rotation.y = Math.PI; // hide the cone's normal seam at the back
    const cap = mk(T, new T.ConeGeometry(1.6, 1.6, 48, 4), G.clay(0xe9f2f7, .7), mtn, 0, 6.25, 0);
    const hill = mk(T, new T.SphereGeometry(3, 40, 20, 0, TAU, 0, Math.PI / 2), G.clay(0x557a8e, .85), scene); hill.scale.set(1, .45, 1);
    const bird = new T.Group(), wm = G.clay(0xffffff, .5); scene.add(bird);
    mk(T, new T.SphereGeometry(.08, 16, 10), wm, bird).scale.set(1, .8, 2);
    const wg = new T.BoxGeometry(.32, .015, .1); wg.translate(.16, 0, 0);
    const wl = mk(T, wg, wm, bird), wr = mk(T, wg, wm, bird); wr.rotation.y = Math.PI;
    const cam = new T.PerspectiveCamera(36, 4 / 3, .1, 200); cam.position.set(0, 1.4, 0); cam.rotation.set(.05, 0, 0);
    return {T, scene, cam, mtn, hill, bird, wl, wr, v: new T.Vector3()};
  }, (S, t) => {
    const A = S.cam.aspect || 4 / 3, sp = spiral(A, 1);
    atScr(S.cam, (sp.ox + sp.RW * .6) / A, sp.oy + sp.RH * .1, 20, S.v);
    S.mtn.position.set(S.v.x - 1, 0, S.v.z); S.mtn.scale.set(1, S.v.y / 7, 1);
    atScr(S.cam, (sp.ox + sp.RW * .97) / A, sp.oy + sp.RH * .9, 14, S.v); S.hill.position.set(S.v.x, 0, S.v.z);
    atScr(S.cam, sp.fx / A, sp.fy, 6, S.bird.position);
    const f = Math.sin(t * 6) * .55; S.wl.rotation.z = f; S.wr.rotation.z = -f; S.bird.rotation.y = -.5;
  }, (x, t, w, h) => {
    const m = Math.min(w, h), P = 8, u = ((t % P) + P) % P / P, prog = ease.clamp(u / .6), fade = u > .85 ? 1 - (u - .85) / .15 : 1;
    const sp = spiral(w, h), n = prog * sp.arcs.length;
    x.globalAlpha = fade; x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.4)'; x.strokeRect(sp.ox, sp.oy, sp.RW, sp.RH);
    sp.arcs.forEach((a, i) => { if (i >= n) return; const f = Math.min(1, n - i); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.strokeRect(a[0], a[1], a[2], a[2]);
      x.strokeStyle = '#ffcc4d'; x.lineWidth = Math.max(2, m * .008); x.beginPath(); x.arc(a[3], a[4], a[2], a[5], a[5] + Math.PI / 2 * f); x.stroke(); });
    x.globalAlpha = 1;
    if (prog >= 1) { x.strokeStyle = `rgba(255,204,77,${fade})`; x.lineWidth = 2; x.beginPath(); x.arc(sp.fx, sp.fy, m * .09 + Math.sin(t * 4) * 2, 0, TAU); x.stroke(); }
    pill(x, tr('나선의 끝 = 초점', 'Spiral end = focus'), sp.fx, Math.min(h - 26, sp.fy + m * .12), {align: 'center', size: 12});
  });

  // e04 frame within a frame: a dark clay arch closes in around the figure.
  window.A3.e04 = el => g3card(el, G => {
    const B = base(G, {sky: ['#8fc6e6', '#f3e6c8'], fog: [25, 80, 0xe9e0c8], kc: 0xfff0d8, ki: 3, kp: [-3, 7, 9], hs: 0xdfefff, hg: 0x7a6a50, hi: 1.1, sh: 6}), {T, scene} = B;
    floorPlane(G, scene, 0xd9c7a0);
    [[-14, -40, 9, 10], [-2, -48, 12, 13], [12, -42, 10, 9], [24, -50, 9, 11]].forEach(([x, z, r, hh]) => { const c = mk(T, new T.ConeGeometry(r, hh, 6, 1), G.clay(0x86a0b0, .9), scene, x, hh / 2, z); c.rotation.y = x; });
    const man = person(G, 0x3b2f2a); man.scale.setScalar(1.15); scene.add(man);
    const sh = new T.Shape(); sh.moveTo(-14, -1); sh.lineTo(14, -1); sh.lineTo(14, 16); sh.lineTo(-14, 16); sh.closePath();
    const aw = .72, as = 1.2, hole = new T.Path(); hole.moveTo(-aw, -1); hole.lineTo(aw, -1); hole.lineTo(aw, as); hole.absarc(0, as, aw, 0, Math.PI, false); hole.lineTo(-aw, -1); sh.holes.push(hole);
    const wg = new T.ExtrudeGeometry(sh, {depth: .45, bevelEnabled: false, curveSegments: 40}); wg.translate(0, 0, -.45);
    const wall = new T.Group(); wall.position.z = 3.6; scene.add(wall);
    mk(T, wg, G.clay(0x2a2320, .9), wall);
    const cam = new T.PerspectiveCamera(36, 4 / 3, .1, 200); cam.position.set(0, 1.05, 7.2); cam.lookAt(0, .95, 0);
    return {scene, cam, wall};
  }, (S, t) => {
    const k = ph(t, 7); S.k = k; const s = ease.lerp(4, 1, k); S.wall.scale.set(s, s, 1);
  }, (x, t, w, h, S) => tag(x, S.k, tr('틀 없음', 'No frame'), tr('문틀로 감싸기', 'Framed by a doorway')));

  // e05 leading lines: clay road, lamp posts and bushes converge on a far figure.
  window.A3.e05 = el => g3card(el, G => {
    const B = base(G, {sky: ['#5e7fa8', '#f0c9a0'], fog: [15, 95, 0xf0c9a0], kc: 0xffdcb0, ki: 2.6, kp: [-6, 7, -10], hs: 0xffe4c8, hg: 0x4a5a3a, hi: 1.2, sh: 12}), {T, scene} = B;
    floorPlane(G, scene, 0x6f8a5b, 400);
    const road = new T.Mesh(new T.PlaneGeometry(3, 300), G.clay(0x4a4a50, .9)); road.rotation.x = -Math.PI / 2; road.position.set(0, .005, -145); road.receiveShadow = true; scene.add(road);
    const dg = new T.BoxGeometry(.09, .01, .9), dm = G.clay(0xf3e9c6, .7), dashes = [];
    for (let i = 0; i < 32; i++) { const d = new T.Mesh(dg, dm); d.position.y = .012; scene.add(d); dashes.push(d); }
    const pole = new T.CylinderGeometry(.045, .06, 2.6, 10), arm = new T.BoxGeometry(.5, .04, .04), head = new T.SphereGeometry(.09, 14, 10);
    const pm = G.clay(0x333338, .6), lm = new T.MeshStandardMaterial({color: 0xffe2a8, emissive: 0xffd98a, emissiveIntensity: 2.2});
    for (let i = 0; i < 16; i++) { const z = 2 - i * 7; mk(T, pole, pm, scene, 2.3, 1.3, z); mk(T, arm, pm, scene, 2.05, 2.58, z); const hd = new T.Mesh(head, lm); hd.position.set(1.82, 2.52, z); scene.add(hd); }
    const bush = new T.SphereGeometry(.6, 20, 14), bm = G.clay(0x3f6b45, .85);
    for (let i = 0; i < 18; i++) mk(T, bush, bm, scene, -2.9, .25, 2 - i * 6).scale.set(1, .9, 1.4);
    const man = person(G, 0x222228, 0x222228); man.position.set(.1, 0, -24); man.scale.setScalar(1.1); scene.add(man);
    const cam = new T.PerspectiveCamera(40, 4 / 3, .1, 300); cam.position.set(-.35, 1.5, 5);
    cam.setViewOffset(100, 100, -10, 10, 100, 100); // shift lens: vanishing point at (0.6w, 0.4h)
    const V = (a, b, c) => new T.Vector3(a, b, c);
    return {scene, cam, dashes, pts: [V(-1.5, 0, 3.6), V(1.5, 0, 3.6), V(1.82, 2.52, 2), V(-2.9, .8, 2)], vp: V(-.35, 1.5, -1e5)};
  }, (S, t) => {
    S.k = ph(t, 6); const P = 6, u = ((t % P) + P) % P / P; // dashes advance 2 spacings per loop
    S.dashes.forEach((d, i) => { d.position.z = 4 - ((((i * 2.5 - u * 5) % 80) + 80) % 80); });
  }, (x, t, w, h, S) => {
    const k = S.k, m = Math.min(w, h), vp = prj(S.cam, S.vp, w, h), st = S.pts.map(p => prj(S.cam, p, w, h));
    x.strokeStyle = `rgba(255,80,60,${.9 * k})`; x.lineWidth = 2; x.setLineDash([6, 5]); x.beginPath(); st.forEach(p => { x.moveTo(p[0], p[1]); x.lineTo(vp[0], vp[1]); }); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#ffde59'; for (let i = 0; i < 4; i++) { const s = (t * .35 + i * .25) % 1, e = ease.i3(s), p = st[i]; x.globalAlpha = 1 - s; x.beginPath(); x.arc(ease.lerp(p[0], vp[0], e), ease.lerp(p[1], vp[1], e), m * .018, 0, TAU); x.fill(); } x.globalAlpha = 1;
    pill(x, tr('선이 모이는 곳 → 주인공', 'Lines lead to the subject'), 12, 12);
  });

  // e06 symmetry: angled, off-centre temple swings to face camera on the centre axis.
  window.A3.e06 = el => g3card(el, G => {
    const B = base(G, {bg: 0xf3dfc9, kc: 0xfff2e0, ki: 2.6, kp: [0, 9, 9], hs: 0xfff4e8, hg: 0x8a6a50, hi: 1.2, sh: 7}), {T, scene} = B;
    floorPlane(G, scene, 0xc9a98a);
    const tmp = new T.Group(); scene.add(tmp);
    const st = G.clay(0xd4cbbb, .8), cl = G.clay(0xefe9de, .7), wl = G.clay(0xe8e2d6, .8);
    [[4.6, 1.9], [4.3, 1.7], [4.0, 1.5]].forEach(([w, d], i) => mk(T, new T.BoxGeometry(w, .15, d), st, tmp, 0, .075 + i * .15, 0));
    const cg = new T.CylinderGeometry(.16, .18, 2, 20); for (let i = 0; i < 6; i++) mk(T, cg, cl, tmp, -1.75 + i * .7, 1.45, .45);
    mk(T, new T.BoxGeometry(3.6, 2, .15), wl, tmp, 0, 1.45, -.4);
    mk(T, new T.BoxGeometry(.7, 1.2, .06), G.clay(0x7a5a44, .8), tmp, 0, 1.05, -.31);
    mk(T, new T.BoxGeometry(4.25, .32, 1.55), st, tmp, 0, 2.61, 0);
    const tri = new T.Shape(); tri.moveTo(-2.15, 0); tri.lineTo(2.15, 0); tri.lineTo(0, .78); tri.closePath();
    mk(T, new T.ExtrudeGeometry(tri, {depth: 1.35, bevelEnabled: false}), wl, tmp, 0, 2.77, -.675);
    const man = person(G, 0x8c2f39); man.position.z = 2.3; scene.add(man);
    const cam = new T.PerspectiveCamera(32, 4 / 3, .1, 200); cam.position.set(0, 1.8, 10.5); cam.lookAt(0, 1.55, 0);
    return {scene, cam, tmp, man};
  }, (S, t) => {
    const k = ph(t, 7); S.k = k;
    S.tmp.position.x = ease.lerp(-1.5, 0, k); S.tmp.rotation.y = ease.lerp(.5, 0, k); S.man.position.x = ease.lerp(1.9, 0, k);
  }, (x, t, w, h, S) => {
    const k = S.k;
    x.strokeStyle = `rgba(200,40,40,${k})`; x.setLineDash([6, 6]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke(); x.setLineDash([]);
    tag(x, k, tr('치우친 배치', 'Off-center'), tr('중앙 축 대칭', 'Mirrored on the axis'));
  });

  // e07 diagonal: flat snow field tilts into a steep slope; same skier feels faster.
  window.A3.e07 = el => g3card(el, G => {
    const B = base(G, {sky: ['#8fbde3', '#d7e9f6'], fog: [25, 70, 0xd7e9f6], kc: 0xfff6ea, ki: 2.4, kp: [5, 9, 8], hs: 0xeef5ff, hg: 0xa8bcd0, hi: 1.7, sh: 12}), {T, scene} = B;
    [[-12, -30, 8, 9], [2, -36, 11, 12], [16, -30, 8, 8]].forEach(([x, z, r, hh]) => mk(T, new T.ConeGeometry(r, hh, 7, 1), G.clay(0xb8cde0, .9), scene, x, hh / 2 - 3, z));
    const slope = new T.Group(); scene.add(slope);
    const snow = G.clay(0xf7f9fc, .9);
    mk(T, new T.BoxGeometry(40, 20, 14), snow, slope, 0, -10, -4);
    const tg = new T.BoxGeometry(40, .01, .05), tm = G.clay(0xc9d8e6, .9);
    for (let i = 0; i < 5; i++) mk(T, tg, tm, slope, 0, .006, 1.8 - i * .9);
    const sk = new T.Group(); slope.add(sk);
    const dark = G.clay(0x26262c, .5), red = G.clay(0xe0412f, .6), skin = G.clay(0xd8c6b4, .6);
    const ski = new T.BoxGeometry(1.2, .03, .08); mk(T, ski, dark, sk, .05, .02, .12); mk(T, ski, dark, sk, .05, .02, -.12);
    const leg = new T.CapsuleGeometry(.06, .34, 4, 10); mk(T, leg, dark, sk, .1, .26, .1).rotation.z = .55; mk(T, leg, dark, sk, .1, .26, -.1).rotation.z = .55;
    mk(T, new T.CapsuleGeometry(.14, .3, 6, 14), red, sk, .02, .62, 0).rotation.z = -.75;
    mk(T, new T.SphereGeometry(.11, 18, 12), skin, sk, .28, .84, 0);
    const pg = new T.CylinderGeometry(.012, .012, .9, 6); mk(T, pg, dark, sk, -.1, .35, .25).rotation.z = 1.1; mk(T, pg, dark, sk, -.1, .35, -.25).rotation.z = 1.1;
    sk.scale.setScalar(1.25);
    const cam = new T.PerspectiveCamera(36, 4 / 3, .1, 200); cam.position.set(0, 1.3, 14); cam.lookAt(0, .9, 0);
    const V = (a, b, c) => new T.Vector3(a, b, c);
    return {scene, cam, slope, sk, a: V(), b: V()};
  }, (S, t) => {
    const k = ph(t, 7); S.k = k; S.slope.rotation.z = -ease.lerp(0, .52, k);
    const P = 3.5, u = ((t % P) + P) % P / P; S.sk.position.x = ease.lerp(-10, 10, u);
  }, (x, t, w, h, S) => {
    const k = S.k, m = Math.min(w, h);
    S.slope.updateMatrixWorld();
    S.slope.localToWorld(S.a.set(-30, 0, 1)); const L = prj(S.cam, S.a, w, h);
    S.slope.localToWorld(S.a.set(30, 0, 1)); const Rr = prj(S.cam, S.a, w, h);
    S.slope.localToWorld(S.a.set(S.sk.position.x, .8, 0)); const p = prj(S.cam, S.a, w, h);
    let dx = Rr[0] - L[0], dy = Rr[1] - L[1]; const dl = Math.hypot(dx, dy); dx /= dl; dy /= dl;
    x.strokeStyle = `rgba(255,255,255,${.35 + .55 * k})`; x.lineWidth = 2; x.lineCap = 'round';
    for (let i = 1; i < 4; i++) { const back = m * (.08 + i * .05), off = (i - 2) * m * .035, sx = p[0] - dx * back + dy * off, sy = p[1] - dy * back - dx * off, len = m * (.04 + .08 * k);
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - dx * len, sy - dy * len); x.stroke(); }
    x.strokeStyle = `rgba(220,50,40,${k})`; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(L[0], L[1]); x.lineTo(Rr[0], Rr[1]); x.stroke(); x.setLineDash([]);
    tag(x, k, tr('수평: 정적', 'Flat: static'), tr('대각선: 역동', 'Diagonal: dynamic'));
  });

  // e08 centred isolated subject: busy set clears to a seamless sweep; one clay sculpture turns at centre.
  window.A3.e08 = el => g3card(el, G => {
    const B = base(G, {bg: 0xe2bca8, kc: 0xfff1e4, ki: 2.4, kp: [-3, 8, 6], hs: 0xfff0e8, hg: 0x9a7060, hi: 1.2, sh: 7}), {T, scene} = B;
    const Lf = 10, r = 2.5, Lw = 10, Zf = 7, L = Lf + Math.PI * r / 2 + Lw, cg = new T.PlaneGeometry(40, L, 1, 90), p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) { const s = p.getY(i) + L / 2; let y, z; const Zc = Zf - Lf;
      if (s < Lf) { y = 0; z = Zf - s; } else if (s < Lf + Math.PI * r / 2) { const a = (s - Lf) / r; y = r - r * Math.cos(a); z = Zc - r * Math.sin(a); } else { y = r + s - Lf - Math.PI * r / 2; z = Zc - r; }
      p.setXYZ(i, p.getX(i), y, z); }
    cg.computeVertexNormals(); const cyc = new T.Mesh(cg, G.clay(0xe9c4b0, .95)); cyc.receiveShadow = true; scene.add(cyc);
    const grey = G.clay(0x8a7f73, .9), slat = G.clay(0x6d645b, .9), clutter = [];
    const slab = mk(T, new T.BoxGeometry(12, .06, 4.5), grey, scene, 0, .03, .8); slab.userData.d = 0; clutter.push(slab);
    const panel = new T.Group(); panel.position.set(0, 0, -2.4); scene.add(panel); panel.userData.d = .1; clutter.push(panel);
    mk(T, new T.BoxGeometry(12, 3.6, .1), grey, panel, 0, 1.8, 0);
    for (let i = 0; i < 9; i++) mk(T, new T.BoxGeometry(.06, 3.6, .06), slat, panel, -5.6 + i * 1.4, 1.8, .07);
    const R = rnd(21);
    for (let i = 0; i < 14; i++) { let px = (R() - .5) * 7; if (Math.abs(px) < 1.1) px += px < 0 ? -1.2 : 1.2; const s = .25 + R() * .45, col = new T.Color().setHSL(R(), .35, .45 + R() * .3);
      const b = mk(T, new T.BoxGeometry(s, s * (1 + R()), s), G.clay(col.getHex(), .7), scene, px, 0, -1.8 + R() * 3.4); b.geometry.translate(0, b.geometry.parameters.height / 2, 0); b.rotation.y = R() * 3; b.userData.d = .15 + R() * .45; clutter.push(b); }
    const art = mk(T, new T.TorusKnotGeometry(.42, .14, 180, 24), G.clay(0x3a5a8c, .32), scene, 0, .86, 0);
    const cam = new T.PerspectiveCamera(30, 4 / 3, .1, 200); cam.position.set(0, 1.25, 8); cam.lookAt(0, .95, 0);
    return {scene, cam, art, clutter};
  }, (S, t) => {
    const k = ph(t, 7); S.k = k;
    S.clutter.forEach(o => { const s = 1 - ease.io(ease.clamp(k * 1.6 - o.userData.d)); o.visible = s > .002; o.scale.set(Math.max(s, .001), Math.max(s, .001), Math.max(s, .001)); });
    S.art.position.x = ease.lerp(-1.1, 0, k); S.art.rotation.y = t * TAU / 7;
  }, (x, t, w, h, S) => {
    const k = S.k, cy = prj(S.cam, S.art.position, w, h)[1];
    if (k > .5) { x.strokeStyle = `rgba(255,255,255,${(k - .5) * 1.6})`; x.lineWidth = 1.2; x.setLineDash([4, 5]); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, cy); x.lineTo(w, cy); x.stroke(); x.setLineDash([]); }
    tag(x, k, tr('배경이 어수선함', 'Busy background'), tr('단색 배경 정중앙', 'Centered on seamless'));
  });

  // e09 sense of scale: camera pulls back from a rock face to reveal a tiny figure.
  window.A3.e09 = el => g3card(el, G => {
    const B = base(G, {sky: ['#bccbd6', '#eadfcf'], fog: [30, 110, 0xe2dcd2], kc: 0xfff0dc, ki: 3, kp: [6, 12, 10], hs: 0xe8eef4, hg: 0x6a5c50, hi: 1, sh: 14}), {T, scene} = B;
    floorPlane(G, scene, 0x9e8f80, 400);
    const g = new T.BoxGeometry(16, 16, 5, 40, 44, 4); g.translate(0, 8, 0);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i);
      const n = Math.sin(x * 1.1 + Math.sin(y * .6) * 2.2) * .3 + Math.sin(x * 2.6 + Math.sin(y * 1.7)) * .14 + Math.sin(x * .45 - y * .35) * .45;
      const top = y > 15.9 ? Math.sin(x * .7) * 1.2 + Math.sin(x * 1.9 + 1) * .6 + Math.max(0, 2 - Math.abs(x + 3) * .8) : 0;
      q.setXYZ(i, x + .3 * Math.sin(y * .6 + 1) + (Math.abs(x) > 7.9 ? n * .5 : 0), y + top, z + (z > 2.4 ? n : 0)); }
    g.computeVertexNormals();
    const rock = new T.MeshStandardMaterial({color: 0x6e6259, roughness: .95, flatShading: true});
    mk(T, g, rock, scene, -4, 0, 0);
    const man = person(G, 0xb5322b); man.scale.setScalar(.5); man.position.set(2.2, 0, 3.8); man.rotation.y = -.4; scene.add(man);
    const cam = new T.PerspectiveCamera(36, 4 / 3, .1, 300);
    const V = (a, b, c) => new T.Vector3(a, b, c);
    return {scene, cam, man, p0: V(-2.6, 9, 7.2), p1: V(-1.5, 1.6, 32), l0: V(-2.6, 9, 0), l1: V(-1.5, 8.4, 0), v: V(), hd: V()};
  }, (S, t) => {
    const k = ph(t, 7); S.k = k;
    S.cam.position.lerpVectors(S.p0, S.p1, k); S.v.lerpVectors(S.l0, S.l1, k); S.cam.lookAt(S.v);
  }, (x, t, w, h, S) => {
    const k = S.k, m = Math.min(w, h);
    if (k > .6) { const a = ease.clamp((k - .6) * 2.5), p = prj(S.cam, S.hd.set(2.2, .28, 3.8), w, h), rt = p[0] > w * .55;
      x.strokeStyle = `rgba(200,40,35,${a})`; x.lineWidth = 2; x.beginPath(); x.arc(p[0], p[1], m * .05, 0, TAU); x.stroke();
      x.globalAlpha = a; pill(x, tr('사람 = 크기 기준', 'Person = scale'), p[0] + (rt ? -m * .07 : m * .07), p[1] - m * .05, {size: 12, align: rt ? 'right' : 'left'}); x.globalAlpha = 1; }
    tag(x, k, tr('기준 없음: 크기 모름', 'No reference: size?'), tr('작은 사람 → 거대함', 'Tiny figure → vast'));
  });

  // e10 golden section: a shadow edge cast by an off-screen wall slides from 50:50 to 61.8:38.2.
  window.A3.e10 = el => g3card(el, G => {
    const B = base(G, {bg: 0x3a3047, kc: 0xffe0b0, ki: 3.4, kp: [12, 9, 12], hs: 0xa898d8, hg: 0x6a5a80, hi: 1.5, sh: 12}), {T, scene, key} = B;
    key.shadow.bias = -.0002;
    floorPlane(G, scene, 0xe6cfa8);
    const wall = new T.Mesh(new T.PlaneGeometry(60, 30), G.clay(0xe6cfa8, .9)); wall.position.y = 15; wall.receiveShadow = true; scene.add(wall);
    mk(T, new T.SphereGeometry(.55, 40, 24), G.clay(0xc98a5a, .6), scene, -1.9, .55, 1.2); mk(T, new T.CylinderGeometry(.3, .3, 1.3, 36), G.clay(0xe9dcc6, .6), scene, -.9, .65, .5); // props give the planes depth
    const blocker = new T.Mesh(new T.BoxGeometry(40, 40, .3), G.clay(0x333333, 1)); blocker.castShadow = true; blocker.geometry.translate(20, 19, 0); blocker.position.z = 3; scene.add(blocker);
    const cam = new T.PerspectiveCamera(36, 4 / 3, .1, 200);
    const d = new T.Vector3(-12, -9, -12).normalize();
    return {scene, cam, blocker, d};
  }, (S, t) => {
    const k = ph(t, 7), k2 = k * ease.clamp(k * 1.5 - .3); S.k = k;
    const A = S.cam.aspect || 4 / 3, D = 10, th = Math.tan(18 * Math.PI / 180);
    S.r = ease.lerp(.5, 1 / PHI, k); S.f = ease.lerp(.5, 1 / PHI, k2);
    const hc = 1.2, f0 = .5 + hc / (2 * D * th); S.cam.position.set(0, hc, D); S.cam.rotation.set(0, 0, 0); S.cam.setViewOffset(100, 100, 0, (f0 - S.f) * 100, 100, 100); // lens shift puts the floor line at f
    const X = (2 * S.r - 1) * D * th * A; S.blocker.position.x = X - S.d.x * (-3) / S.d.z;
  }, (x, t, w, h, S) => {
    const k = S.k, sx = w * S.r, fy = h * S.f, m = Math.min(w, h), fs = Math.max(13, Math.round(m * .05));
    x.strokeStyle = `rgba(255,255,255,${.5 * k})`; x.setLineDash([3, 5]); x.lineWidth = 1; x.beginPath(); x.moveTo(w * 2 / 3, 0); x.lineTo(w * 2 / 3, h); x.stroke(); x.setLineDash([]);
    if (k > .5) { x.font = '600 12px Pretendard,sans-serif'; x.fillStyle = 'rgba(255,255,255,.75)'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(tr('1/3 선(참고)', '1/3 line (ref)'), w * 2 / 3 + 5, h * .26); }
    x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx, h); x.stroke();
    if (k > .3) { x.strokeStyle = `rgba(255,255,255,${.7 * ease.clamp((k - .3) * 3)})`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, fy); x.lineTo(w, fy); x.stroke(); }
    const a = Math.round(S.r * 1000) / 10;
    x.font = `800 ${fs}px Pretendard,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#3a3047';
    x.fillText(`${a.toFixed(1)} : ${(100 - a).toFixed(1)}`, sx / 2, Math.max(h * .3, 52));
    tag(x, k, tr('반반 분할', '50 : 50 split'), tr('황금 분할 (1 : 1.618)', 'Golden split 1 : 1.618'));
  });

})();
