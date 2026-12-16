// Flat-content cards shown on a physical board (print/brand/type) or a monitor (UI/data/motion).
(function () {
  const orig = id => { const t = window.TERMS.find(t => t.id === id); return t.draw2 || t.draw; };
  const BOARD = ['d04', 'd09', 'f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07', 'f08', 'f09', 'f10', 'h03', 'h04', 'h09', 'i01', 'i02', 'i03', 'i04', 'i05', 'i06', 'i07', 'i08', 'i09', 'i10', 'l01', 'l05', 'l07'], SCREEN = ['g05', 'g06', 'g07', 'g08', 'g09', 'g10', 'h07', 'h08', 'h10', 'k01', 'k02', 'k03', 'k04', 'k05', 'k06', 'k07', 'k08', 'k09', 'k10', 'l06'];
  BOARD.forEach(id => { if (!window.A3[id]) window.A3[id] = el => slab3d(el, orig(id), {kind: 'board', bg: 0xd9d2c8}); });
  SCREEN.forEach(id => { if (!window.A3[id]) window.A3[id] = el => slab3d(el, orig(id), {kind: 'screen', bg: 0xd6dbe0}); });
})();
