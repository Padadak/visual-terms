// Light clay scenes for motion (g01–g04), style (h01, h02, h05, h06) and architecture (j02, j05, j07).
// Max 3 lights, shadow map 1024, no transmission / multipass. Labels via tr(ko,en) in the 2D post pass.
(function () {
  const TAU = Math.PI * 2;
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
  const io = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2, o3 = k => 1 - (1 - k) ** 3, i3 = k => k * k * k;
  const ph = (t, P) => ((t % P) + P) % P;
  const seg = (t, a, b) => cl((t - a) / (b - a));
  const ping = (t, P) => { const u = ph(t, P) / P; return u < .5 ? u * 2 : 2 - u * 2; };
  const backOut = a => a <= 0 ? 0 : 1 + 2.5 * (a - 1) ** 3 + 1.5 * (a - 1) ** 2;
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let q = Math.imul(s ^ s >>> 15, 1 | s); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
  const HI = {bg: 'rgba(232,164,0,.92)', fg: '#111'};
  const FONT = s => `600 ${s}px Pretendard,"Apple SD Gothic Neo",sans-serif`;

  // pill that shrinks (down to 11px) to fit and is kept inside the card
  function lab(x, w, h, txt, px, py, o = {}) {
    let s = o.size || 13; x.font = FONT(s);
    while (s > 11 && x.measureText(txt).width + 16 > w - 12) x.font = FONT(--s);
    const pw = x.measureText(txt).width + 16, al = o.align || 'left';
    const lx = cl(al === 'right' ? px - pw : al === 'center' ? px - pw / 2 : px, 6, Math.max(6, w - 6 - pw));
    pill(x, txt, lx, cl(py, 4, h - s - 14), {...o, align: 'left', size: s});
    return [lx, pw];
  }
  // world -> card pixels (call in post: camera matrices are current)
  const proj = (S, X, Y, Z, w, h) => { S.v.set(X, Y, Z).project(S.cam); return [(S.v.x + 1) / 2 * w, (1 - S.v.y) / 2 * h]; };

  function base(G, {bg, key = [-4, 8, 6], ki = 2.4, hemi = [0xfffaf0, 0x8a7f72, 1.0], box = 6, far = 40, fov = 30, kc = 0xfff3e2} = {}) {
    const T = G.THREE, scene = new T.Scene();
    scene.background = new T.Color(bg);
    const k = new T.DirectionalLight(kc, ki); k.position.set(...key); k.castShadow = true; k.shadow.mapSize.set(1024, 1024);
    Object.assign(k.shadow.camera, {left: -box, right: box, top: box, bottom: -box, near: 0.5, far});
    k.shadow.bias = -0.0005; k.shadow.normalBias = 0.02;
    const hm = new T.HemisphereLight(hemi[0], hemi[1], hemi[2]);
    scene.add(k, k.target, hm);
    const cam = new T.PerspectiveCamera(fov, 4 / 3, 0.1, 400);
    return {T, G, scene, key: k, hemi: hm, cam, v: new T.Vector3()};
  }
  function mesh(S, geo, mat, parent, cast = true, recv = true) {
    const m = new S.T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; (parent || S.scene).add(m); return m;
  }
  const canvas = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };

  // Motion shelves: cream wall + thick wooden planks; planks' front faces carry the lane labels.
  function shelves(G, lanes) {
    const S = base(G, {bg: 0xe4ddd1, key: [-3, 5, 10], box: 7});
    const wall = mesh(S, new S.T.PlaneGeometry(60, 30), G.clay(0xe4ddd1, 1), null, false); wall.position.z = -0.9;
    const wood = G.clay(0xb68f69, 0.75), pg = new S.T.BoxGeometry(18, 0.5, 1.2);
    lanes.forEach(y => { const p = mesh(S, pg, wood); p.position.set(0, y - 0.25, -0.25); });
    S.lanes = lanes; return S;
  }
  const laneLabels = (x, w, h, S, txts) => S.lanes.forEach((y, i) => { const [, py] = proj(S, 0, y - 0.25, 0.35, w, h); lab(x, w, h, txts[i][0], 10, py - 6, txts[i][1] ? HI : {}); });
  const C1 = 0x8f9bb0, C2 = 0xf2a23c;

  // capsule (two spheres + cylinder) that can be stretched between two x positions
  function capsule(S, mat, parent) {
    const g = new S.T.Group(); (parent || S.scene).add(g);
    const sg = S.sph || (S.sph = new S.T.SphereGeometry(1, 32, 20)), cg = S.cyl || (S.cyl = new S.T.CylinderGeometry(1, 1, 1, 32, 1, true));
    const a = mesh(S, sg, mat, g), b = mesh(S, sg, mat, g), c = mesh(S, cg, mat, g); c.rotation.z = Math.PI / 2;
    g.set = (xa, xb, y, r, ry = r) => {
      g.visible = r > 0.001; if (!g.visible) return;
      a.position.set(xa, y, 0); b.position.set(xb, y, 0); a.scale.set(r, ry, r); b.scale.set(r, ry, r);
      const L = Math.abs(xb - xa); c.visible = L > 0.002; c.position.set((xa + xb) / 2, y, 0); c.scale.set(ry, Math.max(L, 0.001), r);
    };
    return g;
  }

  Object.assign(window.A3, {
    // ---------- g01 squash and stretch ----------
    g01(el) {
      return g3card(el, G => {
        const S = base(G, {bg: 0xe4ddd1, key: [-3, 9, 6], box: 5});
        const fl = mesh(S, new S.T.PlaneGeometry(80, 40), G.clay(0xe4ddd1, 1), null, false); fl.rotation.x = -Math.PI / 2;
        const sg = new S.T.SphereGeometry(0.5, 48, 32);
        S.a = mesh(S, sg, G.clay(C1, .5)); S.b = mesh(S, sg, G.clay(C2, .45));
        S.a.position.x = -1.4; S.b.position.x = 1.4;
        S.cam.position.set(0, 2.3, 10.5); S.cam.lookAt(0, 1.6, 0);
        return S;
      }, (S, t) => {
        const R = .5, H = 2.3, P = 1.2, u = ph(t, P) / P, hg = 4 * u * (1 - u), v = Math.abs(4 * (1 - 2 * u)) / 4, win = .07;
        let sy;
        if (u < win || u > 1 - win) { const d = (u < .5 ? u : 1 - u) / win; sy = 1 - .42 * (1 - d) * (1 - d * .3); }
        else sy = 1 + .32 * v * cl((hg - .03) / .25) * (1 - cl((hg - .6) / .4));
        const sx = 1 / Math.sqrt(sy); // volume kept: sx * sy * sz = 1
        S.a.position.y = R + hg * H;
        S.b.scale.set(sx, sy, sx); S.b.position.y = R * sy + hg * H;
        S.sx = sx; S.sy = sy;
      }, (x, t, w, h, S) => {
        const [ax] = proj(S, -1.4, 0, 0, w, h), [bx] = proj(S, 1.4, 0, 0, w, h);
        lab(x, w, h, tr('적용 전', 'Before'), ax, 10, {align: 'center'});
        lab(x, w, h, tr('적용 후', 'After'), bx, 10, {align: 'center', ...HI});
        lab(x, w, h, tr('모양 고정', 'Shape fixed'), ax, h - 34, {align: 'center'});
        lab(x, w, h, `${tr('세로', 'H')} ${S.sy.toFixed(2)} · ${tr('부피', 'Vol')} ${(S.sx * S.sx * S.sy).toFixed(2)}`, bx, h - 34, {align: 'center'});
      });
    },

    // ---------- g02 anticipation ----------
    g02(el) {
      return g3card(el, G => {
        const S = shelves(G, [1.5, -1.0]);
        const sg = new S.T.SphereGeometry(0.38, 40, 28);
        S.a = mesh(S, sg, G.clay(C1, .5)); S.b = mesh(S, sg, G.clay(C2, .45));
        S.cam.position.set(0, 1.0, 11); S.cam.lookAt(0, 0.55, 0);
        return S;
      }, (S, t) => {
        const C = 4, p_ = ph(t, C), R = .38, xs = -1.6, xe = 2.2, pull = .55, [L0, L1] = S.lanes;
        const al = o3(p_ < .25 ? p_ / .25 : p_ > 3.4 ? Math.max(0, 1 - (p_ - 3.4) / .4) : 1) || 0.0001;
        // no anticipation: just goes
        const p = p_ < .9 ? 0 : o3(cl((p_ - .9) / .35)), bx = lerp(xs, xe, p), st = p_ > .9 && p_ < 1.25 ? 1 + .25 * (1 - p) : 1, sa = 1 / Math.sqrt(st);
        S.a.scale.set(st * al, sa * al, sa * al); S.a.position.set(bx, L0 + R * sa * al, 0);
        // anticipation: pull back + compress, then launch
        let k, sx = 1, cx;
        if (p_ < .3) cx = xs;
        else if (p_ < .9) { k = io(cl((p_ - .3) / .6)); cx = xs - pull * k; sx = 1 - .22 * k; }
        else { k = o3(cl((p_ - .9) / .35)); cx = lerp(xs - pull, xe, k); sx = p_ < 1.25 ? 1 + .3 * (1 - k) : 1; }
        const sy = 1 / Math.sqrt(sx);
        S.b.scale.set(sx * al, sy * al, sy * al); S.b.position.set(cx, L1 + R * sy * al, 0);
        S.cx = cx; S.p = p_;
      }, (x, t, w, h, S) => {
        const R = .38, L1 = S.lanes[1], p_ = S.p;
        if (p_ > .9 && p_ < 1.4) {
          const a = 1 - (p_ - .9) / .5; x.strokeStyle = `rgba(230,130,20,${a.toFixed(2)})`; x.lineWidth = 2.5; x.lineCap = 'round';
          for (let i = 0; i < 3; i++) { const y = L1 + R + (.5 - i * .5) * R, [x0, y0] = proj(S, S.cx - R * 1.4 - i * R * .6, y, 0, w, h), [x1] = proj(S, S.cx - R * 2.8 - i * R * .6, y, 0, w, h); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y0); x.stroke(); }
        }
        if (p_ > .35 && p_ < .95) { const [px, py] = proj(S, -1.6 - .55, L1 + R * 2.2, 0, w, h); lab(x, w, h, tr('← 준비', '← wind-up'), px, py - 26, {align: 'center', ...HI}); }
        laneLabels(x, w, h, S, [[tr('준비 동작 없음', 'No anticipation')], [tr('준비 동작 있음', 'With anticipation'), 1]]);
      });
    },

    // ---------- g03 follow-through and overlap ----------
    g03(el) {
      const N = 4, dt = 1 / 120, C = 6, K = 70, Cd = 4.2, A = [16, 9, 6], A4 = 4;
      const bxN = tt => { tt = ph(tt, C); if (tt < 1.2) return io(tt / 1.2); if (tt < 3) return 1; if (tt < 4.2) return 1 - io((tt - 3) / 1.2); return 0; };
      return g3card(el, G => {
        const S = shelves(G, [1.6, -1.4]);
        const B = 0.7, bg = new S.T.BoxGeometry(B, B, B), seg = new S.T.CylinderGeometry(.045, .045, 1, 12), jg = new S.T.SphereGeometry(.065, 16, 12), tg = new S.T.SphereGeometry(.13, 24, 16);
        const stick = G.clay(0xf3efe6, .5), tip = G.clay(0xe5533f, .45);
        S.rigs = [G.clay(C1, .5), G.clay(C2, .45)].map(m => {
          const g = new S.T.Group(); S.scene.add(g);
          const body = mesh(S, bg, m, g); body.position.y = B / 2;
          const segs = [], joints = [];
          for (let i = 0; i < N; i++) { segs.push(mesh(S, seg, stick, g)); joints.push(mesh(S, jg, stick, g)); }
          const tipM = mesh(S, tg, tip, g);
          return {g, segs, joints, tipM};
        });
        S.cam.position.set(0, 1.5, 12.5); S.cam.lookAt(0, 1.15, 0);
        return S;
      }, (S, t) => {
        const p_ = ph(t, C), n = Math.floor(p_ / dt), th = new Array(N).fill(0), om = new Array(N).fill(0), AA = [...A, A4];
        for (let s = 0; s < n; s++) {
          const tt = s * dt, acc = (bxN(tt + dt) - 2 * bxN(tt) + bxN(tt - dt)) / (dt * dt) * .5;
          for (let i = 0; i < N; i++) { const tg = i ? th[i - 1] : 0, a = -K * (th[i] - tg) - Cd * om[i] - AA[i] * acc; om[i] += a * dt; th[i] = cl(th[i] + om[i] * dt, -1.3, 1.3); }
        }
        const bx = lerp(-1.9, 1.9, bxN(p_)), Ls = .42, B = .7;
        S.rigs.forEach((r, li) => {
          r.g.position.set(bx, S.lanes[li], 0);
          let px = 0, py = B;
          for (let i = 0; i < N; i++) {
            const ang = li ? th[i] : 0, dx = Math.sin(ang) * Ls, dy = Math.cos(ang) * Ls;
            r.joints[i].position.set(px, py, 0);
            r.segs[i].position.set(px + dx / 2, py + dy / 2, 0); r.segs[i].rotation.z = -ang; r.segs[i].scale.y = Ls;
            px += dx; py += dy;
          }
          r.tipM.position.set(px, py, 0);
        });
      }, (x, t, w, h, S) => {
        laneLabels(x, w, h, S, [[tr('통째로 정지', 'Stops as one block')], [tr('끝부분이 늦게 따라옴', 'Tip lags, then settles'), 1]]);
      });
    },

    // ---------- g04 smear frame (24 fps) ----------
    g04(el) {
      const C = 3, FPS = 24, xs = -2.5, xe = 2.5, R = .33, q5 = k => k < .5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2;
      const pos = tt => { tt = ph(tt, C); if (tt < .6) return 0; if (tt < 1.05) return q5((tt - .6) / .45); if (tt < 2.1) return 1; if (tt < 2.55) return 1 - q5((tt - 2.1) / .45); return 0; };
      const X = tt => lerp(xs, xe, pos(tt));
      return g3card(el, G => {
        const S = shelves(G, [1.0, -1.3]);
        const T = S.T, sg = new T.SphereGeometry(R, 36, 24);
        const gm = (c, o) => { const m = G.clay(c, .5); m.transparent = true; m.opacity = o; m.depthWrite = false; return m; };
        S.a = mesh(S, sg, G.clay(C1, .5));
        S.ga = [1, 2, 3].map(g => { const m = mesh(S, sg, gm(C1, .42 * (4 - g) / 3), null, false, false); return m; });
        S.b = mesh(S, sg, G.clay(C2, .45));
        S.smear = capsule(S, gm(C2, .55)); S.smear.children.forEach(m => m.castShadow = false);
        S.gb = [1, 2, 3].map(g => { const c = capsule(S, gm(C2, .3 * (4 - g) / 3)); c.children.forEach(m => m.castShadow = false); return c; });
        S.cam.position.set(0, 0.9, 11); S.cam.lookAt(0, 0.25, 0);
        return S;
      }, (S, t) => {
        const tq = Math.floor(t * FPS) / FPS, [L0, L1] = S.lanes;
        const cx = X(tq), pv = X(tq - 1 / FPS), d = Math.abs(cx - pv);
        S.a.position.set(cx, L0 + R, 0);
        S.ga.forEach((m, i) => { const g = i + 1, gx = X(tq - g / FPS), gx2 = X(tq - (g - 1) / FPS); m.visible = Math.abs(gx - gx2) > .02; m.position.set(gx, L0 + R, 0); });
        S.gb.forEach((c, i) => { const g = i + 1, gx = X(tq - g / FPS), gx2 = X(tq - (g - 1) / FPS); if (Math.abs(gx - gx2) > .02) c.set(gx, gx2, L1 + R * .8, R * .78); else c.set(0, 0, 0, 0); });
        const k = Math.min(1, d / 1.6), ry = R * (1 - .3 * k), on = d > R * .5;
        S.b.scale.set(1, on ? 1 - .3 * k : 1, on ? 1 - .3 * k : 1); S.b.position.set(cx, L1 + (on ? ry : R), 0);
        if (on) S.smear.set(pv, cx, L1 + ry, ry, ry); else S.smear.set(0, 0, 0, 0);
        S.d = d;
      }, (x, t, w, h, S) => {
        laneLabels(x, w, h, S, [[tr('늘림 없음: 뚝뚝 끊김', 'No stretch: choppy jumps')], [tr('스미어: 빈틈을 늘려 메움', 'Smear: stretch fills the gap'), 1]]);
        lab(x, w, h, '24 fps', w - 10, 10, {align: 'right'});
      });
    },

    // ---------- h01 Bauhaus ----------
    h01(el) {
      return g3card(el, G => {
        const S = base(G, {bg: 0xefe7d6, key: [-5, 6, 8], ki: 2.6, box: 6, hemi: [0xffffff, 0x9a8f80, 1.1]});
        const T = S.T;
        const wall = mesh(S, new T.PlaneGeometry(60, 40), G.clay(0xefe7d6, 1), null, false); wall.position.z = -0.3;
        const blk = G.clay(0x1b1b1b, .7);
        const hb = mesh(S, new T.BoxGeometry(6.0, .27, .3), blk), vb = mesh(S, new T.BoxGeometry(.22, 4.8, .3), blk);
        const sp = mesh(S, new T.SphereGeometry(1.25, 64, 40), G.clay(0x1f4fb0, .5));
        const cu = mesh(S, new T.BoxGeometry(1.35, 1.35, 1.35), G.clay(0xd7372b, .55));
        const py = mesh(S, new T.ConeGeometry(1.0, 1.55, 3), G.clay(0xf2b705, .55));
        // [mesh, home x, y, z, from dx, dy, spin]
        S.items = [[hb, 0, -.78, 0, -9, 0, 0], [vb, -1.29, 0, .05, 0, 6, 0], [sp, 1.15, .8, .45, 4, 2, 1.2], [cu, -2.3, .75, .35, -4, 0, -1], [py, 1.95, -1.5, .3, 0, -4, 0]];
        S.cam.position.set(1.0, 0.7, 10.5); S.cam.lookAt(0, 0, 0);
        return S;
      }, (S, t) => {
        const p_ = ph(t, 6), out = i3(seg(p_, 5.2, 5.8));
        S.items.forEach(([m, x0, y0, z0, dx, dy, spin], i) => {
          const k = backOut(cl((p_ - .2 - i * .35) / .7)), s = Math.max(.0001, (k > 0 ? 1 : 0) * (1 - out));
          m.visible = k > 0 && out < 1;
          m.position.set(x0 + (1 - k) * dx, y0 + (1 - k) * dy, z0);
          m.scale.setScalar(s);
          if (i === 3) m.rotation.set(.25, .5 + (1 - k) * spin, .12 + (1 - k) * spin);
          if (i === 4) m.rotation.set(0, Math.PI + .35, 0);
          if (i === 2) m.rotation.z = (1 - k) * spin;
        });
        S.ta = seg(p_, 2.2, 2.8) * (1 - out);
      }, (x, t, w, h, S) => {
        if (S.ta <= 0) return;
        const [fx, fy] = proj(S, -1.08, -1.05, .2, w, h), m = Math.min(w, h), f = Math.max(13, Math.round(m * .052));
        x.globalAlpha = S.ta; x.fillStyle = '#111'; x.textAlign = 'left'; x.textBaseline = 'top';
        x.font = `800 ${Math.round(f * 1.7)}px Futura,"Helvetica Neue",Arial,sans-serif`; x.fillText('FORM', fx, fy);
        x.font = FONT(Math.max(12, f - 1)); x.fillText(tr('기능 · 형태', 'Function · Form'), fx, fy + f * 1.9);
        x.globalAlpha = 1;
      });
    },

    // ---------- h02 minimal wabi-sabi ----------
    h02(el) {
      return g3card(el, G => {
        const S = base(G, {bg: 0xd9cdb8, ki: 3.4, kc: 0xffe9c8, box: 5, far: 30, hemi: [0xf4ead8, 0x6d5a46, 0.75]});
        const T = S.T, r = rng(7);
        // wood board texture
        const [wc, g] = canvas(512, 128);
        g.fillStyle = '#8a6a4a'; g.fillRect(0, 0, 512, 128);
        for (let i = 0; i < 46; i++) { const y0 = r() * 128, amp = 2 + r() * 6, fr = .008 + r() * .02, p = r() * 6; g.beginPath(); for (let xx = 0; xx <= 512; xx += 8) { const y = y0 + Math.sin(xx * fr + p) * amp + Math.sin(xx * .05 + i) * 1.2; xx ? g.lineTo(xx, y) : g.moveTo(0, y); } g.strokeStyle = `rgba(${r() < .5 ? '60,40,25' : '170,135,100'},${(.15 + r() * .3).toFixed(2)})`; g.lineWidth = .6 + r() * 1.6; g.stroke(); }
        g.fillStyle = 'rgba(50,30,15,.5)'; g.beginPath(); g.ellipse(330, 70, 9, 5, .2, 0, 7); g.fill();
        const wt = new T.CanvasTexture(wc); wt.colorSpace = T.SRGBColorSpace; wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(1.4, 1);
        const table = mesh(S, new T.BoxGeometry(9, .3, 3.2), new T.MeshStandardMaterial({map: wt, roughness: .85}), null, false); table.position.set(0, -.15, .2);
        const wall = mesh(S, new T.PlaneGeometry(40, 20), G.clay(0xe0d4bf, 1), null, false); wall.position.z = -1.4;
        // uneven hand bowl: lathe + wobble, two-tone glaze in vertex colours
        const prof = [[.001, 0], [.28, 0], [.32, .03], [.45, .1], [.62, .24], [.74, .4], [.8, .55], [.8, .6], [.74, .6], [.7, .47], [.58, .3], [.4, .17], [.2, .11], [.001, .1]].map(([a, b]) => new T.Vector2(a, b));
        const bg = new T.LatheGeometry(prof, 72), P = bg.attributes.position, np = prof.length, col = [];
        const cb = new T.Color(0x6a5746), cgz = new T.Color(0xcfc5af), cin = new T.Color(0xb7ab93), crim = new T.Color(0x56463a);
        for (let i = 0; i < P.count; i++) {
          let X = P.getX(i), Y = P.getY(i), Z = P.getZ(i); const j = i % np, th = Math.atan2(X, Z);
          const f = 1 + .055 * Math.sin(3 * th + .7) + .025 * Math.sin(7 * th + 2);
          Y += (Y / .6) * (.055 * Math.sin(2 * th + 1) + .02 * Math.sin(5 * th));
          X *= f; Z *= f; X += Y * .06; P.setXYZ(i, X, Y, Z);
          const yb = .3 + .06 * Math.sin(5 * th + 1) + .035 * Math.sin(13 * th);
          const c = j === 7 || j === 8 ? crim : j > 8 ? cin : (Y > yb ? cgz : cb); col.push(c.r, c.g, c.b);
        }
        bg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); bg.computeVertexNormals();
        const bm = G.clay(0xffffff, .5); bm.vertexColors = true;
        const bowl = mesh(S, bg, bm); bowl.scale.setScalar(1.05); bowl.position.set(-.55, 0, .25); bowl.rotation.y = .4;
        // vase + dry branch
        const vp = [[.001, 0], [.22, 0], [.3, .2], [.31, .55], [.2, .85], [.12, 1.0], [.14, 1.08], [.1, 1.08], [.08, .98], [.001, .95]].map(([a, b]) => new T.Vector2(a, b));
        const vase = mesh(S, new T.LatheGeometry(vp, 48), G.clay(0xb9ad9a, .9)); vase.position.set(1.35, 0, -.3);
        const br = new T.Group(); br.position.set(1.35, 1.06, -.3); S.scene.add(br);
        const bmat = G.clay(0x4a3a2c, .9), V = (a, b, c) => new T.Vector3(a, b, c);
        mesh(S, new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0, 0), V(-.12, .45, 0), V(.03, .9, .05), V(.12, 1.25, 0)]), 24, .02, 6), bmat, br);
        mesh(S, new T.TubeGeometry(new T.CatmullRomCurve3([V(-.08, .5, 0), V(.1, .66, .05), V(.3, .78, 0)]), 12, .013, 6), bmat, br);
        S.br = br;
        // window: invisible occluder with 4 panes so the sun throws a window-shaped patch
        const sh = new T.Shape(); sh.moveTo(-20, -20); sh.lineTo(20, -20); sh.lineTo(20, 20); sh.lineTo(-20, 20); sh.lineTo(-20, -20);
        [[-1, -1.2], [.06, -1.2], [-1, .06], [.06, .06]].forEach(([a, b]) => { const hp = new T.Path(); hp.moveTo(a, b); hp.lineTo(a, b + 1.14); hp.lineTo(a + .94, b + 1.14); hp.lineTo(a + .94, b); hp.lineTo(a, b); sh.holes.push(hp); });
        S.occ = mesh(S, new T.ShapeGeometry(sh), new T.MeshBasicMaterial({colorWrite: false, depthWrite: false, side: T.DoubleSide}), null, true, false);
        S.tg = new T.Vector3(.2, .5, -.4); S.key.target.position.copy(S.tg);
        S.cam.position.set(.3, 1.25, 6.3); S.cam.lookAt(.25, .55, 0);
        return S;
      }, (S, t) => {
        const s = io(ping(t, 8)), d = S.v.set(lerp(-1.25, 1.25, s), .95, 1.05).normalize();
        S.key.position.copy(S.tg).addScaledVector(d, 12);
        S.occ.position.copy(S.tg).addScaledVector(d, 3.6); S.occ.lookAt(S.key.position);
        S.br.rotation.z = .3 + Math.sin(t * TAU / 8) * .06;
      }, (x, t, w, h) => {
        lab(x, w, h, tr('불완전함 · 소박함 · 시간의 흔적', 'Imperfect · humble · aged'), 10, 10, {bg: 'rgba(60,45,30,.6)'});
      });
    },

    // ---------- h05 Apple-style product shot ----------
    h05(el) {
      return g3card(el, G => {
        const S = base(G, {bg: 0xd8d9dc, key: [-2, 9, 4], ki: 1.0, hemi: [0xffffff, 0xb8b8bc, 1.1]});
        const T = S.T; S.key.castShadow = false;
        S.scene.environment = G.envTex; S.scene.environmentIntensity = .35;
        // seamless cyclorama: floor bending up into the back wall
        const cg = new T.PlaneGeometry(40, 1, 1, 60), P = cg.attributes.position, Lf = 8, Rc = 3, Lc = Math.PI / 2 * Rc, Lt = Lf + Lc + 12;
        for (let i = 0; i < P.count; i++) {
          const s = (P.getY(i) + .5) * Lt; let y, z;
          if (s < Lf) { y = 0; z = 4 - s; } else if (s < Lf + Lc) { const a = (s - Lf) / Rc; y = Rc - Rc * Math.cos(a); z = -4 - Rc * Math.sin(a); } else { y = Rc + (s - Lf - Lc); z = -4 - Rc; }
          P.setXYZ(i, P.getX(i), y, z);
        }
        cg.computeVertexNormals();
        mesh(S, cg, G.clay(0xd8d9dc, .9), null, false);
        // soft contact shadow
        const [sc, sx] = canvas(128, 128), gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
        const sm = mesh(S, new T.PlaneGeometry(3.4, 3.4), new T.MeshBasicMaterial({map: new T.CanvasTexture(sc), transparent: true, depthWrite: false}), null, false, false);
        sm.rotation.x = -Math.PI / 2; sm.position.y = .003;
        // device: cylinder with fine chamfered edges
        const pr = [[.001, 0], [.95, 0], [.985, .012], [1, .05], [1, 1.94], [.99, 1.982], [.965, 2], [.001, 2]].map(([a, b]) => new T.Vector2(a, b));
        const dm = new T.MeshPhysicalMaterial({color: 0x3a3d43, metalness: .85, roughness: .28, anisotropy: 1, anisotropyRotation: Math.PI / 2});
        mesh(S, new T.LatheGeometry(pr, 128), dm, null, false, false);
        const ring = mesh(S, new T.TorusGeometry(.32, .006, 8, 64), new T.MeshStandardMaterial({color: 0x55585e, roughness: .3, metalness: .6}), null, false, false);
        ring.rotation.x = Math.PI / 2; ring.position.y = 2.002;
        S.pt = new T.PointLight(0xffffff, 3.2, 0, 0); S.scene.add(S.pt);
        S.cam.position.set(0, 2.0, 6.4); S.cam.lookAt(0, 0.95, 0);
        return S;
      }, (S, t) => {
        const a = lerp(-1.2, 1.2, io(ping(t, 6)));
        S.pt.position.set(Math.sin(a) * 4.5, 1.5, Math.cos(a) * 4.5); S.a = a;
      }, (x, t, w, h, S) => {
        // highlight sits where the normal bisects camera and light directions (~ half the light angle)
        const f = S.a / 2, [hx, hy] = proj(S, Math.sin(f) * 1.0, 1.55, Math.cos(f) * 1.0, w, h);
        const [lx, pw] = lab(x, w, h, tr('하이라이트', 'Highlight'), hx + 14, 10, HI);
        x.strokeStyle = 'rgba(232,164,0,.95)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cl(hx, lx + 6, lx + pw - 6), 33); x.lineTo(hx, hy); x.stroke();
        x.fillStyle = 'rgba(232,164,0,.95)'; x.beginPath(); x.arc(hx, hy, 3, 0, TAU); x.fill();
        lab(x, w, h, tr('단색 배경 · 제품 하나', 'Plain backdrop · one product'), w / 2, h - 34, {align: 'center'});
      });
    },

    // ---------- h06 Braun / Dieter Rams ----------
    h06(el) {
      return g3card(el, G => {
        const S = base(G, {bg: 0xd9d6cf, key: [-4, 6, 7], ki: 2.3, box: 5});
        const T = S.T, PW = 4.2, PH = 2.2, FZ = .19;
        const wall = mesh(S, new T.PlaneGeometry(40, 20), G.clay(0xd9d6cf, 1), null, false); wall.position.z = -1.2;
        const tb = mesh(S, new T.PlaneGeometry(40, 20), G.clay(0xcfcbc2, 1), null, false); tb.rotation.x = -Math.PI / 2; tb.position.y = -1.13;
        const g = new T.Group(); S.scene.add(g); g.rotation.x = -.06; S.pg = g;
        const shp = new T.Shape(), rr = .18, hw = PW / 2 - .04, hh = PH / 2 - .04;
        shp.moveTo(-hw + rr, -hh); shp.lineTo(hw - rr, -hh); shp.quadraticCurveTo(hw, -hh, hw, -hh + rr); shp.lineTo(hw, hh - rr); shp.quadraticCurveTo(hw, hh, hw - rr, hh); shp.lineTo(-hw + rr, hh); shp.quadraticCurveTo(-hw, hh, -hw, hh - rr); shp.lineTo(-hw, -hh + rr); shp.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
        const pg = new T.ExtrudeGeometry(shp, {depth: .3, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 3, curveSegments: 8}); pg.translate(0, 0, -.15);
        mesh(S, pg, G.clay(0xf1efea, .55), g);
        // speaker holes (instanced, scaled in one by one)
        const holes = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const d = Math.hypot(i - 4, j - 4); if (d <= 4.4) holes.push([-1.848 + i * .188, .836 - j * .209, d]); }
        const hg = new T.CylinderGeometry(1, 1, .02, 18); hg.rotateX(Math.PI / 2);
        S.holes = new T.InstancedMesh(hg, G.clay(0x2f2f2d, .8), holes.length); S.holes.position.z = FZ; g.add(S.holes); S.hl = holes;
        // scale ticks
        const sx0 = -2.1 + PW * .58, sw = PW * .36, sy = 1.1 - PH * .28, dm = new T.Object3D(); S.dm = dm;
        const tk = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), G.clay(0x2e2e2c, .7), 41); tk.position.z = FZ + .005; g.add(tk);
        for (let i = 0; i <= 40; i++) { const big = i % 10 === 0, L = big ? .18 : .09; dm.position.set(sx0 + sw * i / 40, sy + L / 2, 0); dm.scale.set(.014, L, .01); dm.updateMatrix(); tk.setMatrixAt(i, dm.matrix); }
        tk.instanceMatrix.needsUpdate = true;
        S.needle = mesh(S, new T.BoxGeometry(.035, .36, .03), G.clay(0xf26a1b, .45), g); S.needle.position.set(0, sy - .065, FZ + .02);
        const kg = new T.CylinderGeometry(.2, .2, .14, 40); kg.rotateX(Math.PI / 2);
        [[.672, 0x3a3a38], [1.344, 0xbdbab3]].forEach(([kx, c]) => { const k = mesh(S, kg, G.clay(c, .5), g); k.position.set(kx, -.44, FZ + .06); });
        Object.assign(S, {sx0, sw, sy, FZ});
        S.cam.position.set(1.3, .9, 8.0); S.cam.lookAt(.1, -.05, 0);
        return S;
      }, (S, t) => {
        const p_ = ph(t, 6), gone = 1 - seg(p_, 5.5, 5.9), dm = S.dm;
        S.hl.forEach(([hx, hy, d], i) => { const a = cl((p_ - .1 - d * .12) / .3) * gone, r = .052 * Math.max(a, .0001); dm.position.set(hx, hy, 0); dm.scale.set(r, r, 1); dm.updateMatrix(); S.holes.setMatrixAt(i, dm.matrix); });
        S.holes.instanceMatrix.needsUpdate = true;
        const tg = [.2, .75, .45], sg = Math.floor(p_ / 2) % 3, lt = (p_ % 2) / 2, nv = lerp(tg[(sg + 2) % 3], tg[sg], io(cl(lt / .5)));
        S.nx = S.sx0 + S.sw * nv; S.needle.position.x = S.nx;
        S.pg.rotation.y = Math.sin(t * TAU / 12) * .05;
      }, (x, t, w, h, S) => {
        S.pg.updateMatrixWorld();
        const wp = (X, Y, Z) => { S.v.set(X, Y, Z).applyMatrix4(S.pg.matrixWorld).project(S.cam); return [(S.v.x + 1) / 2 * w, (1 - S.v.y) / 2 * h]; };
        x.fillStyle = '#2e2e2c'; x.font = FONT(12); x.textAlign = 'center'; x.textBaseline = 'middle';
        for (let i = 0; i <= 4; i++) { const [nx, ny] = wp(S.sx0 + S.sw * i / 4, S.sy + .3, S.FZ); x.fillText(String(i * 5), nx, ny); }
        const [ax, ay] = wp(S.nx, S.sy + .11, S.FZ), [lx, pw] = lab(x, w, h, tr('색은 바늘에만', 'Color on the needle only'), ax - 20, 10, HI);
        x.strokeStyle = 'rgba(232,164,0,.95)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cl(ax, lx + 8, lx + pw - 8), 33); x.lineTo(ax, ay - 4); x.stroke();
        lab(x, w, h, tr('적지만 더 낫게 (Less, but better)', 'Less, but better'), w / 2, h - 34, {align: 'center'});
      });
    },

    // ---------- j02 louvered light ----------
    j02(el) {
      return g3card(el, G => {
        const S = base(G, {bg: 0xfff1d6, ki: 5.5, kc: 0xffe2b0, box: 6, far: 30, fov: 50, hemi: [0xf2ece2, 0x7a6e62, 1.25]});
        const T = S.T, wm = G.clay(0xe3ddd2, .95), fm = G.clay(0xa59a89, .9), slm = G.clay(0xcdbfa8, .85);
        const B = (w, h, d, m, x, y, z) => { const o = mesh(S, new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
        // room x[-2,2] y[0,3] z[-6,3]; closed except the slatted window in the left wall
        B(4.4, .1, 9.4, fm, 0, -.05, -1.5); B(4.4, .1, 9.4, wm, 0, 3.05, -1.5);
        B(4.4, 3.2, .1, wm, 0, 1.5, -6.05); B(4.4, 3.2, .1, wm, 0, 1.5, 3.05); B(.1, 3.2, 9.4, wm, 2.05, 1.5, -1.5);
        const z0 = -4.4, z1 = -1.6, y0 = .3, y1 = 2.75, n = 7, per = (z1 - z0) / n, op = per * .55, wx = -2.05;
        B(.1, y0, 9.4, wm, wx, y0 / 2, -1.5); B(.1, 3.1 - y1, 9.4, wm, wx, (y1 + 3.1) / 2, -1.5);
        B(.1, y1 - y0, z0 + 6.2, wm, wx, (y0 + y1) / 2, (z0 - 6.2) / 2); B(.1, y1 - y0, 3.2 - z1, wm, wx, (y0 + y1) / 2, (z1 + 3.2) / 2);
        for (let i = 0; i < n; i++) { const a = z0 + i * per + op; B(.14, y1 - y0, per - op, slm, -2.05, (y0 + y1) / 2, a + (per - op) / 2); }
        S.tg = new T.Vector3(-.5, 0, -2.8); S.key.target.position.copy(S.tg);
        S.cam.position.set(.9, 1.55, 2.7); S.cam.lookAt(-.6, .7, -3);
        return S;
      }, (S, t) => {
        const s = io(ping(t, 8)); S.s = s;
        const d = S.v.set(-.95, 1, lerp(-.12, .85, s)).normalize(); // toward the sun
        S.key.position.copy(S.tg).addScaledVector(d, 10);
      }, (x, t, w, h, S) => {
        const m = Math.min(w, h), sx = w - m * .14, sy = m * .12, r = m * .075, ang = lerp(-2.4, -.7, S.s);
        x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(sx, sy + m * .05, r + 10, Math.PI, TAU); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy + m * .05, r, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
        x.fillStyle = '#ffcf6b'; x.shadowColor = '#ffcf6b'; x.shadowBlur = 8; x.beginPath(); x.arc(sx + Math.cos(ang) * r, sy + m * .05 + Math.sin(ang) * r, m * .024, 0, TAU); x.fill(); x.shadowBlur = 0;
        lab(x, w, h, tr('해가 움직이면 → 줄무늬 이동', 'Sun moves → stripes sweep'), 10, h - 34, HI);
      });
    },

    // ---------- j05 spatial depth ----------
    j05(el) {
      return g3card(el, G => {
        const S = base(G, {bg: 0xd3dee6, key: [-10, 15, 4], ki: 2.6, box: 9, far: 60, fov: 40, hemi: [0xe8f0f6, 0x8c8070, 1.0]});
        const T = S.T; S.scene.fog = new T.Fog(0xd3dee6, 14, 125);
        const gr = mesh(S, new T.PlaneGeometry(400, 400), G.clay(0xd8cfbf, 1), null, false); gr.rotation.x = -Math.PI / 2;
        // background mountains (low-poly)
        const mm = G.clay(0x93a5b2, .95); mm.flatShading = true; const r = rng(3);
        for (let i = 0; i < 8; i++) { const hgt = 15 + r() * 12, mt = mesh(S, new T.ConeGeometry(12 + r() * 8, hgt, 7, 1), mm, null, false, false); mt.position.set(-70 + i * 20 + r() * 6, hgt / 2 - .5, -78 - r() * 14); mt.rotation.y = r() * 3; }
        // middle ground colonnade
        const st = G.clay(0xb2a48e, .85), st2 = G.clay(0x9a8d7a, .85);
        const B = (w, h, d, m, x, y, z, p) => { const o = mesh(S, new T.BoxGeometry(w, h, d), m, p); o.position.set(x, y, z); return o; };
        B(10.4, .3, 1.8, st2, 0, .15, -14); B(10.4, .5, 1.5, st2, 0, 3.25, -14);
        const cg = new T.CylinderGeometry(.3, .35, 2.7, 24);
        for (let i = 0; i < 5; i++) { const c = mesh(S, cg, st); c.position.set(-4 + i * 2, 1.65, -14); }
        // foreground dark door frame + plant
        const dk = G.clay(0x26211d, .9);
        B(2.9, 6.5, .5, dk, -2.6, 1.5, -3); B(2.9, 6.5, .5, dk, 2.6, 1.5, -3); B(8, 2.3, .5, dk, 0, 3.65, -3); B(8, 1.6, .5, dk, 0, -.05, -3);
        const lf = G.clay(0x2f3d2a, .8), sg = new T.SphereGeometry(1, 16, 12);
        for (let i = 0; i < 6; i++) { const l = mesh(S, sg, lf); l.scale.set(.16, .065, .09); l.position.set(-1.0 + (i % 2) * .1, .8 + i * .11, -2.6); l.rotation.z = -.6 + i * .25; }
        S.key.target.position.set(0, 0, -12);
        return S;
      }, (S, t) => {
        const c = Math.sin(t * TAU / 8);
        S.cam.position.set(c * .65, 1.6, 0); S.cam.lookAt(0, 1.7, -60);
      }, (x, t, w, h, S) => {
        const [fx, fy] = proj(S, 0, 17, -80, w, h), [mx, my] = proj(S, 1, 2.2, -14, w, h), [nx, ny] = proj(S, -1.15, 2.3, -2.75, w, h);
        lab(x, w, h, tr('원경', 'Far'), fx, fy - 10, {align: 'center', bg: 'rgba(255,255,255,.8)', fg: '#333'});
        lab(x, w, h, tr('중경', 'Middle'), mx, my - 12, {align: 'center', bg: 'rgba(120,100,70,.9)'});
        lab(x, w, h, tr('전경', 'Near'), nx + 6, ny + 6, {bg: 'rgba(0,0,0,.7)'});
      });
    },

    // ---------- j07 stripped-back facade ----------
    j07(el) {
      return g3card(el, G => {
        const S = base(G, {bg: 0xc9d6df, key: [-5, 6, 7], ki: 2.6, box: 6, hemi: [0xeef3f7, 0x8a8070, 1.0]});
        const T = S.T, F = (fx, fy) => [(fx - .5) * 7.15, (.5 - fy) * 5.36];
        const gr = mesh(S, new T.PlaneGeometry(80, 40), G.clay(0xb5ab9b, 1), null, false); gr.rotation.x = -Math.PI / 2; gr.position.y = -2.14;
        const wallM = G.clay(0xece6da, .9), dark = G.clay(0x3d4650, .6), frameM = G.clay(0xd2cbbd, .7);
        const box = (w, h, d, m, x, y, z, p) => { const o = mesh(S, new T.BoxGeometry(w, h, d), m, p); o.position.set(x, y, z); return o; };
        box(5.0, 3.86, .6, wallM, 0, -.21, -.3);
        for (const cx of [.33, .67]) { const [x] = F(cx, 0); box(.79, .75, .04, dark, x, .245, .01); box(.04, .75, .06, frameM, x, .245, .02); box(.79, .04, .06, frameM, x, .245, .02); }
        box(.86, 1.6, .04, dark, 0, -1.34, .01);
        // ornaments: each a group around its own centre
        const r = rng(41), orn = [], om = c => G.clay(c, .8);
        const add = (g, fx, fy, z) => { const [x, y] = F(fx, fy); g.position.set(x, y, z); S.scene.add(g); orn.push({g, x, y, z, dl: r() * .9, sp: (r() - .5) * 3}); return g; };
        const bx = (w, h, d, c) => { const g = new T.Group(); mesh(S, new T.BoxGeometry(w, h, d), om(c), g); return g; };
        const tri = (w, hh, c) => { const s = new T.Shape(); s.moveTo(-w / 2, -hh / 3); s.lineTo(w / 2, -hh / 3); s.lineTo(0, hh * 2 / 3); s.lineTo(-w / 2, -hh / 3); const ge = new T.ExtrudeGeometry(s, {depth: .22, bevelEnabled: false}); ge.translate(0, 0, -.11); const g = new T.Group(); mesh(S, ge, om(c), g); return g; };
        add(bx(5.43, .27, .5, 0xcbbfa8), .5, .155, .1);
        for (let i = 0; i < 14; i++) add(bx(.17, .17, .22, 0xb8ab92), .1725 + i * .05, .1925, .08);
        for (const px of [.15, .81]) { add(bx(.29, 3.32, .2, 0xd6cbb6), px + .02, .55, .1); add(bx(.43, .19, .32, 0xbfb197), px + .02, .2275, .12); }
        for (const cx of [.33, .67]) add(tri(1.07, .32, 0xc4b79f), cx, .36 - .02, .1);
        add(tri(1.22, .32, 0xc4b79f), .5, .56 - .02, .1);
        const cylG = new T.CylinderGeometry(.17, .17, .08, 28); cylG.rotateX(Math.PI / 2); const toG = new T.TorusGeometry(.17, .03, 8, 28);
        for (const cx of [.33, .67]) { const g = new T.Group(); mesh(S, cylG, om(0xb4a68c), g); const tt = mesh(S, toG, om(0x9a8b70), g); tt.position.z = .04; add(g, cx, .68, .06); }
        add(bx(.36, .21, .14, 0xb4a68c), .5, .58, .07);
        for (const cx of [.33, .67]) { const g = new T.Group(), W = .93, H = .86, k = .08, m = om(0xa8987c); [[0, H / 2, W + k, k], [0, -H / 2, W + k, k], [-W / 2, 0, k, H], [W / 2, 0, k, H]].forEach(([a, b, c, d]) => { const o = mesh(S, new T.BoxGeometry(c, d, .1), m, g); o.position.set(a, b, 0); }); add(g, cx, .455, .06); }
        S.orn = orn;
        S.cam.position.set(1.0, .2, 10.5); S.cam.lookAt(0, -.2, 0);
        return S;
      }, (S, t) => {
        const tt = ph(t, 8), back = backOut(seg(tt, 6.2, 7.6));
        S.orn.forEach(o => {
          let s, dy = 0, dz = 0, rot = 0;
          if (tt < 6) { const d = seg(tt, 1.4 + o.dl, 2.4 + o.dl); s = 1 - d * d; dy = d * d * 3.2; dz = d * 1.4; rot = d * o.sp; } else s = back;
          o.g.visible = s > .001;
          o.g.position.set(o.x, o.y - dy, o.z + dz); o.g.rotation.set(rot * .5, 0, rot); o.g.scale.setScalar(Math.max(s, .001));
        });
        S.tt = tt;
      }, (x, t, w, h, S) => {
        const tt = S.tt, a1 = tt < 1.5 ? 1 : tt > 7 ? seg(tt, 7, 7.6) : 0, a2 = seg(tt, 3.2, 3.7) * (1 - seg(tt, 6, 6.4));
        if (a1 > 0) { x.globalAlpha = a1; lab(x, w, h, tr('장식이 많은 입면', 'Ornate facade'), 10, 10); }
        if (a2 > 0) { x.globalAlpha = a2; lab(x, w, h, tr('비장식: 면·비례·창만 남김', 'Ornament-free: wall, ratio, windows'), 10, 10, HI); }
        x.globalAlpha = 1;
      });
    },
  });
})();
