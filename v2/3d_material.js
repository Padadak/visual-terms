// 3D product-studio versions of CMF material terms (b01–b10). Requires shell helpers (cv, ease), v2/g3d.js, v2/a3d.js.
(function () {
  const PI = Math.PI, TAU = PI * 2;
  const u = (t, P) => ((t % P) + P) % P / P;
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const io = k => ease.io(cl(k));
  const GOLD = 'rgba(232,164,0,.9)';
  const hot = (x, txt, px, py, on, o = {}) => pill(x, txt, px, py, Object.assign({bg: on ? GOLD : 'rgba(0,0,0,.55)', fg: on ? '#111' : '#fff'}, o));

  // ---------- shared studio ----------
  function studio(G, o = {}) {
    const T = G.THREE, scene = new T.Scene();
    const bg = new T.Color(o.bg ?? 0x1e2025);
    scene.background = bg;
    scene.environment = G.envTex;
    scene.environmentIntensity = o.env ?? 1;
    if (o.fog !== false) scene.fog = new T.Fog(bg, o.fogN ?? 8, o.fogF ?? 16);
    let floor = null;
    if (o.floor !== false) {
      floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({color: o.floorC ?? o.bg ?? 0x1e2025, roughness: 0.92, metalness: 0}));
      floor.rotation.x = -PI / 2; floor.position.y = o.floorY ?? -1; floor.receiveShadow = true; scene.add(floor);
    }
    const key = new T.DirectionalLight(o.keyC ?? 0xffffff, o.key ?? 1.6);
    key.position.set(...(o.keyP ?? [2.5, 5, 3]));
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera; sc.left = sc.bottom = -3.5; sc.right = sc.top = 3.5; sc.near = 0.5; sc.far = 25;
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
    scene.add(key, key.target);
    const cam = new T.PerspectiveCamera(o.fov ?? 30, 4 / 3, 0.1, 80);
    cam.position.set(...(o.cam ?? [0, 1.2, 5])); cam.lookAt(...(o.look ?? [0, 0, 0]));
    return {T, scene, key, cam, floor, v: new T.Vector3()};
  }
  // project world point to card pixels (call in post; cam aspect already set by draw)
  const sp = (S, x, y, z, w, h) => { S.v.set(x, y, z).project(S.cam); return [(S.v.x + 1) / 2 * w, (1 - S.v.y) / 2 * h]; };

  function rrShape(T, w, h, r) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, PI / 2, PI);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, PI * 1.5);
    return s;
  }
  // rounded slab centred at origin, faces ±z; b = bevel (segs=1 → flat 45° chamfer)
  function slabGeo(T, w, h, d, r, b, segs = 3, curve = 16) {
    const g = new T.ExtrudeGeometry(rrShape(T, w - 2 * b, h - 2 * b, Math.max(0.002, r - b)),
      {depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: segs, curveSegments: curve});
    g.translate(0, 0, -(d - 2 * b) / 2);
    return g;
  }
  // re-sort a non-indexed geometry's triangles into material groups by face normal
  function regroup(T, g, cls, n) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const buckets = Array.from({length: n}, () => []);
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
      const nn = b.sub(a).cross(c.sub(a)).normalize();
      buckets[cls(nn)].push(i);
    }
    const out = new T.BufferGeometry(), tot = P.count;
    const pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), uv = new Float32Array(tot * 2);
    let k = 0, start = 0;
    buckets.forEach((list, m) => {
      for (const i of list) for (let j = 0; j < 3; j++) {
        const s = i + j;
        pos.set([P.getX(s), P.getY(s), P.getZ(s)], k * 3); nor.set([N.getX(s), N.getY(s), N.getZ(s)], k * 3);
        if (U) uv.set([U.getX(s), U.getY(s)], k * 2);
        k++;
      }
      out.addGroup(start * 3, list.length * 3, m); start += list.length;
    });
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return out;
  }
  // chamfered slab: material 0 = faces, 1 = walls, 2 = chamfer
  const chamferSlab = (T, w, h, d, r, b) => regroup(T, slabGeo(T, w, h, d, r, b, 1, 20), nn => Math.abs(nn.z) > 0.95 ? 0 : Math.abs(nn.z) < 0.08 ? 1 : 2, 3);

  function canvasTex(T, n, paint, rep = 1) {
    const c = document.createElement('canvas'); c.width = c.height = n;
    paint(c.getContext('2d'), n);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep);
    return t;
  }
  // fine random normal map (bead-blast / sand grain)
  const grainNormal = (T, amp, rep) => canvasTex(T, 256, (p, n) => {
    const d = p.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      d.data[i * 4] = 128 + (Math.random() - 0.5) * amp; d.data[i * 4 + 1] = 128 + (Math.random() - 0.5) * amp;
      d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = 255;
    }
    p.putImageData(d, 0, 0);
  }, rep);

  window.A3 = window.A3 || {};
  Object.assign(window.A3, {
    // ---------- b01 anodized aluminium (bead-blasted) ----------
    b01(el) {
      const P = 9, names = ['실버', '스페이스 그레이', '블루'];
      return g3card(el, G => {
        const S = studio(G, {bg: 0x23262b, floorY: -0.95, cam: [0, 1.05, 5.2], look: [0, -0.05, 0], keyP: [2, 5, 2.5], key: 1.1, env: 0.75});
        const T = S.T;
        S.cols = [0xc8ccd1, 0x5f6369, 0x3f6696].map(c => new T.Color(c));
        S.body = new T.MeshPhysicalMaterial({color: S.cols[0], metalness: 1, roughness: 0.4, normalMap: grainNormal(T, 26, 6), normalScale: new T.Vector2(0.25, 0.25)});
        S.edge = new T.MeshPhysicalMaterial({color: S.cols[0], metalness: 1, roughness: 0.12});
        const slab = new T.Mesh(chamferSlab(T, 2.1, 1.4, 0.09, 0.09, 0.018), [S.body, S.body, S.edge]);
        slab.castShadow = true;
        S.slab = slab; S.scene.add(slab);
        return S;
      }, (S, t) => {
        const p = u(t, P), seg = p * 3, i = Math.floor(seg) % 3, f = io((seg - Math.floor(seg) - 0.72) / 0.28);
        S.ci = f > 0.5 ? (i + 1) % 3 : i;
        S.body.color.lerpColors(S.cols[i], S.cols[(i + 1) % 3], f); S.edge.color.copy(S.body.color);
        const a = p * TAU;
        S.slab.rotation.set(-0.55 + 0.32 * Math.sin(a * 2), 0.5 * Math.sin(a), 0.06 * Math.sin(a * 3));
      }, (x, t, w, h, S) => {
        hot(x, '비드 블라스트 + 양극산화: 은은한 무광 금속', 12, 12, false);
        hot(x, names[S.ci], w - 12, 12, true, {align: 'right'});
        if (w >= 420) pill(x, '색이 바뀌어도 금속 결은 그대로', 12, h - 35, {bg: 'rgba(0,0,0,.45)', size: 12});
      });
    },

    // ---------- b02 hairline / anisotropic ----------
    b02(el) {
      const P = 8;
      return g3card(el, G => {
        const S = studio(G, {bg: 0x1b1d21, floorY: -1.1, cam: [0, 0.25, 5.4], look: [0, 0.05, 0], key: 0.5, env: 0.7});
        const T = S.T;
        const hair = canvasTex(T, 512, (p, n) => {
          p.fillStyle = '#808080'; p.fillRect(0, 0, n, n);
          for (let i = 0; i < 2200; i++) {
            const y = Math.random() * n, v = Math.floor(70 + Math.random() * 120);
            p.strokeStyle = `rgba(${v},${v},${v},.5)`; p.lineWidth = 0.5 + Math.random() * 0.9;
            const x0 = Math.random() * n, L = 80 + Math.random() * 400;
            p.beginPath(); p.moveTo(x0 - L, y); p.lineTo(x0 + L, y); p.stroke();
            p.beginPath(); p.moveTo(x0 - L + n, y); p.lineTo(x0 + L + n, y); p.stroke();
            p.beginPath(); p.moveTo(x0 - L - n, y); p.lineTo(x0 + L - n, y); p.stroke();
          }
        }, 0.9);
        const geo = slabGeo(T, 1.45, 1.75, 0.07, 0.1, 0.02, 3);
        const mirror = new T.MeshPhysicalMaterial({color: 0xd4d7db, metalness: 1, roughness: 0.06});
        const brushed = new T.MeshPhysicalMaterial({color: 0xd4d7db, metalness: 1, roughness: 0.2, anisotropy: 0.85, anisotropyRotation: PI / 2,
          bumpMap: hair, bumpScale: 0.6, roughnessMap: hair});
        S.plates = [mirror, brushed].map((m, k) => {
          const me = new T.Mesh(geo, m); me.position.set(k ? 0.85 : -0.85, 0, 0); me.castShadow = true; S.scene.add(me); return me;
        });
        S.lamp = new T.PointLight(0xfff4e2, 9, 0, 2); S.scene.add(S.lamp);
        S.bulb = new T.Mesh(new T.SphereGeometry(0.05, 16, 12), new T.MeshBasicMaterial({color: 0xfff4e2})); S.scene.add(S.bulb);
        return S;
      }, (S, t) => {
        const a = u(t, P) * TAU, lx = 1.9 * Math.sin(a);
        S.lamp.position.set(lx, 0.35, 1.6); S.bulb.position.copy(S.lamp.position);
        const tilt = 0.12 * Math.sin(a * 2);
        S.plates.forEach((m, k) => { m.rotation.set(-0.08, (k ? -0.12 : 0.12) + tilt, 0); });
      }, (x, t, w, h, S) => {
        const [ax] = sp(S, -0.85, -0.95, 0, w, h), [bx, by] = sp(S, 0.85, -0.95, 0, w, h);
        hot(x, w < 480 ? '거울 연마' : '거울 연마: 둥근 점 반사', ax, by + 4, false, {align: 'center', size: 12});
        hot(x, w < 480 ? '헤어라인' : '헤어라인: 결과 수직으로 늘어난 띠', bx, by + 4, true, {align: 'center', size: 12});
        pill(x, '결 방향 ↔', w - 12, 12, {align: 'right', size: 12});
      });
    },

    // ---------- b03 diamond-cut chamfer ----------
    b03(el) {
      const P = 8;
      return g3card(el, G => {
        const S = studio(G, {bg: 0x15171a, floorY: -1.05, cam: [0, 0.15, 5], look: [0, 0, 0], key: 0.9, keyP: [-2, 4, 3], env: 0.55});
        const T = S.T;
        const matte = new T.MeshPhysicalMaterial({color: 0x33373e, metalness: 1, roughness: 0.5, normalMap: grainNormal(T, 30, 5), normalScale: new T.Vector2(0.3, 0.3)});
        S.cham = new T.MeshPhysicalMaterial({color: 0xf2f4f7, metalness: 1, roughness: 0.06});
        const body = new T.Mesh(chamferSlab(T, 0.95, 1.8, 0.26, 0.16, 0.045), [matte, matte, S.cham]);
        body.castShadow = true; S.body = body; S.scene.add(body);
        // narrow strip light at the side: chamfer catches it at the right angle
        S.strip = new T.DirectionalLight(0xffffff, 0); S.strip.position.set(4, 0.5, 1.2); S.scene.add(S.strip);
        S.stripV = new T.Mesh(new T.BoxGeometry(0.04, 3, 0.04), new T.MeshBasicMaterial({color: 0xffffff})); S.stripV.position.set(3.2, 0, -2); S.scene.add(S.stripV);
        S.nrm = new T.Vector3(); S.hv = new T.Vector3();
        return S;
      }, (S, t) => {
        const a = u(t, P) * TAU, ry = 0.95 * Math.sin(a);
        S.body.rotation.set(0.08, ry, 0.05 * Math.sin(a * 2));
        S.strip.intensity = 6;
        // glint strength: how close a long-edge chamfer normal is to the half-vector of strip light & camera
        const best = [-1, 1].reduce((m, sd) => {
          S.nrm.set(sd * 0.7071, 0, 0.7071).applyAxisAngle(S.v.set(0, 1, 0), ry);
          S.hv.copy(S.strip.position).normalize().add(S.v.copy(S.cam.position).normalize()).normalize();
          return Math.max(m, S.nrm.dot(S.hv));
        }, 0);
        S.glint = best;
      }, (x, t, w, h, S) => {
        const on = S.glint > 0.985;
        hot(x, on ? '각도가 맞는 순간: 모서리 빛줄' : '무광 몸체 + 광택 모따기 면', 12, 12, on);
        pill(x, `회전 ${Math.round(S.body.rotation.y * 57.3)}°`, w - 12, 12, {align: 'right'});
      });
    },

    // ---------- b04 sandblast vs polished ----------
    b04(el) {
      const P = 8;
      return g3card(el, G => {
        const S = studio(G, {bg: 0xc9cacd, floorC: 0xbfc0c3, floorY: -0.62, cam: [0, 0.55, 5], look: [0, -0.05, 0], key: 1.4, keyP: [-2, 5, 3], fogN: 9, fogF: 20});
        const T = S.T;
        const geo = new T.SphereGeometry(0.6, 96, 64);
        const pol = new T.MeshPhysicalMaterial({color: 0xd9dce0, metalness: 1, roughness: 0.03});
        const sand = new T.MeshPhysicalMaterial({color: 0xc6c9ce, metalness: 1, roughness: 0.52, normalMap: grainNormal(T, 90, 7), normalScale: new T.Vector2(0.5, 0.5)});
        S.balls = [pol, sand].map((m, k) => { const me = new T.Mesh(geo, m); me.position.set(k ? 0.8 : -0.8, 0, 0); me.castShadow = true; S.scene.add(me); return me; });
        S.lamp = new T.PointLight(0xffffff, 14, 0, 2); S.scene.add(S.lamp);
        return S;
      }, (S, t) => {
        const a = u(t, P) * TAU;
        S.lamp.position.set(2.2 * Math.sin(a), 1.4 + 0.5 * Math.cos(a), 1.6 + 0.6 * Math.cos(a));
        S.balls.forEach(b => { b.rotation.y = a; });
      }, (x, t, w, h, S) => {
        const [ax, ay] = sp(S, -0.8, -0.62, 0.6, w, h), [bx] = sp(S, 0.8, -0.62, 0.6, w, h);
        hot(x, w < 480 ? '연마 유광' : '연마 유광: 작고 날카로운 반사', ax, Math.min(ay + 4, h - 30), false, {align: 'center', size: 12});
        hot(x, w < 480 ? '샌드블라스트' : '샌드블라스트: 넓게 흩어진 광택', bx, Math.min(ay + 4, h - 30), true, {align: 'center', size: 12});
      });
    },

    // ---------- b05 PVD coating ----------
    b05(el) {
      const P = 9, N = 260;
      return g3card(el, G => {
        const S = studio(G, {bg: 0x14161a, floorY: -0.85, cam: [0, 0.6, 5], look: [0, 0.1, 0], key: 1.2, env: 1.1});
        const T = S.T;
        S.C = {steel: new T.Color(0xb7bbc1), gold: new T.Color(0xe0b54e), gun: new T.Color(0x52555b), rose: new T.Color(0xe0a48e)};
        S.m = new T.MeshPhysicalMaterial({color: S.C.steel, metalness: 1, roughness: 0.07, iridescence: 0.18, iridescenceIOR: 1.6, iridescenceThicknessRange: [250, 420]});
        const g = new T.Group();
        const ring = new T.Mesh(new T.TorusGeometry(0.5, 0.15, 32, 96), S.m); ring.castShadow = true;
        const bar = new T.Mesh(new T.CapsuleGeometry(0.13, 1.4, 12, 32), S.m); bar.rotation.z = PI / 2; bar.position.set(0, -0.55, 0.35); bar.castShadow = true;
        g.add(ring, bar); S.g = g; S.scene.add(g);
        // target + vapour
        S.target = new T.Mesh(new T.BoxGeometry(2.4, 0.08, 0.9), new T.MeshPhysicalMaterial({color: 0xc9a24a, metalness: 1, roughness: 0.35}));
        S.target.position.set(0, 1.45, 0); S.scene.add(S.target);
        S.glow = new T.Mesh(new T.PlaneGeometry(2.4, 0.35), new T.MeshBasicMaterial({color: 0x9a7cff, transparent: true, opacity: 0, depthWrite: false}));
        S.glow.position.set(0, 1.25, 0.46); S.scene.add(S.glow);
        S.seed = Array.from({length: N}, () => [Math.random() * 2.2 - 1.1, Math.random(), Math.random() * 0.8 - 0.4, 0.7 + Math.random() * 0.6]);
        S.pg = new T.BufferGeometry(); S.pg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3));
        S.pm = new T.PointsMaterial({color: 0xffd98a, size: 0.035, transparent: true, opacity: 0, depthWrite: false});
        S.pts = new T.Points(S.pg, S.pm); S.scene.add(S.pts);
        return S;
      }, (S, t) => {
        const p = u(t, P), C = S.C, col = S.m.color;
        // 0–.36 deposit steel→gold, .36–.55 gold, .55–.68 gunmetal, .72–.86 rose gold, .9–1 back to steel
        if (p < 0.36) col.lerpColors(C.steel, C.gold, io((p - 0.06) / 0.28));
        else if (p < 0.55) col.copy(C.gold);
        else if (p < 0.72) col.lerpColors(C.gold, C.gun, io((p - 0.55) / 0.06));
        else if (p < 0.9) col.lerpColors(C.gun, C.rose, io((p - 0.72) / 0.06));
        else col.lerpColors(C.rose, C.steel, io((p - 0.9) / 0.08));
        S.p = p;
        const plasma = p < 0.04 ? p / 0.04 : p < 0.32 ? 1 : cl(1 - (p - 0.32) / 0.05);
        S.glow.material.opacity = 0.28 * plasma; S.pm.opacity = 0.9 * plasma; S.target.visible = plasma > 0.01 || p < 0.05;
        const A = S.pg.attributes.position.array;
        S.seed.forEach((s, i) => {
          const f = (p * 7 * s[3] + s[1]) % 1;
          A[i * 3] = s[0] * (1 - f * 0.45); A[i * 3 + 1] = 1.35 - f * 1.6; A[i * 3 + 2] = s[2];
        });
        S.pg.attributes.position.needsUpdate = true;
        S.g.rotation.set(0.15, p * TAU, 0);
      }, (x, t, w, h, S) => {
        const q = S.p, lab = q < 0.3 ? '진공 속 금속 증기 증착 중' : q < 0.58 ? 'PVD 골드 (질화티타늄)' : q < 0.75 ? 'PVD 건메탈' : q < 0.93 ? 'PVD 로즈골드' : '스틸 바탕(코팅 전)';
        S.phase = q < 0.3 ? 0 : q < 0.93 ? 1 : 4;
        hot(x, lab, 12, 12, S.phase > 0 && S.phase < 4);
        if (w >= 420) pill(x, '수 μm 코팅: 바탕이 거울이면 거울 그대로', 12, h - 35, {size: 12});
      });
    },

    // ---------- b06 ceramic glaze ----------
    b06(el) {
      const P = 8;
      return g3card(el, G => {
        const S = studio(G, {bg: 0xe8ded0, floorC: 0xdcd0bf, floorY: -1, cam: [0, 0.55, 5.4], look: [0, -0.05, 0], key: 1.8, keyP: [-3, 4.5, 3], keyC: 0xfff2e2, fogN: 9, fogF: 22});
        const T = S.T;
        const pr = [[0.001, -1], [0.38, -1], [0.44, -0.97], [0.55, -0.8], [0.68, -0.45], [0.72, -0.15], [0.66, 0.15], [0.48, 0.42], [0.3, 0.6], [0.26, 0.78], [0.3, 0.92], [0.33, 0.97], [0.31, 0.99], [0.25, 0.95], [0.22, 0.6]];
        const curve = new T.SplineCurve(pr.map(p => new T.Vector2(p[0], p[1])));
        const geo = new T.LatheGeometry(curve.getPoints(120).map(p => new T.Vector2(Math.max(0.001, p.x), p.y)), 96);
        geo.computeVertexNormals();
        const n = geo.attributes.position.count;
        geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
        S.vgeo = geo;
        S.bis = new T.Color(0xe4d8c6); S.gl = new T.Color(0x2d6474);
        S.m = new T.MeshPhysicalMaterial({color: S.bis, roughness: 0.95, metalness: 0, clearcoat: 0, clearcoatRoughness: 0.03, vertexColors: true, normalMap: grainNormal(T, 60, 4), normalScale: new T.Vector2(0.4, 0.4)});
        S.vase = new T.Mesh(geo, S.m); S.vase.castShadow = true; S.scene.add(S.vase);
        // small cup
        const cup = new T.LatheGeometry([[0.001, -1], [0.26, -1], [0.3, -0.95], [0.33, -0.6], [0.34, -0.5], [0.31, -0.5], [0.3, -0.6], [0.27, -0.93], [0.001, -0.93]].map(p => new T.Vector2(p[0], p[1])), 64);
        cup.setAttribute('color', new T.BufferAttribute(new Float32Array(cup.attributes.position.count * 3).fill(1), 3));
        S.cup = new T.Mesh(cup, S.m); S.cup.position.set(1.05, 0, 0.35); S.cup.castShadow = true; S.scene.add(S.cup);
        S.vase.position.x = -0.25;
        return S;
      }, (S, t) => {
        const p = u(t, P), k = p < 0.2 ? 0 : p < 0.42 ? io((p - 0.2) / 0.22) : p < 0.85 ? 1 : 1 - io((p - 0.85) / 0.15);
        S.k = k;
        S.m.color.lerpColors(S.bis, S.gl, k);
        S.m.roughness = 0.95 - 0.5 * k; S.m.clearcoat = k; S.m.normalScale.set(0.4 * (1 - k), 0.4 * (1 - k));
        // glaze pools darker at the foot and breaks lighter at the rim
        const Pp = S.vgeo.attributes.position, C = S.vgeo.attributes.color;
        for (let i = 0; i < Pp.count; i++) {
          const y = Pp.getY(i), pool = cl((-0.55 - y) / 0.45), rim = cl((y - 0.75) / 0.25);
          const f = 1 - k * 0.45 * pool + k * 0.6 * rim;
          C.setXYZ(i, f, f, f);
        }
        C.needsUpdate = true;
        S.vase.rotation.y = p * TAU; S.cup.rotation.y = -p * TAU;
      }, (x, t, w, h, S) => {
        const on = S.k > 0.5;
        hot(x, on ? '유약 후: 유리질 막 위 또렷한 반사' : '초벌(유약 전): 분필 같은 무광', 12, 12, on);
        if (w >= 420) pill(x, '유약: 바닥에 고이면 짙고, 입구에서 옅음', 12, h - 35, {size: 12});
      });
    },

    // ---------- b07 fluted glass ----------
    b07(el) {
      const P = 8;
      return g3card(el, G => {
        const S = studio(G, {bg: 0xeadcc4, floor: false, fog: false, cam: [0, 0, 5.2], look: [0, 0, 0], key: 1.4, keyP: [1.5, 3, 4]});
        const T = S.T;
        // back scene
        const wall = new T.Mesh(new T.PlaneGeometry(14, 10), new T.MeshStandardMaterial({color: 0xe9d7b6, roughness: 1})); wall.position.z = -2.6; wall.receiveShadow = true; S.scene.add(wall);
        const pole = new T.Mesh(new T.BoxGeometry(0.16, 6, 0.1), new T.MeshStandardMaterial({color: 0xfff6dd, roughness: 0.6, emissive: 0xfff3d0, emissiveIntensity: 0.4})); pole.position.set(-1.9, 0, -2.4); S.scene.add(pole);
        const plant = new T.Mesh(new T.SphereGeometry(0.42, 32, 20), new T.MeshStandardMaterial({color: 0x2f6b4f, roughness: 0.7})); plant.scale.set(0.8, 1.4, 0.8); plant.position.set(1.5, 0.15, -1.6); S.scene.add(plant);
        const stem = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2, 8), new T.MeshStandardMaterial({color: 0x5b3b2a})); stem.position.set(1.5, -1, -1.6); S.scene.add(stem);
        S.mover = new T.Group();
        const head = new T.Mesh(new T.SphereGeometry(0.36, 32, 20), new T.MeshStandardMaterial({color: 0xe2553a, roughness: 0.5}));
        const torso = new T.Mesh(new T.CapsuleGeometry(0.32, 0.8, 8, 24), new T.MeshStandardMaterial({color: 0x284b8c, roughness: 0.5}));
        head.position.y = 0.55; torso.position.y = -0.55; head.castShadow = torso.castShadow = true;
        S.mover.add(head, torso); S.mover.position.z = -1.2; S.scene.add(S.mover);
        // glass panel: left half flat, right half vertical flutes (half-cylinders facing camera)
        const W = 4.6, H = 3.6, base = 0.09, n = 16, x0 = 0.05, fw = (W / 2 - x0) / n, r = fw / 2;
        const s = new T.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, base);
        for (let i = n - 1; i >= 0; i--) { const xc = x0 + fw * (i + 0.5); s.absarc(xc, base, r, 0, PI, false); }
        s.lineTo(-W / 2, base); s.closePath();
        const geo = new T.ExtrudeGeometry(s, {depth: H, bevelEnabled: false, curveSegments: 10});
        geo.rotateX(PI / 2); geo.translate(0, H / 2, 0); geo.computeVertexNormals();
        S.glass = new T.Mesh(geo, new T.MeshPhysicalMaterial({color: 0xffffff, metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.35, ior: 1.5, specularIntensity: 1}));
        S.scene.add(S.glass);
        const mul = new T.Mesh(new T.BoxGeometry(0.07, H, 0.2), new T.MeshStandardMaterial({color: 0x2a2c30, roughness: 0.5, metalness: 0.4})); mul.position.set(0.0, 0, 0.05); S.scene.add(mul);
        return S;
      }, (S, t) => {
        const a = u(t, P) * TAU;
        S.mover.position.x = 1.85 * Math.sin(a);
        S.mover.rotation.y = 0.3 * Math.cos(a);
      }, (x, t, w, h, S) => {
        const r = S.mover.position.x > 0.2;
        hot(x, '맨 유리: 그대로 보임', 12, h - 35, !r, {size: 12});
        hot(x, '플루티드: 세로 띠로 쪼개짐', w - 12, h - 35, r, {align: 'right', size: 12});
      });
    },

    // ---------- b08 frosted glass ----------
    b08(el) {
      const P = 7;
      return g3card(el, G => {
        const S = studio(G, {bg: 0xdfe5e8, floor: false, fog: false, cam: [0, 0, 5.2], look: [0, 0, 0], key: 1.6, keyP: [1, 3, -1]});
        const T = S.T;
        const wall = new T.Mesh(new T.PlaneGeometry(14, 10), new T.MeshStandardMaterial({color: 0xd6dde1, roughness: 1})); wall.position.z = -3; S.scene.add(wall);
        S.obj = new T.Group();
        const ball = new T.Mesh(new T.SphereGeometry(0.42, 32, 20), new T.MeshStandardMaterial({color: 0xd9453a, roughness: 0.45}));
        const box = new T.Mesh(slabGeo(T, 0.55, 1.3, 0.3, 0.12, 0.05), new T.MeshStandardMaterial({color: 0x24476e, roughness: 0.5}));
        ball.position.set(-0.45, 0.35, 0); box.position.set(0.4, -0.15, 0); box.rotation.z = -0.25;
        S.obj.add(ball, box); S.scene.add(S.obj);
        S.glass = new T.Mesh(slabGeo(T, 4.6, 3.6, 0.08, 0.05, 0.02),
          new T.MeshPhysicalMaterial({color: 0xffffff, metalness: 0, roughness: 0.5, transmission: 1, thickness: 0.08, ior: 1.5, attenuationColor: new T.Color(0xeaf4f6), attenuationDistance: 2}));
        S.glass.position.z = 0.25; S.scene.add(S.glass);
        return S;
      }, (S, t) => {
        const p = u(t, P), d = p < 0.15 ? 0 : p < 0.45 ? io((p - 0.15) / 0.3) : p < 0.65 ? 1 : 1 - io((p - 0.65) / 0.35);
        S.d = d;
        S.obj.position.z = 0.03 - d * 2.3;
        S.obj.rotation.y = 0.4 * Math.sin(p * TAU);
        // frosting scatters light: the farther the object, the wider its blur on the panel
        S.glass.material.roughness = 0.16 + 0.42 * d;
      }, (x, t, w, h, S) => {
        hot(x, S.d < 0.5 ? '판에 붙음: 윤곽이 보임' : '멀어짐: 뿌옇게 번짐', 12, 12, S.d < 0.5);
        // side-view inset
        const iw = Math.min(150, w * 0.3), ih = iw * 0.5, ix = w - iw - 12, iy = h - ih - 12;
        x.fillStyle = 'rgba(20,30,40,.72)'; x.beginPath(); x.roundRect(ix, iy, iw, ih, 8); x.fill();
        x.fillStyle = '#bfe3ef'; x.fillRect(ix + iw * 0.18, iy + ih * 0.15, 4, ih * 0.7);
        x.fillStyle = '#e4614f'; x.beginPath(); x.arc(ix + iw * (0.3 + 0.55 * S.d), iy + ih / 2, ih * 0.14, 0, TAU); x.fill();
        x.fillStyle = '#fff'; x.font = '600 11px Pretendard,sans-serif'; x.textBaseline = 'top'; x.textAlign = 'left';
        x.fillText('카메라', ix + 6, iy + 5); x.textAlign = 'right'; x.fillText('옆에서 본 거리', ix + iw - 6, iy + 5);
      });
    },

    // ---------- b09 liquid metal ----------
    b09(el) {
      const P = 8;
      return g3card(el, G => {
        const S = studio(G, {bg: 0xd5dae0, floorC: 0xc3c9d0, floorY: -0.95, cam: [0, 0.35, 5], look: [0, 0, 0], key: 1.3, fogN: 8, fogF: 20, env: 1.15});
        const T = S.T;
        const geo = new T.SphereGeometry(0.72, 128, 96);
        S.geo = geo; S.dir = Float32Array.from(geo.attributes.position.array);
        for (let i = 0; i < S.dir.length; i += 3) { const l = Math.hypot(S.dir[i], S.dir[i + 1], S.dir[i + 2]); S.dir[i] /= l; S.dir[i + 1] /= l; S.dir[i + 2] /= l; }
        S.blob = new T.Mesh(geo, new T.MeshPhysicalMaterial({color: 0xe8ecf0, metalness: 1, roughness: 0.02}));
        S.blob.castShadow = true; S.scene.add(S.blob);
        // a few coloured props so the mirror has something to bend
        const prop = (c, x, z, s) => { const m = new T.Mesh(new T.BoxGeometry(s, s * 2.2, s), new T.MeshStandardMaterial({color: c, roughness: 0.6})); m.position.set(x, -0.95 + s * 1.1, z); m.castShadow = true; S.scene.add(m); };
        prop(0xe2553a, -1.6, 0.6, 0.35); prop(0x2f63b5, 1.7, -0.3, 0.4); prop(0xf2c14e, 0.9, 1.6, 0.25);
        return S;
      }, (S, t) => {
        const ph = u(t, P) * TAU, A = S.geo.attributes.position.array, D = S.dir, R = 0.72;
        for (let i = 0; i < A.length; i += 3) {
          const x = D[i], y = D[i + 1], z = D[i + 2];
          const r = R * (1 + 0.08 * Math.sin(2 * x + 1.5 * y + ph) + 0.05 * Math.sin(2.5 * z - 2 * x - 2 * ph) + 0.03 * Math.sin(3 * y + 2 * z + 3 * ph) - 0.05 * y * y);
          A[i] = x * r; A[i + 1] = y * r * 0.94; A[i + 2] = z * r;
        }
        S.geo.attributes.position.needsUpdate = true;
        S.geo.computeVertexNormals();
        S.blob.position.y = -0.05 + 0.04 * Math.sin(ph * 2);
        S.blob.rotation.y = ph * 0.0;
      }, (x, t, w, h, S) => {
        hot(x, '거울면: 주변 풍경이 굽은 면을 따라 휘어 비침', 12, 12, true);
      });
    },

    // ---------- b10 soft-touch ----------
    b10(el) {
      const P = 7;
      return g3card(el, G => {
        const S = studio(G, {bg: 0xd9d6d1, floorC: 0xcfccc6, floorY: -0.06, cam: [0, 3.1, 4.6], look: [0, 0.3, 0], key: 1.5, keyP: [-2, 5, 1.5], fogN: 9, fogF: 20, env: 1.1});
        const T = S.T;
        const geo = slabGeo(T, 1.45, 1.7, 0.1, 0.16, 0.035, 4);
        geo.rotateX(-PI / 2); geo.translate(0, -0.01, 0);
        const gloss = new T.MeshPhysicalMaterial({color: 0x15171b, metalness: 0, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03});
        const soft = new T.MeshPhysicalMaterial({color: 0x34363a, metalness: 0, roughness: 0.92, sheen: 0.5, sheenColor: new T.Color(0x8a8d93), sheenRoughness: 0.8});
        const print = canvasTex(T, 256, (p, n) => {
          p.fillStyle = '#000'; p.fillRect(0, 0, n, n);
          p.save(); p.beginPath(); p.ellipse(n / 2, n / 2, n * 0.34, n * 0.45, 0, 0, TAU); p.clip();
          for (let r = 6; r < n * 0.6; r += 7) {
            p.strokeStyle = `rgba(255,255,255,${0.55 + Math.random() * 0.4})`; p.lineWidth = 2.4;
            p.beginPath(); p.ellipse(n / 2 + Math.sin(r) * 2, n * 0.56, r * 0.8, r, 0, 0, TAU); p.stroke();
          }
          const g = p.createRadialGradient(n / 2, n / 2, n * 0.1, n / 2, n / 2, n * 0.45); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.85)');
          p.fillStyle = g; p.fillRect(0, 0, n, n); p.restore();
        });
        const finger = new T.CapsuleGeometry(0.17, 0.75, 10, 24);
        const skin = G.clay(0xd8c6b4, 0.6);
        S.sets = [gloss, soft].map((m, k) => {
          const x0 = k ? 0.85 : -0.85;
          const plate = new T.Mesh(geo, m); plate.position.x = x0; plate.receiveShadow = true; plate.castShadow = true; S.scene.add(plate);
          const dm = new T.MeshStandardMaterial({color: 0xf2f5fa, roughness: 0.5, metalness: 0, alphaMap: print, transparent: true, opacity: 0, depthWrite: false});
          const decal = new T.Mesh(new T.PlaneGeometry(0.5, 0.62), dm); decal.rotation.x = -PI / 2; decal.position.set(x0, 0.0435, 0.05); S.scene.add(decal);
          const f = new T.Mesh(finger, skin); f.castShadow = true; f.rotation.x = -0.45; S.scene.add(f);
          return {x0, dm, f, k};
        });
        return S;
      }, (S, t) => {
        const p = u(t, P);
        const press = p < 0.15 ? io(p / 0.15) : p < 0.28 ? 1 : p < 0.42 ? 1 - io((p - 0.28) / 0.14) : 0;
        const pa = p < 0.28 ? 0 : p < 0.85 ? 1 : 1 - (p - 0.85) / 0.15;
        S.pa = pa;
        S.sets.forEach(s => {
          s.f.position.set(s.x0, 0.36 + (1 - press) * 0.75, 0.2 - (1 - press) * 0.5);
          s.dm.opacity = pa * (s.k ? 0.04 : 0.7);
        });
      }, (x, t, w, h, S) => {
        const [ax, ay] = sp(S, -0.85, 0, 0.95, w, h), [bx] = sp(S, 0.85, 0, 0.95, w, h);
        hot(x, w < 480 ? '유광: 지문 보임' : '유광 코팅: 지문이 번들', ax, Math.min(ay + 6, h - 30), false, {align: 'center', size: 12});
        hot(x, w < 480 ? '소프트 터치' : '소프트 터치: 거의 안 보임', bx, Math.min(ay + 6, h - 30), true, {align: 'center', size: 12});
        if (S.pa > 0.5) pill(x, '손가락을 뗀 뒤', 12, 12, {size: 12});
      });
    },
  });
})();
