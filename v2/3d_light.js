// 3D clay versions of light terms: a04–a10, d03, d07, d08. Requires shell helpers (cv, ease), v2/a3d.js and v2/g3d.js.
(function () {
  const TAU = Math.PI * 2;
  const ph = (t, P) => ((t % P) + P) % P / P;
  // 0 → 1 → 0 with holds: off, rise, on, fall, off
  const tog = (t, P) => { const p = ph(t, P); return p < .12 ? 0 : p < .38 ? ease.io((p - .12) / .26) : p < .62 ? 1 : p < .88 ? 1 - ease.io((p - .62) / .26) : 0; };
  const lerp = (a, b, k) => a + (b - a) * k;
  const hi = (x, txt, px, py, on, o = {}) => pill(x, txt, px, py, Object.assign({bg: on ? 'rgba(232,164,0,.9)' : 'rgba(0,0,0,.55)', fg: on ? '#111' : '#fff'}, o));
  const bottom = h => h - 35;
  // Setup is cached per card id so remounting a card (scroll in/out, zoom) does not leak GPU resources.
  const C = {};
  const once = (id, f) => G => C[id] || (C[id] = f(G));
  const canvasTex = (T, w, h, fn, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const tx = new T.CanvasTexture(c); if (srgb) tx.colorSpace = T.SRGBColorSpace; return tx;
  };
  const wallOf = S => S.scene.children.find(o => o.isMesh && o !== S.mesh);

  // ---------- histogram of the rendered card (d07/d08) ----------
  const HC = document.createElement('canvas'); HC.width = 48; HC.height = 36;
  const HX = HC.getContext('2d', {willReadFrequently: true});
  const hist = new WeakMap();
  const histogram = (x, w, h, lowSide) => {
    let H = hist.get(x.canvas);
    if (!H) { H = {n: 0, b: new Float32Array(24)}; hist.set(x.canvas, H); }
    if (H.n++ % 6 === 0) {
      HX.drawImage(x.canvas, 0, 0, 48, 36);
      const d = HX.getImageData(0, 0, 48, 36).data, b = new Float32Array(24);
      for (let i = 0; i < d.length; i += 4) { const L = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 256; b[Math.min(23, L * 24 | 0)]++; }
      let mx = 0; for (let i = 0; i < 24; i++) mx = Math.max(mx, Math.sqrt(b[i]));
      for (let i = 0; i < 24; i++) H.b[i] = Math.sqrt(b[i]) / (mx || 1);
    }
    const pw = Math.max(96, Math.min(180, w * 0.28)), phh = pw * 0.42, px = w - pw - 20, py = 40;
    x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.roundRect(px - 8, py - 26, pw + 16, phh + 52, 10); x.fill();
    x.fillStyle = '#fff'; x.font = '600 12px Pretendard,"Apple SD Gothic Neo",sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('밝기 분포', px, py - 13);
    const bw = pw / 24;
    for (let i = 0; i < 24; i++) { const v = H.b[i] * phh; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(px + i * bw, py + phh - v, bw - 1, v); }
    const g = x.createLinearGradient(px, 0, px + pw, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#fff');
    x.fillStyle = g; x.fillRect(px, py + phh + 3, pw, 5);
    x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '600 12px Pretendard,sans-serif';
    x.fillText('어두움', px, py + phh + 17); x.textAlign = 'right'; x.fillText('밝음', px + pw, py + phh + 17); x.textAlign = 'left';
  };

  // ---------- d07 / d08 portrait key ----------
  const keyCard = (el, id, low) => g3card(el, once(id, G => {
    const T = G.THREE;
    const S = G.headScene({bg: 0x8a8a8c, fill: 0.15});
    S.wall = wallOf(S);
    S.fill = new T.DirectionalLight(0xf4f6ff, 0); S.fill.position.set(-4, 1.5, 4); S.scene.add(S.fill);
    S.rim = new T.DirectionalLight(0xdfe8ff, 0); S.rim.position.set(-4, 2.5, -4); S.scene.add(S.rim);
    S.c0 = new T.Color(0x8a8a8c); S.c1 = new T.Color(low ? 0x0b0b0e : 0xf4f2ee); S.ce = new T.Color(0xf2f0ec);
    return S;
  }), (S, t) => {
    const k = tog(t, 8); S.k = k;
    S.scene.background.lerpColors(S.c0, S.c1, k); S.wall.material.color.copy(S.scene.background);
    if (low) {
      S.aim(lerp(45, 80, k), lerp(35, 22, k)); S.key.intensity = lerp(3.0, 3.6, k);
      S.amb.intensity = lerp(0.35, 0.0, k); S.rim.intensity = 3.2 * k; S.fill.intensity = 0;
      S.wall.material.emissive.setRGB(0, 0, 0);
    } else {
      S.aim(lerp(45, 12, k), lerp(35, 22, k)); S.key.intensity = lerp(3.0, 2.4, k);
      S.amb.intensity = lerp(0.35, 1.7, k); S.fill.intensity = 1.5 * k; S.rim.intensity = 0;
      S.wall.material.emissive.copy(S.ce).multiplyScalar(0.85 * k);
    }
  }, (x, t, w, h, S) => {
    histogram(x, w, h, low);
    hi(x, S.k > .5 ? (low ? '로우키' : '하이키') : '보통 노출', 12, 12, S.k > .5);
    pill(x, low ? (S.k > .5 ? '어둠 속 강한 명암' : '중간 톤 고르게') : (S.k > .5 ? '밝은 배경·옅은 그림자' : '중간 톤 고르게'), 12, bottom(h));
  });

  Object.assign(window.A3, {
    // ---------- a04 Chiaroscuro: even light → one light pool, darkness elsewhere ----------
    a04(el) {
      return g3card(el, once('a04', G => {
        const T = G.THREE, scene = new T.Scene();
        scene.background = new T.Color(0x060505); scene.environment = G.envTex;
        const table = new T.Mesh(new T.BoxGeometry(9, 0.2, 5), G.clay(0x7d6249, 0.8)); table.position.y = -0.1; table.receiveShadow = true;
        const wall = new T.Mesh(new T.PlaneGeometry(14, 8), G.clay(0x5a5047, 0.95)); wall.position.set(0, 3, -1.6); wall.receiveShadow = true;
        const ball = new T.Mesh(new T.SphereGeometry(0.52, 64, 48), G.clay(0xc25b3a, 0.55)); ball.position.set(-0.75, 0.52, 0.15);
        const prof = [new T.Vector2(0, 0), ...new T.SplineCurve([[0.42, 0], [0.46, 0.06], [0.46, 0.72], [0.4, 0.98], [0.24, 1.18], [0.15, 1.34], [0.14, 1.6], [0.175, 1.66], [0.15, 1.7]].map(p => new T.Vector2(p[0], p[1]))).getPoints(60), new T.Vector2(0, 1.7)];
        const bottle = new T.Mesh(new T.LatheGeometry(prof, 64), new T.MeshPhysicalMaterial({color: 0x3f6d5a, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08}));
        bottle.position.set(0.55, 0, -0.45);
        const lemon = new T.Mesh(new T.SphereGeometry(0.22, 40, 30), G.clay(0xd9b44a, 0.5)); lemon.scale.set(1.3, 0.9, 0.95); lemon.position.set(0.05, 0.2, 0.75); lemon.rotation.y = 0.6;
        [ball, bottle, lemon].forEach(m => { m.castShadow = m.receiveShadow = true; });
        scene.add(table, wall, ball, bottle, lemon);
        const spot = new T.SpotLight(0xffe2b8, 0, 0, 0.3, 0.6, 0);
        spot.position.set(-3.6, 4.2, 2.2); spot.target.position.set(-0.2, 0.45, 0);
        spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.02;
        const front = new T.DirectionalLight(0xfff6ec, 0); front.position.set(0.5, 2, 6);
        const amb = new T.HemisphereLight(0xfff4e8, 0x5a4a3a, 0);
        scene.add(spot, spot.target, front, amb);
        const cam = new T.PerspectiveCamera(30, 1, 0.1, 100); cam.position.set(0.25, 1.75, 5.6); cam.lookAt(0, 0.78, 0);
        return {scene, cam, spot, front, amb};
      }), (S, t) => {
        const k = tog(t, 8); S.k = k;
        S.spot.intensity = lerp(0.4, 11, k); S.front.intensity = lerp(1.6, 0, k); S.amb.intensity = lerp(1.5, 0.015, k);
        S.scene.environmentIntensity = lerp(0.9, 0.06, k);
      }, (x, t, w, h, S) => {
        hi(x, S.k < .5 ? '고른 조명: 납작해 보임' : '명암 대조: 입체가 살아남', 12, 12, S.k >= .5);
        pill(x, S.k < .5 ? '사방에서 고른 빛' : '왼쪽 위 광원 하나', w - 12, bottom(h), {align: 'right'});
      });
    },

    // ---------- a05 Tyndall: window light, beams appear as haze/dust fills the room ----------
    a05(el) {
      return g3card(el, once('a05', G => {
        const T = G.THREE, scene = new T.Scene();
        scene.background = new T.Color(0x0e0b08);
        scene.fog = new T.FogExp2(0x2a2119, 0);
        const wm = G.clay(0x4a3d31, 0.95), fm = G.clay(0x5a4634, 0.85);
        const floor = new T.Mesh(new T.PlaneGeometry(16, 11), fm); floor.rotation.x = -Math.PI / 2; floor.position.z = 2.5; floor.receiveShadow = true; scene.add(floor);
        const W = {x0: -1.35, x1: 0.15, y0: 1.55, y1: 3.05}, zW = -3, th = 0.4;
        const box = (x0, x1, y0, y1) => { const m = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, th), wm); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, zW - th / 2); m.castShadow = m.receiveShadow = true; scene.add(m); };
        box(-8, W.x0, -0.5, 6); box(W.x1, 8, -0.5, 6); box(W.x0, W.x1, -0.5, W.y0); box(W.x0, W.x1, W.y1, 6);
        const mx = (W.x0 + W.x1) / 2, my = (W.y0 + W.y1) / 2, mt = 0.05;
        box(mx - mt, mx + mt, W.y0, W.y1); box(W.x0, W.x1, my - mt, my + mt);
        const base_ = new T.Mesh(new T.BoxGeometry(16, 0.14, 0.1), G.clay(0x241c15, 0.9)); base_.position.set(0, 0.07, zW + 0.05); scene.add(base_);
        const side = new T.Mesh(new T.PlaneGeometry(16, 6), wm); side.rotation.y = Math.PI / 2; side.position.set(-4.2, 3, 0); side.receiveShadow = true; scene.add(side);
        const sky = new T.Mesh(new T.PlaneGeometry(5, 5), new T.MeshBasicMaterial({color: 0xfff2d2, toneMapped: false, fog: false})); sky.position.set(-0.6, 2.3, -3.8); scene.add(sky);
        const d = new T.Vector3(0.2, -0.8, 1).normalize();
        const sun = new T.DirectionalLight(0xffe0a8, 7);
        sun.target.position.set(0, 0, 0); sun.position.copy(d).multiplyScalar(-14);
        sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
        const sc = sun.shadow.camera; sc.left = sc.bottom = -6; sc.right = sc.top = 6; sc.near = 1; sc.far = 30; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.008;
        const bounce = new T.PointLight(0xffc890, 2.2, 0, 1.2); bounce.position.set(0.5, 0.6, 0); scene.add(bounce);
        scene.add(sun, sun.target, new T.HemisphereLight(0x6a5844, 0x1a130c, 1.8));
        // volumetric shafts: one prism per pane + a wide soft halo, additive
        const mat = new T.ShaderMaterial({
          uniforms: {uA: {value: 0}, uT: {value: 0}}, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
          vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
          fragmentShader: 'uniform float uA;uniform float uT;varying vec2 vUv;void main(){float e=pow(sin(3.14159*vUv.x),1.3);float f=mix(1.0,0.35,vUv.y);float s=0.82+0.18*sin(vUv.y*14.0-uT+vUv.x*4.0);float a=uA*e*f*s;gl_FragColor=vec4(vec3(1.0,0.85,0.6)*a,a);}'
        });
        const hit = p => p.clone().addScaledVector(d, p.y / -d.y);
        const prism = (x0, x1, y0, y1, a) => {
          const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([px, py]) => new T.Vector3(px, py, zW + 0.01));
          const pos = [], uv = [];
          for (let i = 0; i < 4; i++) {
            const A = c[i], B = c[(i + 1) % 4], A2 = hit(A), B2 = hit(B);
            [[A, 0, 0], [B, 1, 0], [B2, 1, 1], [A, 0, 0], [B2, 1, 1], [A2, 0, 1]].forEach(([p, uu, vv]) => { pos.push(p.x, p.y, p.z); uv.push(uu, vv); });
          }
          const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
          const m = new T.Mesh(g, a < 1 ? mat.clone() : mat); m.userData.a = a; m.renderOrder = 2; scene.add(m); return m;
        };
        const g2 = 0.03, beams = [
          prism(W.x0 + g2, mx - mt - g2, W.y0 + g2, my - mt - g2, 1), prism(mx + mt + g2, W.x1 - g2, W.y0 + g2, my - mt - g2, 1),
          prism(W.x0 + g2, mx - mt - g2, my + mt + g2, W.y1 - g2, 1), prism(mx + mt + g2, W.x1 - g2, my + mt + g2, W.y1 - g2, 1),
          prism(W.x0 - 0.25, W.x1 + 0.25, W.y0 - 0.25, W.y1 + 0.25, 0.35)];
        // dust motes
        const N = 600, base = new Float32Array(N * 4), pa = new Float32Array(N * 3), ca = new Float32Array(N * 3);
        let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < N; i++) { base[i * 4] = -2.2 + rnd() * 4.6; base[i * 4 + 1] = 0.05 + rnd() * 3.4; base[i * 4 + 2] = -2.9 + rnd() * 4.6; base[i * 4 + 3] = rnd() * TAU; }
        const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pa, 3)); pg.setAttribute('color', new T.BufferAttribute(ca, 3));
        const dot = canvasTex(T, 32, 32, (g, w) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
        const pts = new T.Points(pg, new T.PointsMaterial({size: 0.06, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false}));
        pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
        const cam = new T.PerspectiveCamera(46, 1, 0.1, 100); cam.position.set(1.9, 1.45, 4.3); cam.lookAt(-0.45, 1.35, -1.2);
        return {scene, cam, beams, mat, pg, base, N, d, W, zW};
      }), (S, t) => {
        const k = tog(t, 8), p = ph(t, 8), th = p * TAU; S.k = k;
        S.beams.forEach(b => { b.material.uniforms.uA.value = 0.9 * k * b.userData.a; b.material.uniforms.uT.value = th; });
        S.scene.fog.density = 0.035 * k;
        const pa = S.pg.attributes.position.array, ca = S.pg.attributes.color.array, {d, W, zW, base} = S;
        for (let i = 0; i < S.N; i++) {
          const ph0 = base[i * 4 + 3], n = 1 + (i % 2), m = 1 + (i % 3 === 0 ? 1 : 0);
          const X = base[i * 4] + 0.12 * Math.sin(th * n + ph0), Y = base[i * 4 + 1] + 0.18 * Math.sin(th * m + ph0 * 1.7), Z = base[i * 4 + 2] + 0.1 * Math.cos(th * n + ph0 * 0.6);
          pa[i * 3] = X; pa[i * 3 + 1] = Y; pa[i * 3 + 2] = Z;
          const s = (Z - zW) / d.z, qx = X - d.x * s, qy = Y - d.y * s;
          const inB = qx > W.x0 && qx < W.x1 && qy > W.y0 && qy < W.y1;
          const v = (inB ? 1.6 : 0.006) * k * (0.6 + 0.4 * Math.sin(th * 2 + ph0 * 3) ** 2);
          ca[i * 3] = v; ca[i * 3 + 1] = v * 0.88; ca[i * 3 + 2] = v * 0.66;
        }
        S.pg.attributes.position.needsUpdate = true; S.pg.attributes.color.needsUpdate = true;
      }, (x, t, w, h, S) => {
        hi(x, S.k < .5 ? '맑은 공기: 빛줄기 안 보임' : '먼지·안개: 빛줄기가 보임', w - 12, bottom(h), S.k >= .5, {align: 'right'});
      });
    },

    // ---------- a06 Caustics: calm water = even light, ripples = dancing web on the pool floor ----------
    a06(el) {
      return g3card(el, once('a06', G => {
        const T = G.THREE, scene = new T.Scene();
        scene.background = new T.Color(0x1a2226); scene.environment = G.envTex; scene.environmentIntensity = 0.5;
        const tile = canvasTex(T, 512, 512, (g, w) => {
          g.fillStyle = '#b9d3da'; g.fillRect(0, 0, w, w);
          for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 5 === 0 ? '#2f7f99' : '#4c9db5'; g.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); }
        });
        tile.wrapS = tile.wrapT = T.RepeatWrapping; tile.repeat.set(1.5, 1.5); tile.anisotropy = 8;
        const floor = new T.Mesh(new T.PlaneGeometry(4.4, 4.4), new T.MeshStandardMaterial({map: tile, roughness: 0.6})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
        const wm = new T.MeshStandardMaterial({map: tile, roughness: 0.6});
        const wallB = (w, x, z, ry) => { const m = new T.Mesh(new T.BoxGeometry(w, 1.2, 0.2), wm); m.position.set(x, 0.6, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); };
        wallB(4.8, 0, -2.3, 0); wallB(4.8, 0, 2.3, 0); wallB(4.4, -2.3, 0, Math.PI / 2); wallB(4.4, 2.3, 0, Math.PI / 2);
        const deck = G.clay(0xb9aa96, 0.85);
        [[0, -4.1, 12, 3.4], [0, 4.1, 12, 3.4], [-4.1, 0, 3.4, 4.8], [4.1, 0, 3.4, 4.8]].forEach(([x, z, w, d]) => { const m = new T.Mesh(new T.BoxGeometry(w, 0.1, d), deck); m.position.set(x, 1.15, z); m.receiveShadow = true; scene.add(m); });
        // animated caustic light cookie
        const CS = 128, cc = document.createElement('canvas'); cc.width = cc.height = CS;
        const cx = cc.getContext('2d'), img = cx.createImageData(CS, CS);
        const ctex = new T.CanvasTexture(cc); ctex.colorSpace = T.SRGBColorSpace;
        const spot = new T.SpotLight(0xfdfcf4, 11, 0, 0.36, 0.12, 0);
        spot.position.set(0, 9, 0); spot.target.position.set(0, 0, 0); spot.shadow.camera.up.set(0, 0, 1); spot.map = ctex;
        spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005;
        scene.add(spot, spot.target, new T.HemisphereLight(0xcfe8ff, 0x3a4a50, 0.7));
        const day = new T.DirectionalLight(0xffffff, 0.9); day.position.set(2, 6, 4); scene.add(day);
        const wg = new T.PlaneGeometry(4.4, 4.4, 56, 56); wg.rotateX(-Math.PI / 2);
        const w0 = Float32Array.from(wg.attributes.position.array);
        const water = new T.Mesh(wg, new T.MeshPhysicalMaterial({color: 0xd6f2f4, roughness: 0.04, metalness: 0, transmission: 1, ior: 1.33, thickness: 0.4, attenuationColor: 0x7fd0d8, attenuationDistance: 2.5}));
        water.position.y = 0.95; scene.add(water);
        const cam = new T.PerspectiveCamera(38, 1, 0.1, 100); cam.position.set(0, 4.6, 4.3); cam.lookAt(0, 0.1, 0.15);
        return {scene, cam, cx, img, CS, ctex, wg, w0};
      }), (S, t) => {
        const a = tog(t, 8), th = ph(t, 8) * TAU; S.a = a;
        // caustic pattern (periodic in th so the loop is seamless)
        const {CS, img} = S, D = img.data, inten = 0.005, sp = [2, -1, 1, -2];
        for (let y = 0; y < CS; y++) for (let x = 0; x < CS; x++) {
          const px = x / CS * TAU * 1.5 - 250, py = y / CS * TAU * 1.5 - 250;
          let ix = px, iy = py, c = 1;
          for (let n = 0; n < 4; n++) {
            const tt = th * sp[n] + n * 1.7;
            const nx = px + Math.cos(tt - ix) + Math.sin(tt + iy), ny = py + Math.sin(tt - iy) + Math.cos(tt + ix); ix = nx; iy = ny;
            const ax = px / (Math.sin(ix + tt) / inten), ay = py / (Math.cos(iy + tt) / inten);
            c += 1 / Math.sqrt(ax * ax + ay * ay);
          }
          c /= 4; c = 1.17 - Math.pow(c, 1.4);
          const v = Math.min(1.6, Math.pow(Math.abs(c), 5));
          const ux = Math.abs(x / CS - .5), uy = Math.abs(y / CS - .5), msk = Math.min(1, Math.max(0, (0.33 - Math.max(ux, uy)) * 40));
          const L = msk * lerp(0.6, 0.02 + 1.7 * v, a), r = Math.min(255, L * 235), i = (y * CS + x) * 4;
          D[i] = r; D[i + 1] = Math.min(255, L * 252); D[i + 2] = Math.min(255, L * 255); D[i + 3] = 255;
        }
        S.cx.putImageData(img, 0, 0); S.ctex.needsUpdate = true;
        const P = S.wg.attributes.position.array, w0 = S.w0;
        for (let i = 0; i < P.length; i += 3) {
          const X = w0[i], Z = w0[i + 2];
          P[i + 1] = a * 0.035 * (Math.sin(X * 3.1 + th * 2) + Math.sin(Z * 2.7 - th) + 0.6 * Math.sin((X + Z) * 4.3 + th * 3));
        }
        S.wg.attributes.position.needsUpdate = true; S.wg.computeVertexNormals();
      }, (x, t, w, h, S) => {
        hi(x, S.a < .5 ? '잔잔한 수면: 고른 빛' : '물결: 빛이 모여 그물 무늬', 12, bottom(h), S.a >= .5);
      });
    },

    // ---------- a07 Fresnel: camera lowers from top-down to grazing; reflection takes over ----------
    a07(el) {
      return g3card(el, once('a07', G => {
        const T = G.THREE;
        // sky + tree line, used both as visible surroundings and as the reflected environment
        const mkSky = () => {
          const grp = new T.Group();
          const sg = new T.SphereGeometry(45, 48, 24), col = [], p = sg.attributes.position, top = new T.Color(0x3f78c0), hor = new T.Color(0xdcebf4), c = new T.Color();
          for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 45; c.lerpColors(hor, top, Math.pow(Math.max(0, y), 0.55)); if (y < 0) c.set(0x8aa4a8); col.push(c.r, c.g, c.b); }
          sg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
          grp.add(new T.Mesh(sg, new T.MeshBasicMaterial({vertexColors: true, side: T.BackSide})));
          const tm = new T.MeshBasicMaterial({color: 0x2d4a30});
          for (let i = 0; i < 70; i++) { const a = i / 70 * TAU + Math.sin(i * 7.3) * 0.04, r = 34, hh = 2.5 + (Math.sin(i * 3.7) * 0.5 + 0.5) * 3.5; const m = new T.Mesh(new T.SphereGeometry(1, 16, 12), tm); m.scale.set(1.6 + hh * 0.25, hh * 0.75, 1.6 + hh * 0.25); m.position.set(Math.cos(a) * r, hh * 0.3 - 0.4, Math.sin(a) * r); grp.add(m); }
          const sunD = new T.Mesh(new T.SphereGeometry(2.2, 16, 12), new T.MeshBasicMaterial({color: 0xfffbe8})); sunD.position.set(-14, 12, -38); grp.add(sunD);
          return grp;
        };
        if (!C.a07env) { const ss = new T.Scene(); ss.add(mkSky()); const pm = new T.PMREMGenerator(G.R); C.a07env = pm.fromScene(ss, 0, 0.1, 100).texture; pm.dispose(); }
        const scene = new T.Scene(); scene.background = new T.Color(0xdcebf4); scene.environment = C.a07env;
        scene.add(mkSky());
        const bed = new T.Mesh(new T.PlaneGeometry(90, 90), G.clay(0x3f3d2a, 0.95)); bed.rotation.x = -Math.PI / 2; bed.position.y = -0.45; scene.add(bed);
        const N = 900, peb = new T.InstancedMesh(new T.SphereGeometry(1, 18, 12), G.clay(0xffffff, 0.7), N), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();
        let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < N; i++) {
          const s = 0.07 + rnd() * 0.13; e.set(0, rnd() * TAU, 0); q.setFromEuler(e);
          M.compose(new T.Vector3((rnd() - .5) * 9, -0.45, (rnd() - .5) * 9), q, new T.Vector3(s * (1 + rnd() * 0.5), s * 0.55, s)); peb.setMatrixAt(i, M);
          c.setHSL(0.04 + rnd() * 0.1, 0.2 + rnd() * 0.3, 0.16 + rnd() * 0.26); peb.setColorAt(i, c);
        }
        scene.add(peb);
        const water = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.07, metalness: 0, transmission: 1, ior: 1.33, thickness: 0.1, attenuationColor: 0x8fc8b8, attenuationDistance: 4, envMapIntensity: 1.2}));
        water.rotation.x = -Math.PI / 2; scene.add(water);
        const sun = new T.DirectionalLight(0xfff4e0, 1.6); sun.position.set(-3, 8, -4); scene.add(sun, new T.HemisphereLight(0xcfe3f5, 0x4a4630, 0.4));
        const cam = new T.PerspectiveCamera(42, 1, 0.05, 200);
        return {scene, cam};
      }), (S, t) => {
        const s = tog(t, 8); S.s = s;
        const el_ = lerp(84, 6, s), a = el_ * Math.PI / 180, R = 4.2; S.el = el_;
        S.cam.position.set(0, Math.sin(a) * R, Math.cos(a) * R + 0.001); S.cam.lookAt(0, 0, -lerp(0, 2.5, s));
        const th = (90 - el_) * Math.PI / 180; S.R = 0.02 + 0.98 * Math.pow(1 - Math.cos(th), 5);
      }, (x, t, w, h, S) => {
        hi(x, S.s < .5 ? '위에서 봄: 물속이 비침' : '비스듬히 봄: 하늘 반사가 덮음', 12, 12, S.s >= .5);
        pill(x, `반사율 약 ${Math.round(S.R * 100)}%`, w - 12, 12, {align: 'right', bg: S.R > .25 ? 'rgba(232,164,0,.9)' : 'rgba(0,0,0,.55)', fg: S.R > .25 ? '#111' : '#fff'});
        // mini side diagram: water line + eye at viewing angle
        const r = Math.min(w, h) * 0.12, bx = w - r * 2 - 22, by = h - 18, ox = bx + r;
        x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.roundRect(bx - 8, by - r - 18, r * 2 + 16, r + 26, 8); x.fill();
        x.strokeStyle = '#9fd3e6'; x.lineWidth = 2; x.beginPath(); x.moveTo(bx, by - 4); x.lineTo(bx + r * 2, by - 4); x.stroke();
        const a = S.el * Math.PI / 180, ex = ox - Math.cos(a) * r, ey = by - 4 - Math.sin(a) * r;
        x.strokeStyle = '#ffd34d'; x.beginPath(); x.moveTo(ex, ey); x.lineTo(ox, by - 4); x.stroke();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(ex, ey, 4, 0, TAU); x.fill();
        x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '600 12px Pretendard,sans-serif'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText('눈', ex - 7, ey);
        pill(x, `보는 각도 ${Math.round(S.el)}°`, 12, bottom(h));
      });
    },

    // ---------- a08 Soft light: one small hard light → three spread lights with blurry low-res shadow maps (area-light look) ----------
    a08(el) {
      return g3card(el, once('a08', G => {
        const S = G.headScene({bg: 0x8d877f, fill: 0});
        S.wall = wallOf(S); S.wall.position.z = -1.25;
        S.scene.remove(S.amb); S.scene.environment = G.envTex; S.scene.environmentIntensity = 0.12;
        S.ls = [];
        for (let i = 0; i < 3; i++) { const l = S.key.clone(); l.shadow = S.key.shadow.clone(); l.shadow.mapSize.set(160, 160); l.shadow.normalBias = 0.03; l.target = S.key.target; S.scene.add(l); S.ls.push(l); }
        return S;
      }), (S, t) => {
        const s = tog(t, 8); S.s = s;
        const T = G3.THREE, d = 6, sp = lerp(3, 12, s);
        const place = (l, az, e) => { az = T.MathUtils.degToRad(az); e = T.MathUtils.degToRad(e); l.position.set(Math.sin(az) * Math.cos(e) * d, 0.45 + Math.sin(e) * d, Math.cos(az) * Math.cos(e) * d); };
        place(S.key, 38, 28); S.key.target.position.set(0, 0.45, 0);
        S.key.intensity = 3.2 * (1 - s);
        S.ls.forEach((l, i) => { const a = i / 3 * TAU + 0.5; place(l, 38 + Math.cos(a) * sp, 28 + Math.sin(a) * sp * 0.8); l.intensity = 3.2 / 3 * s; });
      }, (x, t, w, h, S) => {
        hi(x, S.s < .5 ? '작은 광원: 딱딱한 그림자 경계' : '큰 광원: 그림자가 부드럽게 번짐', 12, 12, S.s >= .5);
        // light-size indicator
        const m = Math.min(w, h), sz = m * lerp(0.03, 0.16, S.s), cx = w - 14 - m * 0.1, cy = h - 14 - m * 0.1;
        x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.roundRect(cx - m * 0.1 - 6, cy - m * 0.1 - 6, m * 0.2 + 12, m * 0.2 + 12, 8); x.fill();
        x.fillStyle = '#fff8ea'; x.shadowColor = '#fff3d6'; x.shadowBlur = 12; x.beginPath(); x.roundRect(cx - sz / 2, cy - sz * 0.65, sz, sz * 1.3, Math.min(6, sz * 0.2)); x.fill(); x.shadowBlur = 0;
        pill(x, S.s < .5 ? '광원 크기: 작음' : '광원 크기: 큼 (소프트박스)', w - 24 - m * 0.2, bottom(h), {align: 'right'});
      });
    },

    // ---------- a09 Hard light → backlit silhouette ----------
    a09(el) {
      return g3card(el, once('a09', G => {
        const S = G.headScene({bg: 0x8d8579, fill: 0.06});
        S.wall = wallOf(S); S.wall.position.z = -1.25;
        S.key.shadow.radius = 1; S.glow = new G.THREE.Color(0xfff0d6);
        return S;
      }), (S, t) => {
        const p = ph(t, 9);
        const b = p < .42 ? 0 : p < .55 ? ease.io((p - .42) / .13) : p < .9 ? 1 : 1 - ease.io((p - .9) / .1); S.b = b;
        S.aim(30 + 30 * Math.sin(p * TAU * 2), 22);
        S.key.intensity = 3.6 * (1 - b); S.amb.intensity = 0.06 * (1 - b);
        S.wall.material.emissive.copy(S.glow).multiplyScalar(1.6 * b);
        S.scene.background.setRGB(lerp(0.26, 1, b), lerp(0.23, 0.92, b), lerp(0.2, 0.8, b));
      }, (x, t, w, h, S) => {
        hi(x, S.b < .5 ? '작은 광원: 그림자 경계가 칼같이 선명' : '밝은 배경 앞 역광: 실루엣', 12, 12, S.b >= .5);
        pill(x, S.b < .5 ? '하드 라이트' : '실루엣', w - 12, bottom(h), {align: 'right'});
      });
    },

    // ---------- a10 Ambient occlusion: contact darkening on/off (no post-processing) ----------
    a10(el) {
      return g3card(el, once('a10', G => {
        const T = G.THREE, scene = new T.Scene();
        scene.background = new T.Color(0xd6d2cb);
        const wc = 0xdcd7cf, fl = new T.Mesh(new T.PlaneGeometry(14, 14), G.clay(0xcfc9c0, 0.95)); fl.rotation.x = -Math.PI / 2; scene.add(fl);
        const back = new T.Mesh(new T.PlaneGeometry(14, 8), G.clay(wc, 0.95)); back.position.set(0, 4, -2); scene.add(back);
        const left = new T.Mesh(new T.PlaneGeometry(14, 8), G.clay(0xd3cec6, 0.95)); left.rotation.y = Math.PI / 2; left.position.set(-2.6, 4, 0); scene.add(left);
        scene.add(new T.HemisphereLight(0xffffff, 0xb8ab98, 2.2));
        const dl = new T.DirectionalLight(0xffffff, 0.55); dl.position.set(2, 6, 5); scene.add(dl);
        // AO decals (alpha textures), faded in with k
        const blob = canvasTex(T, 128, 128, (g, w) => { g.filter = 'blur(14px)'; g.fillStyle = '#000'; g.fillRect(30, 30, 68, 68); });
        const round = canvasTex(T, 128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 60); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.35, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
        const grad = canvasTex(T, 4, 128, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(.6, 'rgba(0,0,0,.25)'); r.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
        const decals = [];
        const decal = (tex, w, h, pos, rot, op) => {
          const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: 0xffffff, map: tex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2}));
          m.position.set(...pos); m.rotation.set(...rot); m.userData.op = op; m.renderOrder = 1; scene.add(m); decals.push(m); return m;
        };
        const F = [-Math.PI / 2, 0, 0];
        // wall/floor seams and corner
        decal(grad, 14, 0.9, [0, 0.003, -1.55], [-Math.PI / 2, 0, Math.PI], 0.55);
        decal(grad, 0.9, 14, [-2.15, 0.003, 0], [-Math.PI / 2, 0, -Math.PI / 2], 0.5);
        decal(grad, 14, 0.9, [0, 0.45, -1.997], [0, 0, Math.PI], 0.45);
        decal(grad, 14, 0.9, [-2.597, 0.45, 0], [0, Math.PI / 2, Math.PI], 0.45);
        decal(grad, 0.8, 8, [-2.2, 4, -1.997], [0, 0, -Math.PI / 2], 0.4);
        decal(grad, 0.8, 8, [-2.597, 4, -1.6], [0, Math.PI / 2, Math.PI / 2], 0.4);
        // blocks with vertex-colour AO near contacts
        const objs = [];
        const block = (geo, pos, ry, aoFn) => {
          const m = new T.Mesh(geo, new T.MeshStandardMaterial({color: 0xece8e1, roughness: 0.85, vertexColors: true}));
          m.position.set(...pos); m.rotation.y = ry; m.updateMatrixWorld(); scene.add(m);
          const p = geo.attributes.position, ao = new Float32Array(p.count), v = new T.Vector3();
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); ao[i] = aoFn(v); }
          geo.setAttribute('color', new T.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
          objs.push({geo, ao});
        };
        const near = (dd, r, s) => 1 - s * Math.exp(-Math.max(0, dd) / r);
        block(new T.BoxGeometry(1.2, 1.2, 1.2, 1, 8, 1), [-0.6, 0.6, -0.5], 0.25, v => near(v.y, 0.16, 0.6));
        block(new T.BoxGeometry(0.6, 0.6, 0.6, 1, 6, 1), [-0.55, 1.5, -0.5], 0.85, v => near(v.y - 1.2, 0.12, 0.6));
        block(new T.BoxGeometry(0.7, 1.7, 0.7, 1, 10, 1), [1.25, 0.85, -1.62], -0.1, v => near(v.y, 0.16, 0.6) * near(v.z + 2, 0.2, 0.55));
        block(new T.SphereGeometry(0.42, 48, 32), [0.7, 0.42, 0.75], 0, v => near(v.y, 0.14, 0.7));
        // contact decals under / against blocks
        decal(blob, 2.2, 2.2, [-0.6, 0.004, -0.5], [-Math.PI / 2, 0, 0.25], 0.85);
        decal(blob, 1.1, 1.1, [-0.55, 1.203, -0.5], [-Math.PI / 2, 0, 0.85], 0.8);
        decal(blob, 1.3, 1.3, [1.25, 0.004, -1.62], [-Math.PI / 2, 0, -0.1], 0.85);
        decal(blob, 1.15, 2.0, [1.25, 0.7, -1.996], [0, 0, 0], 0.5);
        decal(round, 1.2, 1.2, [0.7, 0.004, 0.75], F, 0.9);
        const cam = new T.PerspectiveCamera(34, 1, 0.1, 100); cam.position.set(3.4, 3.1, 5.2); cam.lookAt(0.05, 0.6, -0.5);
        return {scene, cam, decals, objs};
      }), (S, t) => {
        const k = tog(t, 7); S.k = k;
        S.decals.forEach(d => d.material.opacity = d.userData.op * k);
        S.objs.forEach(({geo, ao}) => { const c = geo.attributes.color.array; for (let i = 0; i < ao.length; i++) { const v = 1 - k * (1 - ao[i]); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } geo.attributes.color.needsUpdate = true; });
      }, (x, t, w, h, S) => {
        hi(x, S.k < .5 ? 'AO 끔: 물체가 떠 보임' : 'AO 켬: 닿는 곳이 어두워짐', 12, 12, S.k >= .5);
      });
    },

    // ---------- d03 Hue shifting: grey shadows vs warm light + cool shadows ----------
    d03(el) {
      return g3card(el, once('d03', G => {
        const T = G.THREE;
        const mk = (x) => { const S = G.headScene({bg: 0x3c3c40, fill: 0}); S.mesh.position.x = x; S.amb.intensity = 0; return S; };
        const A = mk(-0.95), B = mk(0.95);
        A.key.color.set(0xffffff); A.fill = new T.HemisphereLight(0xffffff, 0x202020, 0.45); A.scene.add(A.fill);
        B.key.color.set(0xffc978); B.fill = new T.HemisphereLight(0x7a6cff, 0x2a1c55, 0.85); B.scene.add(B.fill);
        B.cool = new T.DirectionalLight(0x6f72ff, 0.9); B.cool.position.set(-5, 1, 3); B.scene.add(B.cool);
        const cam = new T.PerspectiveCamera(20, 1, 0.1, 100); cam.position.set(0, 0.45, 8.6); cam.lookAt(0, 0.3, 0);
        const aimAt = (S, az, el, cx) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; S.key.position.set(cx + Math.sin(a) * Math.cos(e) * 6, 0.45 + Math.sin(e) * 6, Math.cos(a) * Math.cos(e) * 6); S.key.target.position.set(cx, 0.45, 0); };
        return {scene: A.scene, cam, A, B, aimAt};
      }), (S, t) => {
        const az = 40 + 18 * Math.sin(ph(t, 8) * TAU);
        S.aimAt(S.A, az, 30, -0.95); S.aimAt(S.B, az, 30, 0.95); S.A.key.intensity = 3.0; S.B.key.intensity = 3.2;
      }, (x, t, w, h, S) => {
        x.save(); x.beginPath(); x.rect(w / 2, 0, w / 2, h); x.clip(); G3.draw(x, S.B.scene, S.cam, w, h); x.restore();
        x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(w / 2 - 1, 0, 2, h);
        const chips = (cx, c1, c2) => { [[c1, -9], [c2, 9]].forEach(([c, dx]) => { x.fillStyle = c; x.beginPath(); x.arc(cx + dx, h - 50, 6, 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1; x.stroke(); }); };
        pill(x, '검정만 섞음', w * 0.25, bottom(h), {align: 'center'});
        hi(x, '색상 편이', w * 0.75, bottom(h), true, {align: 'center'});
        chips(w * 0.25, '#f3efe9', '#3a3836'); chips(w * 0.75, '#ffd58a', '#5a4ab0');
        pill(x, '빛 · 그림자 색', w / 2, 12, {align: 'center'});
      });
    },

    d07(el) { return keyCard(el, 'd07', false); },
    d08(el) { return keyCard(el, 'd08', true); },
  });
})();
