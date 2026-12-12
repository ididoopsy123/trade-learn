/* Homepage motion: hero chart draw-in + parallax, the 3-step scroll story, section reveals.
   Everything is readable without this file; reduced motion gets the end states with no movement. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function el(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

  // closes follow a path of [index, price] waypoints with a little noise
  function series(n, way, noise) {
    var out = [], prev = way[0][1];
    for (var i = 0; i < n; i++) {
      var j = 0; while (j < way.length - 2 && i > way[j + 1][0]) j++;
      var a = way[j], b = way[j + 1], t = Math.min(1, Math.max(0, (i - a[0]) / (b[0] - a[0])));
      var close = a[1] + (b[1] - a[1]) * t + (rnd() - 0.5) * noise;
      var open = prev, hi = Math.max(open, close) + rnd() * noise * 0.7, lo = Math.min(open, close) - rnd() * noise * 0.7;
      out.push({ o: open, c: close, h: hi, l: lo }); prev = close;
    }
    return out;
  }
  function candles(g, data, x0, dx, y, cls) {
    return data.map(function (k, i) {
      var up = k.c >= k.o, x = x0 + i * dx, w = Math.max(2, dx * 0.56);
      var c = el('g', { class: 'c ' + (up ? 'u' : 'd') + (cls || ''), style: '--k:' + i }, g);
      el('line', { x1: x, x2: x, y1: y(k.h), y2: y(k.l) }, c);
      el('rect', { x: x - w / 2, y: y(Math.max(k.o, k.c)), width: w, height: Math.max(1, Math.abs(y(k.o) - y(k.c))) }, c);
      return c;
    });
  }

  // ---------- hero: a practice market drawn in once, drifting slower than the page ----------
  var hs = document.getElementById('hero-svg'), hc = document.getElementById('hero-chart');
  if (hs && hc) {
    var W = 1200, H = 400, N = 96;
    hs.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var hd = series(N, [[0, 98], [22, 96.6], [40, 100.4], [55, 99.2], [78, 104.6], [95, 103.4]], 0.9);
    var lo = Math.min.apply(null, hd.map(function (k) { return k.l; })), hi = Math.max.apply(null, hd.map(function (k) { return k.h; }));
    var hy = function (p) { return 70 + (hi - p) / (hi - lo) * (H - 120); };
    for (var gi = 0; gi < 5; gi++) { var gy = 70 + gi * (H - 120) / 4; el('line', { x1: 0, x2: W, y1: gy, y2: gy, class: 'grid-l' }, hs); }
    candles(el('g', {}, hs), hd, 14, (W - 90) / N, hy);
    var last = hd[N - 1].c;
    el('line', { x1: 0, x2: W, y1: hy(last), y2: hy(last), stroke: 'var(--accent)', 'stroke-dasharray': '3 4', 'stroke-width': 1, opacity: 0.6 }, hs);
    document.getElementById('ht-last').textContent = last.toFixed(2);
    requestAnimationFrame(function () { hc.classList.add('on'); });
  }

  // ---------- story: one chart, three steps driven by scroll ----------
  var fig = document.getElementById('story-fig'), ss = document.getElementById('story-svg');
  if (fig && ss) {
    seed = 23;
    var SW = 600, SH = 300, AX = 72, n = 44;
    var sd = series(n, [[0, 10], [15, 12], [25, 10.2], [43, 12.45]], 0.16);
    sd[0].o = 9.92; sd[0].c = 10; sd[15].c = 12; sd[25].c = 10.2; sd[26].o = 10.2;
    sd.forEach(function (k) { k.h = Math.max(k.h, k.o, k.c); k.l = Math.max(9.8, Math.min(k.l, k.o, k.c)); });
    var P0 = 8.9, P1 = 12.8, sy = function (p) { return 14 + (P1 - p) / (P1 - P0) * (SH - 34); };
    var dx = (SW - AX - 18) / n, xOf = function (i) { return 14 + i * dx; };
    [9, 10, 11, 12].forEach(function (p) { el('line', { x1: 0, x2: SW - AX + 6, y1: sy(p), y2: sy(p), class: 'grid-l' }, ss); var t = el('text', { x: SW - AX + 12, y: sy(p) + 4, class: 'ax' }, ss); t.textContent = p.toFixed(2); });
    var cs = candles(el('g', {}, ss), sd, 14, dx, sy);
    var hit = 26; while (hit < n - 1 && sd[hit].h < 12.2) hit++;

    function hline(g, p, color, label, dash, from) {
      el('line', { x1: xOf(from), x2: SW - AX + 6, y1: sy(p), y2: sy(p), stroke: color, 'stroke-width': 1.5, 'stroke-dasharray': dash || '' }, g);
      var t = el('text', { x: SW - AX + 10, y: sy(p) + 4, fill: color }, g); t.textContent = label;
    }
    function dot(g, i, p, color, label, above) {
      el('circle', { cx: xOf(i), cy: sy(p), r: 4.5, fill: color, stroke: 'var(--bg2)', 'stroke-width': 2 }, g);
      var t = el('text', { x: xOf(i) + (i > 30 ? -8 : 8), y: sy(p) + (above ? -12 : 20), fill: color, 'text-anchor': i > 30 ? 'end' : 'start' }, g); t.textContent = label;
    }
    var l1 = el('g', { class: 'lay lay-1' }, ss);
    dot(l1, 0, 10, 'var(--text)', 'bought $10', false);
    dot(l1, 15, 12, 'var(--green)', 'sold $12 · +$2', true);
    var l2 = el('g', { class: 'lay lay-2' }, ss);
    hline(l2, 12.2, 'var(--green)', 'target', '5 4', 25);
    hline(l2, 10.2, 'var(--accent)', 'buy', '', 25);
    hline(l2, 9.2, 'var(--red)', 'stop', '5 4', 25);
    dot(l2, 25, 10.2, 'var(--accent)', '100 shares', false);
    var l3 = el('g', { class: 'lay lay-3' }, ss);
    dot(l3, hit, 12.2, 'var(--green)', 'target hit · +$200', true);

    var LIM = { 1: 16, 2: 26, 3: hit + 1 }, cur = 0, shown = 0;
    var btns = fig.querySelectorAll('[data-go]'), beats = document.querySelectorAll('.beat');
    function setStep(s) {
      if (s === cur) return; cur = s;
      fig.setAttribute('data-step', s);
      var lim = LIM[s];
      cs.forEach(function (c, i) {
        c.style.setProperty('--k', still ? 0 : Math.max(0, i - shown));
        c.classList.toggle('on', i < lim);
      });
      shown = lim;
      btns.forEach(function (b) { if (+b.getAttribute('data-go') === s) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      beats.forEach(function (b) { b.classList.toggle('cur', +b.getAttribute('data-beat') === s); });
    }
    setStep(1);
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var t = document.querySelector('.beat[data-beat="' + b.getAttribute('data-go') + '"]');
        setStep(+b.getAttribute('data-go'));
        if (t) t.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: phone.matches ? 'start' : 'center' });
      });
    });
    // phones: the step text pins just under the pinned chart (see .beat-in)
    var phone = matchMedia('(max-width: 900px)');
    function figBottom() { document.documentElement.style.setProperty('--fig-b', (70 + fig.offsetHeight) + 'px'); }
    figBottom(); window.addEventListener('resize', figBottom);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) setStep(+e.target.getAttribute('data-beat')); });
      }, { rootMargin: phone.matches ? '-' + (fig.offsetHeight + 110) + 'px 0px -' + Math.max(0, innerHeight - fig.offsetHeight - 112) + 'px 0px' : '-45% 0px -45% 0px' });
      beats.forEach(function (b) { io.observe(b); });
    }
  }

  // ---------- nav menu: close after a pick or a tap outside ----------
  var menu = document.querySelector('.lp-menu');
  if (menu) {
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) menu.open = false; });
    document.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  }

  // ---------- reveals ----------
  var rs = document.querySelectorAll('[data-r]');
  if (!('IntersectionObserver' in window) || still) rs.forEach(function (r) { r.classList.add('in'); });
  else {
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rs.forEach(function (r) { ro.observe(r); });
  }

  // ---------- nav solidifies, hero chart drifts ----------
  var nav = document.querySelector('.lp-nav'), ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY;
    if (nav) nav.classList.toggle('solid', y > 8);
    if (hs && !still && y < 900) hs.style.transform = 'translate3d(0,' + (y * 0.25).toFixed(1) + 'px,0)';
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
})();
