// 3D clay versions of lighting terms. Requires shell helpers (cv, ease) and v2/g3d.js.
(function () {
  // Mount a 3D card: setup once (after G3 loads), update per frame, then overlay 2D labels.
  window.g3card = (el, setup, frame, post) => {
    let stop = null, dead = false;
    const go = () => {
      if (dead) return;
      const S = setup(window.G3);
      stop = cv(el, (x, t, w, h) => { if (window.FT != null) t = window.FT; frame(S, t); G3.draw(x, S.scene, S.cam, w, h); post && post(x, t, w, h, S) });
    };
    if (window.G3) go();
    else if (window.NO3D) return null;
    else {
      el.innerHTML = '<div class="err" style="color:#9aa">3D 불러오는 중…</div>';
      addEventListener('g3-ready', () => { if (dead) return; el.innerHTML = ''; if (window.G3) go(); else if (el.__fb) stop = el.__fb(el) || null }, {once: true});
    }
    return () => { dead = true; stop && stop() };
  };
  // Small rounded label.
  window.pill = (x, txt, px, py, {align = 'left', bg = 'rgba(0,0,0,.55)', fg = '#fff', size = 13} = {}) => {
    x.font = `600 ${size}px Pretendard,"Apple SD Gothic Neo",sans-serif`;
    const tw = x.measureText(txt).width, pw = tw + 16, ph = size + 10;
    const lx = align === 'right' ? px - pw : align === 'center' ? px - pw / 2 : px;
    x.fillStyle = bg; x.beginPath(); x.roundRect(lx, py, pw, ph, ph / 2); x.fill();
    x.fillStyle = fg; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(txt, lx + 8, py + ph / 2 + 1);
  };
  // Top-view mini diagram: subject circle + light dot at azimuth.
  window.lightMap = (x, w, h, az, {label = '광원'} = {}) => {
    const r = Math.min(w, h) * 0.085, fs = Math.max(9, Math.min(12, r * 0.55)) | 0, cx = w - r - 14, cy = h - r - 8 - fs - 12;
    x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.arc(cx, cy, r + 8, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
    x.fillStyle = '#d8c6b4'; x.beginPath(); x.arc(cx, cy, r * 0.28, 0, 7); x.fill();
    x.fillStyle = '#d8c6b4'; x.beginPath(); x.moveTo(cx - 3, cy + r * .26); x.lineTo(cx + 3, cy + r * .26); x.lineTo(cx, cy + r * .42); x.fill();
    const a = az * Math.PI / 180, lx = cx + Math.sin(a) * r, ly = cy + Math.cos(a) * r;
    x.fillStyle = '#ffd88a'; x.shadowColor = '#ffd88a'; x.shadowBlur = 10; x.beginPath(); x.arc(lx, ly, 5, 0, 7); x.fill(); x.shadowBlur = 0;
    x.font = `600 ${fs}px Pretendard,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const lab = trc('카메라'), lw = x.measureText(lab).width + 10, ly2 = cy + r + 8 + fs + 2;
    x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.roundRect(cx - lw / 2, ly2 - fs - 2, lw, fs + 7, 6); x.fill();
    x.fillStyle = 'rgba(255,255,255,.75)'; x.fillText(lab, cx, ly2);
  };

  const TAU = Math.PI * 2;
  // Run an existing 2D animation offscreen and return its canvas + stop fn.
  window.off2d = (draw2d, W = 560, H = 420) => {
    const d = document.createElement('div');
    d.style.cssText = `position:fixed;left:-20000px;top:0;width:${W}px;height:${H}px;pointer-events:none`;
    document.body.appendChild(d);
    const stop = draw2d(d);
    return {canvas: d.querySelector('canvas'), stop: () => { stop && stop(); d.remove(); }};
  };

  // Flat content shown on a physical object (poster board or screen) standing on a clay table.
  window.slab3d = (el, draw2d, {kind = 'board', bg = 0xcfc6bb, sway = 5} = {}) => {
    const src = off2d(draw2d, Math.max(240, el.clientWidth * 0.95 | 0), Math.max(180, el.clientHeight * 0.95 | 0));
    const stop3 = g3card(el, G => {
      const T = G.THREE, scene = new T.Scene();
      scene.background = new T.Color(bg);
      scene.environment = G.envTex; scene.environmentIntensity = 0.25;
      const tex = new T.CanvasTexture(src.canvas);
      tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = G.R.capabilities.getMaxAnisotropy();
      const face = new T.MeshStandardMaterial({map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: kind === 'screen' ? 0.25 : 0.85});
      const body = kind === 'screen' ? new T.MeshStandardMaterial({color: 0x1d1e22, roughness: 0.35, metalness: 0.4}) : G.clay(0xeee6da, 0.8);
      const g = new T.Group(); scene.add(g);
      const bw = 4, bh = 4 * src.canvas.height / src.canvas.width, depth = kind === 'screen' ? 0.14 : 0.06, rim = kind === 'screen' ? 0.12 : 0.0;
      const frame = new T.Mesh(new T.BoxGeometry(bw + rim * 2, bh + rim * 2, depth), body);
      frame.castShadow = frame.receiveShadow = true; g.add(frame);
      const scr = new T.Mesh(new T.PlaneGeometry(bw, bh), face); scr.position.z = depth / 2 + 0.002; g.add(scr);
      if (kind === 'screen') { const st = new T.Mesh(new T.CylinderGeometry(0.5, 0.6, 0.08, 40), body); st.position.y = -bh / 2 - rim - 0.62; st.castShadow = true; g.add(st);
        const neck = new T.Mesh(new T.BoxGeometry(0.3, 0.6, 0.08), body); neck.position.set(0, -bh / 2 - rim - 0.3, -0.05); neck.castShadow = true; g.add(neck); }
      g.position.y = 0.02;
      const floorY = kind === 'screen' ? -bh / 2 - rim - 0.66 : -bh / 2 - 0.02;
      const table = new T.Mesh(new T.PlaneGeometry(40, 40), G.clay(bg, 0.95)); table.rotation.x = -Math.PI / 2; table.position.y = floorY; table.receiveShadow = true; scene.add(table);
      const wall = new T.Mesh(new T.PlaneGeometry(40, 20), G.clay(bg, 1)); wall.position.z = -1.6; wall.receiveShadow = true; scene.add(wall);
      if (kind !== 'screen') g.rotation.x = -0.06;
      const key = new T.DirectionalLight(0xfff4e6, 2.2); key.position.set(-4, 6, 6); key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6}); key.shadow.radius = 6; key.shadow.bias = -0.0005;
      scene.add(key, new T.HemisphereLight(0xffffff, 0x8a7f72, 0.9));
      const cam = new T.PerspectiveCamera(30, 4 / 3, 0.1, 100);
      return {scene, cam, g, tex, kind, bh, floorY};
    }, (S, t) => {
      S.tex.needsUpdate = true;
      const a = Math.sin(t * TAU / 12) * sway * Math.PI / 180;
      S.g.rotation.y = a;
      const asp = S.cam.aspect || 4 / 3, fill = S.kind === 'screen' ? 0.86 : 0.93;
      // distance so the 4-wide face fills `fill` of the frame (fit width or height)
      const vf = Math.tan(15 * Math.PI / 180), need = Math.max(4 / (fill * asp), S.bh / fill) / (2 * vf);
      const cy = S.kind === 'screen' ? -0.12 : 0;
      S.cam.position.set(Math.sin(a) * -0.8, cy + 0.15, need); S.cam.lookAt(0, cy, 0);
    });
    return () => { stop3 && stop3(); src.stop(); };
  };

  const P = 9; // seconds per loop
  const u = t => ((t % P) + P) % P / P;

  window.A3 = {
    a01(el) { // Rembrandt: key light swings from front to side; triangle appears ~45°.
      return g3card(el, G => G.headScene({bg: 0x18171a, fill: 0.05}), (S, t) => {
        const p = u(t); // 0..1
        const seg = p < .25 ? ease.io(p / .25) * 55 : p < .55 ? 55 : p < .75 ? 55 + ease.io((p - .55) / .2) * 35 : 90 - ease.io((p - .75) / .25) * 90;
        S.az = seg; S.aim(seg, 40);
      }, (x, t, w, h, S) => {
        const az = S.az, name = az < 15 ? '플랫 (정면광)' : az < 62 ? '렘브란트 조명' : '스플릿 조명';
        pill(x, name, 12, 12, {bg: az >= 15 && az < 62 ? 'rgba(232,164,0,.9)' : 'rgba(0,0,0,.55)', fg: az >= 15 && az < 62 ? '#111' : '#fff'});
        pill(x, `광원 ${Math.round(az)}°`, w - 12, 12, {align: 'right'});
        lightMap(x, w, h, az);
      });
    },
    a02(el) { // Butterfly: key light in front, rising; nose shadow forms a butterfly under nose.
      return g3card(el, G => G.headScene({bg: 0x1d1b1f, fill: 0.08}), (S, t) => {
        const p = u(t);
        const el_ = p < .4 ? 4 + ease.io(p / .4) * 46 : p < .7 ? 50 : 50 - ease.io((p - .7) / .3) * 46;
        S.el = el_; S.aim(0, el_);
      }, (x, t, w, h, S) => {
        const on = S.el > 35;
        pill(x, on ? '버터플라이 조명' : '정면광', 12, 12, {bg: on ? 'rgba(232,164,0,.9)' : 'rgba(0,0,0,.55)', fg: on ? '#111' : '#fff'});
        pill(x, `광원 높이 ${Math.round(S.el)}°`, w - 12, 12, {align: 'right'});
      });
    },
    a03(el) { // Rim light: front light fades out, back lights outline the head against black.
      return g3card(el, G => {
        const S = G.headScene({bg: 0x050506, fill: 0.0, backdrop: false});
        S.key.intensity = 0;
        const mk = az => { const l = new G.THREE.DirectionalLight(0xdfeaff, 0); const a = az * Math.PI / 180; l.position.set(Math.sin(a) * 5, 2.2, Math.cos(a) * 5); S.scene.add(l); return l; };
        S.rims = [mk(162), mk(-162)];
        S.front = new G.THREE.DirectionalLight(0xfff1e0, 0); S.front.position.set(1.5, 1, 6); S.scene.add(S.front);
        return S;
      }, (S, t) => {
        const p = u(t);
        const rim = p < .2 ? 0 : p < .4 ? ease.io((p - .2) / .2) : p < .85 ? 1 : 1 - ease.io((p - .85) / .15);
        S.rim = rim; S.rims.forEach(l => l.intensity = rim * 4.5);
        S.front.intensity = 0.25 + (1 - rim) * 0.15;
      }, (x, t, w, h, S) => {
        pill(x, S.rim > .5 ? '윤곽 역광 켬' : '역광 없음: 배경에 묻힘', 12, 12, {bg: S.rim > .5 ? 'rgba(232,164,0,.9)' : 'rgba(0,0,0,.55)', fg: S.rim > .5 ? '#111' : '#fff'});
      });
    },
  };
})();
