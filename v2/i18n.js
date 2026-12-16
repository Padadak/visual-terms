// Language: English default, Korean if the browser is Korean or the user picked it.
// tr(ko, en) for new code; existing Korean canvas labels are translated by hooking fillText/measureText
// with the dictionary window.EN.canvas (numbers in a label are matched as '#').
(function () {
  const q = new URLSearchParams(location.search).get('lang');
  let L = q;
  if (!L) { try { L = localStorage.getItem('vt-lang'); } catch (_) {} }
  if (!L) L = (navigator.language || '').toLowerCase().startsWith('ko') ? 'ko' : 'en';
  if (L !== 'ko' && L !== 'en') L = 'en';
  window.LANG = L;
  document.documentElement.lang = L;
  window.tr = (ko, en) => (L === 'en' ? en : ko);
  window.setLang = l => { try { localStorage.setItem('vt-lang', l); } catch (_) {} const u = new URL(location.href); u.searchParams.delete('lang'); u.hash = ''; try { history.scrollRestoration = 'manual'; } catch (_) {} scrollTo(0, 0); location.replace(u.href); };

  const KO = /[ㄱ-ㆎ가-힣]/, NUM = /-?\d+(?:\.\d+)?/g;
  window.__seen = new Set(); window.__miss = new Set();
  const T = s => {
    if (typeof s !== 'string' || !KO.test(s)) return s;
    if (window.__harvest) window.__seen.add(s);
    if (L !== 'en') return s;
    const D = (window.EN && window.EN.canvas) || {};
    if (D[s] != null) return D[s];
    const nums = s.match(NUM) || [], v = D[s.replace(NUM, '#')];
    if (v != null) { let i = 0; return v.replace(/#/g, () => nums[i++] ?? ''); }
    window.__miss.add(s); return s;
  };
  window.trc = T;
  const P = CanvasRenderingContext2D.prototype;
  for (const m of ['fillText', 'strokeText']) { const o = P[m]; P[m] = function (s, ...a) { return o.call(this, T(s), ...a); }; }
  const mt = P.measureText; P.measureText = function (s) { return mt.call(this, T(s)); };
})();
