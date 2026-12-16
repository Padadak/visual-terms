// 3D architecture-model versions of section 10 (j01, j03, j04, j06, j08, j09, j10).
// Clay / plaster model look, narrow-FOV cameras, moving sun. Requires shell (cv, ease), a3d.js (g3card, pill), g3d.js.
(function () {
  const {io, clamp, lerp} = window.ease;
  const TAU = Math.PI * 2;
  const ph = (t, P) => ((t % P) + P) % P / P;
  const seg = (p, a, b) => io(clamp((p - a) / (b - a)));
  // up between a..b, down between c..d (0..1)
  const win = (p, a, b, c, d) => seg(p, a, b) * (1 - seg(p, c, d));
  const ON = {bg: 'rgba(232,164,0,.92)', fg: '#111'};
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const off = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };

  // ---------- shared scene helpers ----------
  function stage(G, {bg = 0xd9d4cb, fov = 22, pos = [8, 6, 10], look = [0, 1, 0], sunI = 2.6, hemiI = 0.55, ext = 6, env = false, fog = null} = {}) {
    const T = G.THREE, scene = new T.Scene();
    scene.background = new T.Color(bg);
    if (env) scene.environment = G.envTex;
    if (fog) scene.fog = new T.Fog(bg, fog[0], fog[1]);
    const cam = new T.PerspectiveCamera(fov, 4 / 3, 0.1, 300);
    cam.position.set(...pos); cam.lookAt(...look);
    const sun = new T.DirectionalLight(0xfff2e0, sunI);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 1; sc.far = 80;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    const hemi = new T.HemisphereLight(0xf1f3ff, 0x8d8477, hemiI);
    scene.add(hemi);
    const tv = new T.Vector3(...look);
    // az: degrees around Y (0 = +z / camera-ish side, + = toward +x), el: elevation degrees
    const aim = (az, el, dist = 25, tgt = tv) => {
      const a = az * Math.PI / 180, e = el * Math.PI / 180;
      sun.position.set(tgt.x + Math.sin(a) * Math.cos(e) * dist, tgt.y + Math.sin(e) * dist, tgt.z + Math.cos(a) * Math.cos(e) * dist);
      sun.target.position.copy(tgt);
    };
    return {T, scene, cam, sun, hemi, aim, v: new T.Vector3()};
  }
  const mat = (T, color, rough = 0.85, extra = {}) => new T.MeshStandardMaterial(Object.assign({color, roughness: rough, metalness: 0}, extra));
  function box(S, w, h, d, m, x = 0, y = 0, z = 0, parent) {
    const o = new S.T.Mesh(new S.T.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
    (parent || S.scene).add(o); return o;
  }
  function ground(S, color, size = 80, y = 0) {
    const g = new S.T.Mesh(new S.T.PlaneGeometry(size, size), mat(S.T, color, 0.95));
    g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true; S.scene.add(g); return g;
  }
  // world -> card pixel coords (valid in post(), after G3.draw set the aspect)
  const scr = (S, x, y, z, w, h) => { const v = S.v.set(x, y, z).project(S.cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
  // soft round contact-shadow decal texture
  function blobTex(T) {
    const [c, g] = off(128, 128), r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.45, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  }
  function dimLine(x, a, b, label) {
    x.strokeStyle = '#c0392b'; x.lineWidth = 2; x.beginPath();
    x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]);
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny) || 1, k = 6 / L;
    for (const p of [a, b]) { x.moveTo(p[0] - nx * k, p[1] - ny * k); x.lineTo(p[0] + nx * k, p[1] + ny * k); }
    x.stroke();
    if (label) { const my = (a[1] + b[1]) / 2; pill(x, label, (a[0] + b[0]) / 2, my - 30 < 44 ? my + 8 : my - 30, {align: 'center', bg: '#c0392b'}); }
  }

  // ---------- procedural textures ----------
  function concreteMaps(T) {
    const W = 1024, H = 512, r = rng(11);
    const [cc, c] = off(W, H), [bc, b] = off(W, H), [rc, q] = off(W, H);
    c.fillStyle = '#a29e97'; c.fillRect(0, 0, W, H);
    b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
    q.fillStyle = '#d6d6d6'; q.fillRect(0, 0, W, H);
    const PW = 256, PH = 128; // panel = 1.5 x 0.75 units
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = (r() - .5) * 18; c.fillStyle = `rgba(${v > 0 ? '255,255,250' : '40,38,35'},${Math.abs(v) / 100})`; c.fillRect(i * PW, j * PH, PW, PH);
    }
    for (let i = 0; i < 160; i++) { // cloudy blotches
      const lt = r() > .5, X = r() * W, Y = r() * H, rx = 20 + r() * 90, ry = 12 + r() * 50, a = r() * 3;
      c.fillStyle = `rgba(${lt ? '250,248,240' : '55,52,48'},${.03 + r() * .06})`; c.beginPath(); c.ellipse(X, Y, rx, ry, a, 0, TAU); c.fill();
      q.fillStyle = `rgba(${lt ? '255,255,255' : '150,150,150'},.12)`; q.beginPath(); q.ellipse(X, Y, rx, ry, a, 0, TAU); q.fill();
    }
    // fine grain
    for (const [g, amp] of [[c, 16], [b, 22]]) {
      const id = g.getImageData(0, 0, W, H), d = id.data;
      for (let k = 0; k < d.length; k += 4) { const n = (r() - .5) * amp; d[k] += n; d[k + 1] += n; d[k + 2] += n; }
      g.putImageData(id, 0, 0);
    }
    for (let i = 0; i < 260; i++) { // bug holes (air pockets)
      const X = r() * W, Y = r() * H, s = .6 + r() * 1.5;
      c.fillStyle = 'rgba(45,43,40,.6)'; c.beginPath(); c.arc(X, Y, s, 0, TAU); c.fill();
      b.fillStyle = '#2a2a2a'; b.beginPath(); b.arc(X, Y, s, 0, TAU); b.fill();
    }
    // panel joints
    for (let i = 1; i < 4; i++) {
      c.fillStyle = 'rgba(60,57,53,.75)'; c.fillRect(i * PW - 1.5, 0, 3, H); c.fillRect(0, i * PH - 1.5, W, 3);
      c.fillStyle = 'rgba(235,232,225,.3)'; c.fillRect(i * PW + 1.5, 0, 2, H); c.fillRect(0, i * PH + 1.5, W, 2);
      b.fillStyle = '#383838'; b.fillRect(i * PW - 2.5, 0, 5, H); b.fillRect(0, i * PH - 2.5, W, 5);
      q.fillStyle = '#b0b0b0'; q.fillRect(i * PW - 2, 0, 4, H); q.fillRect(0, i * PH - 2, W, 4);
    }
    // form-tie holes: 3 x 2 per panel
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (const fx of [1 / 6, .5, 5 / 6]) for (const fy of [.25, .75]) {
      const X = i * PW + fx * PW, Y = j * PH + fy * PH;
      c.fillStyle = 'rgba(205,200,192,.55)'; c.beginPath(); c.arc(X, Y, 10, 0, TAU); c.fill();
      c.fillStyle = '#5a5651'; c.beginPath(); c.arc(X, Y, 7.5, 0, TAU); c.fill();
      c.fillStyle = '#34312d'; c.beginPath(); c.arc(X + 1, Y + 1, 4.5, 0, TAU); c.fill();
      const g = b.createRadialGradient(X, Y, 0, X, Y, 9.5);
      g.addColorStop(0, '#000'); g.addColorStop(.6, '#202020'); g.addColorStop(.82, '#6a6a6a'); g.addColorStop(1, 'rgba(128,128,128,0)');
      b.fillStyle = g; b.beginPath(); b.arc(X, Y, 9.5, 0, TAU); b.fill();
      q.fillStyle = '#9a9a9a'; q.beginPath(); q.arc(X, Y, 8, 0, TAU); q.fill();
    }
    const map = new T.CanvasTexture(cc); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const bump = new T.CanvasTexture(bc), rough = new T.CanvasTexture(rc);
    return {map, bump, rough};
  }
  function woodMaps(T) {
    const [wc, g] = off(512, 256), r = rng(23);
    const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#b47c47'); bg.addColorStop(.5, '#a56c3a'); bg.addColorStop(1, '#b8824e');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 70; i++) {
      const y0 = i * 3.8 + r() * 2; g.strokeStyle = `rgba(${r() > .45 ? '92,50,20' : '214,160,105'},${.18 + r() * .32})`; g.lineWidth = .6 + r() * 1.6;
      g.beginPath(); for (let X = 0; X <= 512; X += 8) { const Y = y0 + Math.sin(X * .011 + i * .21) * 6 + Math.sin(X * .05 + i) * 1.2; X ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke();
    }
    g.strokeStyle = 'rgba(85,45,15,.5)'; g.lineWidth = 1.2;
    for (let i = 1; i < 7; i++) { g.beginPath(); g.ellipse(330, 120, i * 6, i * 2.2, 0, 0, TAU); g.stroke(); }
    const [ec, e] = off(256, 256);
    e.fillStyle = '#b98552'; e.fillRect(0, 0, 256, 256);
    for (let i = 1; i < 60; i++) { e.strokeStyle = `rgba(${i % 3 ? '120,70,30' : '210,160,110'},${.25 + r() * .3})`; e.lineWidth = 1 + r() * 1.5; e.beginPath(); e.arc(60, 330, i * 7 + r() * 2, 0, TAU); e.stroke(); }
    const side = new T.CanvasTexture(wc), end = new T.CanvasTexture(ec);
    side.colorSpace = end.colorSpace = T.SRGBColorSpace; side.anisotropy = end.anisotropy = 8;
    return {side, end};
  }

  // studio env: dark room + bright softbox strips (crisp, moving reflections on metal)
  let studio = null;
  function studioEnv(G) {
    if (studio) return studio;
    const T = G.THREE, sc = new T.Scene();
    sc.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({color: 0x3a3734, side: T.BackSide})));
    // striped softbox card: dark base, soft bright vertical bars -> bands slide across flat metal faces
    const [sc2, g] = off(512, 256);
    g.fillStyle = '#4a4744'; g.fillRect(0, 0, 512, 256);
    for (const [cx, wd, a] of [[60, 40, 1], [150, 70, 1], [270, 30, .9], [330, 30, .9], [440, 80, .8]]) {
      const lg = g.createLinearGradient(cx - wd, 0, cx + wd, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, `rgba(255,255,255,${a})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(cx - wd, 0, wd * 2, 256);
    }
    const st = new T.CanvasTexture(sc2); st.colorSpace = T.SRGBColorSpace;
    const pan = (w, h, x, y, z, ry, rx, m) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); sc.add(o); };
    const white = new T.MeshBasicMaterial({color: 0xffffff, side: T.DoubleSide}), cool = new T.MeshBasicMaterial({color: 0xcfe0ff, side: T.DoubleSide});
    const strip = new T.MeshBasicMaterial({map: st, side: T.DoubleSide});
    pan(2, 9, -7, 1, 3, Math.PI / 2, 0, white);            // tall strip left
    pan(2, 9, 7, 1, -2, -Math.PI / 2, 0, cool);            // cool strip right
    pan(18, 6, 0, 5.9, 2, 0, Math.PI / 2, strip);          // striped ceiling
    pan(20, 10, 0, 0, -9.9, 0, 0, strip);                  // striped back wall
    pan(20, 10, 0, 0, 9.9, Math.PI, 0, strip);             // striped front wall
    const pm = new T.PMREMGenerator(G.R); studio = pm.fromScene(sc, 0.02).texture; pm.dispose();
    return studio;
  }

  const P1 = 9, P3 = 9, P4 = 8, P6 = 9, P8 = 8, P9 = 8, P10 = 8;

  Object.assign(window.A3, {
    // ---- j01 노출 콘크리트: paint layer retracts, raking sun reveals tie holes / joints ----
    j01(el) {
      return g3card(el, G => {
        const S = stage(G, {bg: 0xcfcac1, fov: 21, pos: [-2.6, 1.45, 9.6], look: [-0.15, 1.42, 0], sunI: 3.0, hemiI: 0.45, ext: 5});
        const T = S.T, M = concreteMaps(T);
        const face = new T.MeshStandardMaterial({map: M.map, bumpMap: M.bump, bumpScale: 4, roughnessMap: M.rough, roughness: 1, metalness: 0});
        const plain = mat(T, 0x9d9992, 0.92);
        const wall = new T.Mesh(new T.BoxGeometry(6, 3, 0.3), [plain, plain, plain, plain, face, plain]);
        wall.position.set(0, 1.5, 0); wall.castShadow = wall.receiveShadow = true; S.scene.add(wall);
        ground(S, 0xbcb5a9);
        // paint layer: anchored at the left edge, scale.x shrinks toward the left
        const pg = new T.BoxGeometry(6, 3, 0.025); pg.translate(3, 0, 0);
        S.paint = new T.Mesh(pg, mat(T, 0xefebe4, 0.55));
        S.paint.position.set(-3, 1.5, 0.165); S.paint.castShadow = S.paint.receiveShadow = true; S.scene.add(S.paint);
        return S;
      }, (S, t) => {
        const p = ph(t, P1);
        const k = win(p, .08, .4, .86, .99);          // paint removed
        const r = win(p, .3, .55, .8, .95);           // sun rakes
        S.k = k; S.r = r;
        S.paint.scale.x = Math.max(1e-3, 1 - k); S.paint.visible = k < .999;
        S.az = lerp(-12, -80, r);
        S.aim(S.az, lerp(32, 22, r), 25, S.v.set(0, 1.5, 0));
        S.hemi.intensity = lerp(.6, .28, r);
      }, (x, t, w, h, S) => {
        const lab = S.k < .5 ? '도장 마감 (덮인 상태)' : '노출 콘크리트';
        pill(x, lab, 12, 12, S.k >= .5 ? ON : {});
        pill(x, S.r > .5 ? `스치는 빛 ${Math.round(-S.az)}°` : `빛 각도 ${Math.round(-S.az)}°`, w - 12, 12, {align: 'right'});
        if (S.k > .9 && S.r > .6) pill(x, '폼타이 구멍 · 거푸집 줄눈', w - 12, h - 35, {align: 'right', bg: 'rgba(255,255,255,.88)', fg: '#222'});
      });
    },

    // ---- j03 캔틸레버: end column disappears, slab extends from one fixed core ----
    j03(el) {
      return g3card(el, G => {
        const S = stage(G, {bg: 0xdcd7ce, fov: 22, pos: [5.5, 6.8, 22], look: [1.3, 2.3, 0], sunI: 2.8, hemiI: 0.6, ext: 11, fog: [30, 70]});
        const T = S.T;
        ground(S, 0xd3ccbf, 200);
        const concrete = mat(T, 0xa8a39a, 0.9), slabM = mat(T, 0xece9e2, 0.8);
        box(S, 1.6, 3, 2.2, concrete, -3, 1.5, 0);                          // fixed core
        const sg = new T.BoxGeometry(1, 0.4, 2.6); sg.translate(0.5, 0, 0); // slab grows to +x
        S.slab = new T.Mesh(sg, slabM); S.slab.position.set(-3.8, 3.2, 0); S.slab.castShadow = S.slab.receiveShadow = true; S.scene.add(S.slab);
        const cg = new T.BoxGeometry(0.45, 3, 0.45); cg.translate(0, 1.5, 0);
        S.col = new T.Mesh(cg, concrete); S.col.position.set(1.1, 0, 0); S.col.castShadow = S.col.receiveShadow = true; S.scene.add(S.col);
        // scale figure
        const fm = mat(T, 0x55595f, 0.7); S.man = new T.Group();
        const body = new T.Mesh(new T.CapsuleGeometry(0.17, 1.05, 4, 10), fm); body.position.y = 0.7;
        const head = new T.Mesh(new T.SphereGeometry(0.15, 16, 12), fm); head.position.y = 1.55;
        body.castShadow = head.castShadow = true; S.man.add(body, head); S.man.position.set(3.4, 0, 0.6); S.scene.add(S.man);
        return S;
      }, (S, t) => {
        const p = ph(t, P3);
        const c = win(p, .1, .25, .9, .99);           // column removed
        const e = win(p, .25, .55, .78, .92);         // extension
        S.c = c; S.e = e;
        S.col.scale.y = Math.max(1e-3, 1 - c); S.col.visible = c < .999;
        S.len = lerp(5.4, 10.6, e); S.slab.scale.x = S.len;
        S.man.visible = e > .3; S.man.position.x = lerp(2.4, 4.6, e); S.man.scale.setScalar(clamp((e - .3) * 4));
        S.aim(-35 + 55 * Math.sin(p * TAU), 52, 30, S.v.set(1, 0, 0));
      }, (x, t, w, h, S) => {
        pill(x, S.c < .5 ? '양쪽 지지 (보)' : '캔틸레버: 한쪽만 고정', 12, 12, S.c >= .5 ? ON : {});
        const a = scr(S, -2.2, 0, 1.1, w, h); pill(x, '고정단', a[0], a[1] + 6, {align: 'center', bg: 'rgba(255,255,255,.88)', fg: '#222'});
        if (S.e > .05) {
          x.globalAlpha = clamp(S.e * 2);
          const tip = -3.8 + S.len;
          dimLine(x, scr(S, -2.2, 4.0, -1.3, w, h), scr(S, tip, 4.0, -1.3, w, h), '받침 없이 내민 길이');
          x.globalAlpha = 1;
        }
      });
    },

    // ---- j04 소재 충돌: brushed metal block meets warm oak block, metal reflections move ----
    j04(el) {
      return g3card(el, G => {
        const S = stage(G, {bg: 0x3a3633, fov: 20, pos: [1.2, 3.1, 11], look: [0, 0.75, 0], sunI: 2.4, hemiI: 0.5, ext: 4});
        const T = S.T, W = woodMaps(T);
        S.scene.environment = studioEnv(G);
        ground(S, 0x4a4541);
        S.grp = new T.Group(); S.scene.add(S.grp);
        const steel = new T.MeshPhysicalMaterial({color: 0xd2d6dc, metalness: 1, roughness: 0.2, anisotropy: 0.5, envMapIntensity: 1.1});
        const wSide = new T.MeshPhysicalMaterial({map: W.side, roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.6, envMapIntensity: 0.5});
        const wEnd = new T.MeshPhysicalMaterial({map: W.end, roughness: 0.7, envMapIntensity: 0.5});
        S.metal = box(S, 2.2, 1.5, 1.6, steel, 0, 0.75, 0, S.grp);
        S.wood = box(S, 2.2, 1.5, 1.6, [wEnd, wEnd, wSide, wSide, wSide, wSide], 0, 0.75, 0, S.grp);
        S.aim(-40, 48, 20, S.v.set(0, 0.6, 0));
        return S;
      }, (S, t) => {
        const p = ph(t, P4);
        const j = win(p, .02, .25, .86, .99);         // pushed together
        S.j = j; const gap = (1 - j) * 1.1;
        S.metal.position.x = -1.1 - gap / 2; S.wood.position.x = 1.1 + gap / 2;
        S.grp.rotation.y = 0.15 + 0.45 * Math.sin(p * TAU);
        S.aim(-40 + 50 * Math.sin(p * TAU + 1), 48, 20, S.v.set(0, 0.6, 0));
      }, (x, t, w, h, S) => {
        const sm = w < 420;
        pill(x, sm ? '차가운 금속' : '차가운 금속 · 반사 강함', 12, 12, {bg: 'rgba(70,110,170,.88)'});
        pill(x, sm ? '따뜻한 목재' : '따뜻한 목재 · 반사 약함', w - 12, 12, {align: 'right', bg: 'rgba(160,90,40,.92)'});
        if (S.j > .95) { const q = S.v.set(0, 0, 0.8).applyMatrix4(S.grp.matrixWorld).project(S.cam); pill(x, '이음매: 대비가 가장 큼', (q.x + 1) / 2 * w, (1 - q.y) / 2 * h + 10, {align: 'center'}); }
      });
    },

    // ---- j06 덩어리 교차: bars slide into a tower and lock, sculpture turns under moving sun ----
    j06(el) {
      return g3card(el, G => {
        const S = stage(G, {bg: 0xe4e1db, fov: 17, pos: [12, 10, 14], look: [0.1, 1.45, 0], sunI: 2.8, hemiI: 0.55, ext: 8});
        const T = S.T;
        ground(S, 0xdad6ce, 200);
        S.grp = new T.Group(); S.scene.add(S.grp);
        const plaster = mat(T, 0xefebe3, 0.8), dark = mat(T, 0x4f565e, 0.45, {metalness: 0.35}), warm = mat(T, 0xcbbea8, 0.88), base = mat(T, 0xb9b1a4, 0.9);
        box(S, 1.5, 3.2, 1.5, plaster, 0, 1.6, 0, S.grp);                 // tower
        box(S, 3.0, 0.35, 2.2, base, 0.5, 0.175, 0.3, S.grp);             // base slab
        S.b = box(S, 3.6, 0.6, 0.7, dark, 0, 1.45, 0.15, S.grp);          // bar along x
        S.c = box(S, 0.6, 0.45, 3.6, warm, -0.2, 2.45, 0, S.grp);         // bar along z
        return S;
      }, (S, t) => {
        const p = ph(t, P6);
        const kb = win(p, .05, .28, .78, .95), kc = win(p, .14, .37, .8, .97);
        S.k = Math.min(kb, kc);
        S.b.position.x = lerp(-2.65, 0.45, kb);
        S.c.position.z = lerp(2.65, 0.35, kc);
        S.grp.rotation.y = -0.15 + 0.4 * Math.sin(p * TAU);
        S.aim(-60 + 40 * Math.sin(p * TAU + 0.6), 45, 30, S.v.set(0, 1, 0));
      }, (x, t, w, h, S) => {
        pill(x, S.k < .5 ? '따로 놓인 덩어리' : '서로 꿰뚫고 맞물림', 12, 12, S.k >= .5 ? ON : {});
      });
    },

    // ---- j08 거울 확장: matte floor turns polished; room appears mirrored below ----
    j08(el) {
      return g3card(el, G => {
        const S = stage(G, {bg: 0xe2ddd3, fov: 24, pos: [0, 1.7, 13.5], look: [0, 1.0, 0], sunI: 2.2, hemiI: 0.7, ext: 8});
        const T = S.T;
        const room = new T.Group();
        const wallM = mat(T, 0xe6e1d8, 0.92), stone = mat(T, 0xbdb5a8, 0.85), door = mat(T, 0x46423d, 0.8), terra = mat(T, 0xb8673c, 0.55), benchM = mat(T, 0x2f3338, 0.6);
        box(S, 16, 6, 0.3, wallM, 0, 3, -3.15, room);
        box(S, 1.2, 2.3, 0.08, door, -0.9, 1.15, -2.98, room);
        box(S, 0.55, 3.2, 0.55, stone, -2.9, 1.6, -1.3, room);
        box(S, 0.55, 3.2, 0.55, stone, 3.0, 1.6, -2.2, room);
        const sp = new T.Mesh(new T.SphereGeometry(0.6, 48, 32), terra); sp.position.set(0.7, 0.6, -0.7); sp.castShadow = sp.receiveShadow = true; room.add(sp);
        box(S, 1.7, 0.12, 0.55, benchM, 2.1, 0.46, 0.7, room);
        box(S, 0.1, 0.4, 0.45, benchM, 1.4, 0.2, 0.7, room);
        box(S, 0.1, 0.4, 0.45, benchM, 2.8, 0.2, 0.7, room);
        S.scene.add(room);
        // mirror copy (shares geometry/materials), drawn under a semi-transparent floor
        const mir = room.clone(); mir.scale.y = -1;
        mir.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
        S.scene.add(mir);
        S.floorM = new T.MeshStandardMaterial({color: 0x9a9388, roughness: 0.95, transparent: true, opacity: 1});
        S.envFloor = G.envTex;
        const fl = new T.Mesh(new T.PlaneGeometry(40, 30), S.floorM); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.scene.add(fl);
        S.cMat = new T.Color(0x9a9388); S.cPol = new T.Color(0x56524c);
        return S;
      }, (S, t) => {
        const p = ph(t, P8);
        const rf = win(p, .1, .38, .78, .97); S.rf = rf;
        S.floorM.opacity = 1 - rf * 0.6;
        S.floorM.color.copy(S.cMat).lerp(S.cPol, rf);
        S.floorM.roughness = lerp(.95, .35, rf);
        S.cam.position.x = 1.2 * Math.sin(p * TAU); S.cam.lookAt(0, 1.0, 0);
        S.aim(-35, 50, 25, S.v.set(0, 0, 0));
      }, (x, t, w, h, S) => {
        pill(x, S.rf < .5 ? '무광 바닥' : '반사 바닥: 공간이 두 배로', 12, 12, S.rf >= .5 ? ON : {});
      });
    },

    // ---- j09 확산 천공광: hard spot -> soft even light from a frosted skylight ----
    j09(el) {
      return g3card(el, G => {
        const S = stage(G, {bg: 0x1b1a19, fov: 30, pos: [0, 1.55, 12], look: [0, 1.75, 0], sunI: 0, hemiI: 0.1, ext: 5});
        const T = S.T;
        S.sun.castShadow = false; S.scene.remove(S.sun); // use dedicated lights below (4 total)
        const wallM = mat(T, 0xe9e5dd, 0.95), floorM = mat(T, 0xc9c1b4, 0.9), ceilM = mat(T, 0xdedad2, 0.95);
        box(S, 7, 0.2, 10, floorM, 0, -0.1, 1);                 // floor
        box(S, 7.4, 4.2, 0.2, wallM, 0, 2, -3.1);               // back
        box(S, 0.2, 4.2, 10, wallM, -3.6, 2, 1);                // left
        box(S, 0.2, 4.2, 10, wallM, 3.6, 2, 1);                 // right
        // ceiling around a skylight opening x[-1.7,1.7] z[-2.2,1.2]
        const cb = (x0, x1, z0, z1) => { const m = box(S, x1 - x0, 0.2, z1 - z0, ceilM, (x0 + x1) / 2, 4.1, (z0 + z1) / 2); m.castShadow = false; };
        cb(-3.6, 3.6, -3.1, -2.2); cb(-3.6, 3.6, 1.2, 6); cb(-3.6, -1.7, -2.2, 1.2); cb(1.7, 3.6, -2.2, 1.2);
        S.glassM = new T.MeshStandardMaterial({color: 0xffffff, emissive: 0xfffaf0, emissiveIntensity: 1, roughness: 1});
        const gl = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), S.glassM); gl.rotation.x = Math.PI / 2; gl.position.set(0, 4.05, -0.5); S.scene.add(gl);
        // paintings
        const frame = mat(T, 0x2c2a27, 0.6), canvasA = mat(T, 0x7d6a55, 0.9), canvasB = mat(T, 0x55636b, 0.9);
        box(S, 1.5, 1.1, 0.06, frame, -1.75, 2.1, -2.97); box(S, 1.36, 0.96, 0.03, canvasA, -1.75, 2.1, -2.93);
        box(S, 1.1, 1.4, 0.06, frame, 1.8, 2.15, -2.97); box(S, 0.96, 1.26, 0.03, canvasB, 1.8, 2.15, -2.93);
        // pedestal + clay bust
        box(S, 0.75, 1.05, 0.75, mat(T, 0xf1eee8, 0.85), 0, 0.525, -0.2);
        const bust = new T.Mesh(G.headGeo, G.clay(0xd8c6b4)); bust.scale.setScalar(0.42); bust.position.set(0, 1.05 + 0.42, -0.2); bust.rotation.y = 0.5;
        bust.castShadow = bust.receiveShadow = true; S.scene.add(bust);
        // soft contact shadow decal
        S.blobM = new T.MeshBasicMaterial({map: blobTex(T), transparent: true, depthWrite: false, opacity: 0});
        const blob = new T.Mesh(new T.PlaneGeometry(1.9, 1.9), S.blobM); blob.rotation.x = -Math.PI / 2; blob.position.set(0, 0.004, -0.2); S.scene.add(blob);
        // hard spot
        S.spot = new T.SpotLight(0xffe7c2, 0, 0, 0.3, 0.12, 0);
        S.spot.position.set(-2.6, 3.9, 1.8); S.spot.target.position.set(0, 1.1, -0.2);
        S.spot.castShadow = true; S.spot.shadow.mapSize.set(2048, 2048); S.spot.shadow.bias = -0.0003; S.spot.shadow.normalBias = 0.02;
        S.scene.add(S.spot, S.spot.target);
        // two skylight directionals (offset) -> overlapping, weak shadows
        S.sky = [[-1.2, 0.9], [1.2, -0.9]].map(([dx, dz]) => {
          const l = new T.DirectionalLight(0xf4f6ff, 0); l.position.set(dx * 3, 12, dz * 3 - 0.5); l.target.position.set(0, 0, -0.5);
          l.castShadow = true; l.shadow.mapSize.set(1024, 1024); const c = l.shadow.camera; c.left = c.bottom = -4.5; c.right = c.top = 4.5; c.near = 1; c.far = 30;
          l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; S.scene.add(l, l.target); return l;
        });
        return S;
      }, (S, t) => {
        const p = ph(t, P9);
        const k = win(p, .3, .5, .85, .99); S.k = k;
        S.spot.intensity = 9 * (1 - k);
        S.sky.forEach(l => l.intensity = 1.0 * k);
        S.hemi.intensity = lerp(0.4, 1.35, k);
        S.glassM.emissiveIntensity = lerp(0.06, 1.5, k);
        S.blobM.opacity = 0.42 * k;
      }, (x, t, w, h, S) => {
        pill(x, S.k < .5 ? '직사 스포트: 딱딱한 그림자' : '확산 천공광: 고르고 부드러운 빛', 12, 12, S.k >= .5 ? ON : {});
        if (S.k > .5) { const a = scr(S, 0, 4.1, -0.5, w, h); pill(x, '천장 확산 유리', a[0], Math.max(a[1] + 4, 44), {align: 'center', bg: 'rgba(255,255,255,.88)', fg: '#222'}); }
      });
    },

    // ---- j10 무한 배경: hard wall/floor corner morphs into a seamless cove ----
    j10(el) {
      return g3card(el, G => {
        const S = stage(G, {bg: 0xc9c7c2, fov: 20, pos: [0, 2.2, 13], look: [0, 0.95, -0.5], sunI: 2.3, hemiI: 0.3, ext: 5, env: true});
        const T = S.T, NA = 28, NP = NA + 3, Wx = 12;
        S.NA = NA; S.NP = NP; S.Wx = Wx;
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(new Float32Array(NP * 2 * 3), 3));
        geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(NP * 2 * 3), 3));
        const idx = []; for (let j = 0; j < NP - 1; j++) { const a = 2 * j, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
        geo.setIndex(idx); S.geo = geo;
        const sweep = new T.Mesh(geo, new T.MeshStandardMaterial({color: 0xd2d0cb, roughness: 0.95, envMapIntensity: 0.25}));
        sweep.receiveShadow = true; sweep.frustumCulled = false; S.scene.add(sweep);
        // product: glazed ceramic vase
        const pts = [[0, 0], [0.42, 0], [0.5, 0.12], [0.55, 0.45], [0.5, 0.85], [0.3, 1.2], [0.2, 1.45], [0.21, 1.62], [0.26, 1.7], [0.22, 1.72], [0.17, 1.66], [0, 1.6]].map(q => new T.Vector2(q[0], q[1]));
        const vase = new T.Mesh(new T.LatheGeometry(pts, 64), new T.MeshPhysicalMaterial({color: 0x3f6b8e, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08}));
        vase.position.set(0, 0, 0.9); vase.castShadow = vase.receiveShadow = true; S.scene.add(vase);
        S.sun.shadow.radius = 4;
        S.setR = R => {
          const pos = geo.attributes.position.array, nor = geo.attributes.normal.array;
          const z0 = -2, H = 8, D = 9, zc = z0 + R, yc = R, prof = [[0, D, 0, 1, 0]];
          for (let i = 0; i <= NA; i++) { const th = i / NA * Math.PI / 2; prof.push([yc - R * Math.cos(th), zc - R * Math.sin(th), 0, Math.cos(th), Math.sin(th)]); }
          prof.push([H, z0, 0, 0, 1]);
          prof.forEach((q, j) => { for (let s = 0; s < 2; s++) { const o = (2 * j + s) * 3; pos[o] = s ? Wx : -Wx; pos[o + 1] = q[0]; pos[o + 2] = q[1]; nor[o] = 0; nor[o + 1] = q[3]; nor[o + 2] = q[4]; } });
          geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
        };
        return S;
      }, (S, t) => {
        const p = ph(t, P10);
        const k = win(p, .12, .4, .8, .97); S.k = k;
        S.setR(Math.max(0.001, k * 2.6));
        S.aim(-30 + 22 * Math.sin(p * TAU), 68, 25, S.v.set(0, 0.6, 0.5));
      }, (x, t, w, h, S) => {
        const k = S.k;
        pill(x, k < .5 ? '벽·바닥 경계선이 보임' : '곡면 스윕: 경계가 사라짐', 12, 12, k >= .5 ? ON : {});
        // inset section diagram
        const m = Math.min(w, h), s = Math.max(m * .26, 84), ix = w - s - 12, iy = 12;
        x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.roundRect(ix, iy, s, s, 8); x.fill();
        const L = ix + s * .22, B = iy + s * .64, R = k * s * .36;
        x.strokeStyle = '#333'; x.lineWidth = Math.max(2, m * .01); x.beginPath(); x.moveTo(L, iy + s * .1); x.lineTo(L, B - R);
        if (R > .5) x.arcTo(L, B, L + R, B, R); x.lineTo(ix + s * .9, B); x.stroke();
        x.fillStyle = '#333'; x.font = '600 12px Pretendard,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(R > s * .18 ? '곡면 (단면)' : '꺾인 모서리', ix + s / 2, iy + s * .84);
        if (k < .3) { const a = scr(S, -2.6, 0, -2, w, h); pill(x, '이음선', a[0], a[1] - 30, {align: 'center', bg: 'rgba(192,57,43,.9)'}); }
      });
    },
  });
})();
