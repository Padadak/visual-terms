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
    const r = Math.min(w, h) * 0.085, cx = w - r - 14, cy = h - r - 14;
    x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.arc(cx, cy, r + 8, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
    x.fillStyle = '#d8c6b4'; x.beginPath(); x.arc(cx, cy, r * 0.28, 0, 7); x.fill();
    x.fillStyle = '#d8c6b4'; x.beginPath(); x.moveTo(cx - 3, cy + r * .26); x.lineTo(cx + 3, cy + r * .26); x.lineTo(cx, cy + r * .42); x.fill();
    const a = az * Math.PI / 180, lx = cx + Math.sin(a) * r, ly = cy + Math.cos(a) * r;
    x.fillStyle = '#ffd88a'; x.shadowColor = '#ffd88a'; x.shadowBlur = 10; x.beginPath(); x.arc(lx, ly, 5, 0, 7); x.fill(); x.shadowBlur = 0;
    x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '600 12px Pretendard,sans-serif'; x.textAlign = 'center'; x.fillText('카메라', cx, cy + r * 0.78);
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
