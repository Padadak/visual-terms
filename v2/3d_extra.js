// d06 teal & orange: neutral grade -> warm key on the face, teal shadows and background.
(function () {
  const P = 8, u = t => ((t % P) + P) % P / P;
  Object.assign(window.A3, {
    d06(el) {
      return g3card(el, G => {
        const T = G.THREE;
        const S = G.headScene({bg: 0x2a2c2e, fill: 0.0, backdrop: false});
        S.mesh.material.color.set(0xd9c4b0);
        S.aim(35, 25);
        S.cool = new T.HemisphereLight(0x8a8f93, 0x202224, 0.9); S.scene.add(S.cool);
        S.back = new T.DirectionalLight(0x9aa0a6, 0); S.back.position.set(-4, 2, -3); S.scene.add(S.back);
        // city-light bokeh dots behind the head
        S.dots = [];
        const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.55, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const tex = new T.CanvasTexture(cv);
        let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 26; i++) {
          const m = new T.Sprite(new T.SpriteMaterial({map: tex, color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false}));
          const r = 0.12 + rnd() * 0.22; m.scale.set(r, r, 1);
          let px = (rnd() - 0.5) * 5.5; if (Math.abs(px) < 0.9) px += px < 0 ? -0.9 : 0.9;
          m.position.set(px, rnd() * 2.6 - 0.5, -3); S.scene.add(m); S.dots.push(m);
        }
        S.c = {gray: new T.Color(0x2a2c2e), teal: new T.Color(0x0f4a52), keyN: new T.Color(0xf2efe9), keyW: new T.Color(0xffb070), ambN: new T.Color(0x8a8f93), ambT: new T.Color(0x2f7c86), dotN: new T.Color(0xbdbdbd), dotW: new T.Color(0xffa860), dotT: new T.Color(0x5fd0d8)};
        return S;
      }, (S, t) => {
        const p = u(t);
        const k = p < .2 ? 0 : p < .45 ? ease.io((p - .2) / .25) : p < .85 ? 1 : 1 - ease.io((p - .85) / .15);
        S.k = k;
        const c = S.c;
        S.scene.background.copy(c.gray).lerp(c.teal, k);
        S.key.color.copy(c.keyN).lerp(c.keyW, k); S.key.intensity = 3.0;
        S.cool.color.copy(c.ambN).lerp(c.ambT, k); S.cool.intensity = 0.55 + 0.9 * k;
        S.back.color.copy(c.ambN).lerp(c.ambT, k); S.back.intensity = 1.6 * k;
        S.dots.forEach((d, i) => d.material.color.copy(c.dotN).lerp(i % 3 ? c.dotT : c.dotW, k));
      }, (x, t, w, h, S) => {
        const on = S.k > .5;
        pill(x, on ? '틸 앤 오렌지' : '보정 전 (무채색)', 12, 12, {bg: on ? 'rgba(255,150,80,.92)' : 'rgba(0,0,0,.55)', fg: on ? '#111' : '#fff'});
        if (on) pill(x, '그림자·배경 = 청록 / 피부 = 주황', 12, h - 40);
      });
    },
  });
})();
