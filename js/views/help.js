/* TRADE MASTERY — beginner help layer:
   - TM.chartHelp(chart): explains every element of a specific chart ("What am I looking at?")
   - TM.tip(text): a small "?" button; tapping it shows a plain-English explanation
   - TM.glossify(el): turns trading words inside lesson text into tap-to-define buttons
   - TM.pageIntro(el, id): a short "how this page works" guide the first time a section is opened */
(function () {
  'use strict';
  const U = TM.U;
  const S = () => TM.Store.s;

  /* ---------------- popover ---------------- */
  let pop = null;
  function closePop() {
    if (pop) {
      pop.remove();
      pop = null;
    }
  }
  function openPop(anchor, html) {
    closePop();
    pop = U.el(`<div class="tip-pop" role="dialog">${html}<button class="tip-x" aria-label="Close">✕</button></div>`);
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect();
    const w = Math.min(320, window.innerWidth - 24);
    pop.style.width = w + 'px';
    let left = r.left + r.width / 2 - w / 2;
    left = U.clamp(left, 12, window.innerWidth - w - 12);
    const below = r.bottom + 8;
    pop.style.left = left + 'px';
    const h = pop.offsetHeight;
    pop.style.top = (below + h > window.innerHeight - 12 ? Math.max(12, r.top - h - 8) : below) + 'px';
    pop.querySelector('.tip-x').onclick = closePop;
    pop.querySelectorAll('a').forEach((a) => a.addEventListener('click', closePop));
    requestAnimationFrame(() => pop && pop.classList.add('show'));
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tip], [data-gl]');
    if (t) {
      e.preventDefault();
      e.stopPropagation();
      if (t.dataset.gl != null) {
        const g = TM.Glossary[+t.dataset.gl];
        const l = TM.Lessons && TM.Lessons.byId(g.l);
        openPop(t, `<b>${U.esc(g.t)}</b><p>${U.esc(g.d)}</p>${l && TM.Pro.canLesson(l) ? `<a class="link small" href="#lesson-${l.id}">Learn more in Lesson ${l.id.replace('-', '.')} →</a>` : ''}`);
      } else openPop(t, `<p>${t.dataset.tip}</p>`);
      return;
    }
    if (pop && !e.target.closest('.tip-pop')) closePop();
  });
  window.addEventListener('scroll', closePop, true);
  window.addEventListener('hashchange', closePop);
  TM.tip = (text) => `<button type="button" class="tip" data-tip="${U.esc(text)}" aria-label="Explain">?</button>`;

  /* ---------------- glossary links inside lesson text ---------------- */
  const STOP = new Set(['open', 'close', 'size', 'risk', 'plan', 'stop', 'stops', 'pair', 'pairs', 'edge', 'fear', 'greed', 'share', 'shares', 'bands', 'coin', 'token', 'target', 'trap', 'cycle', 'margin', 'flag', 'triangle', 'pattern', 'portfolio', 'structure', 'momentum', 'strategy', 'diversify']);
  let glRe = null,
    glMap = null;
  function buildGl() {
    const items = [];
    TM.Glossary.forEach((g, i) => {
      [g.t].concat(g.a).forEach((a) => {
        const low = a.toLowerCase();
        if (a !== g.t && (a.length < 4 || STOP.has(low))) return;
        if (a === g.t && STOP.has(low)) return;
        items.push({ a, i });
      });
    });
    items.sort((x, y) => y.a.length - x.a.length);
    glMap = {};
    items.forEach((x) => (glMap[x.a.toLowerCase()] = x.i));
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    glRe = new RegExp('\\b(' + items.map((x) => esc(x.a)).join('|') + ')\\b', 'i');
  }
  TM.glossify = function (root) {
    if (!TM.Glossary) return;
    if (!glRe) buildGl();
    const used = new Set();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest('a,button,svg,.gl,code,h3,h4') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      let txt = node.nodeValue;
      const frag = document.createDocumentFragment();
      let changed = false;
      let guard = 0;
      while (txt && guard++ < 12) {
        const m = txt.match(glRe);
        if (!m) break;
        const i = glMap[m[1].toLowerCase()];
        if (used.has(i)) {
          // already explained once in this card: keep as plain text
          frag.appendChild(document.createTextNode(txt.slice(0, m.index + m[1].length)));
          txt = txt.slice(m.index + m[1].length);
          continue;
        }
        used.add(i);
        changed = true;
        frag.appendChild(document.createTextNode(txt.slice(0, m.index)));
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'gl';
        b.dataset.gl = i;
        b.textContent = m[1];
        frag.appendChild(b);
        txt = txt.slice(m.index + m[1].length);
      }
      if (!changed) return;
      if (txt) frag.appendChild(document.createTextNode(txt));
      node.parentNode.replaceChild(frag, node);
    });
  };

  /* ---------------- "What am I looking at?" ---------------- */
  const OVERLAY_INFO = {
    ema9: ['EMA 9', 'The average price of the last 9 candles. It hugs price closely and shows short-term direction.'],
    ema20: ['EMA 20', 'The average of the last 20 candles. Price above a rising EMA 20 usually means an uptrend.'],
    ema50: ['EMA 50', 'The average of the last 50 candles. A slower line that shows the bigger trend.'],
    sma20: ['SMA 20', 'A simple 20-candle average price.'],
    vwap: ['VWAP (dashed pink)', 'The average price everyone has paid today, weighted by volume. Above it = buyers in control today.'],
    bb: ['Bollinger Bands (grey band)', 'A band around the 20-candle average. Wide band = wild market. Narrow band = quiet market that may be about to move.'],
  };
  const LINE_INFO = [
    [/^(SL|Stop)/i, 'Stop-loss: if price touches this line, the trade closes automatically to cap your loss.'],
    [/^(TP|Target)/i, 'Take-profit: if price touches this line, the trade closes automatically and banks your profit.'],
    [/^LIQ/, 'Liquidation price: with borrowed money (leverage), the exchange force-closes your trade here and you lose your margin.'],
    [/^LIMIT/, 'A limit order waiting to be filled: it only buys or sells if price reaches this level.'],
    [/^Entry/, 'Your entry: the price you bought or sold at.'],
    [/^(L |S |LONG|SHORT)/, 'Your open position: the price where you got in.'],
    [/^OR/, 'Opening range: the highest and lowest prices of the first 15 minutes of the day.'],
    [/Prev close/i, "Yesterday's closing price. The gap between it and today's open shows overnight news."],
    [/Resist|^Res/i, 'Resistance: a ceiling where sellers have stopped price rising before.'],
    [/Support|^Sup/i, 'Support: a floor where buyers have stopped price falling before.'],
    [/Neckline/i, 'Neckline: the line that confirms a chart pattern when price breaks through it.'],
    [/higher low/i, 'The last higher low: if price closes below it, the uptrend is in trouble.'],
    [/Level|Breakout/i, 'A key price level: price has reacted here before, so traders watch it.'],
  ];
  TM.chartHelp = function (ch) {
    const C = TM.ChartColors;
    const isLine = ch.o.type === 'line';
    const interval = ch.data.length > 1 ? ch.data[1].t - ch.data[0].t : 60;
    const per = interval >= 86000 ? 'one day' : interval >= 3600 ? 'one hour' : interval >= 300 ? Math.round(interval / 60) + ' minutes' : 'one minute';
    const swatch = (c, dash) => `<i class="sw-l" style="background:${c};${dash ? 'background:repeating-linear-gradient(90deg,' + c + ' 0 6px,transparent 6px 10px)' : ''}"></i>`;
    const ov = Object.keys(ch.calcd).filter((k) => OVERLAY_INFO[k]);
    const lines = [];
    const seen = new Set();
    ch.lines.forEach((l) => {
      const lab = (l.label || '').trim();
      const info = LINE_INFO.find(([re]) => re.test(lab));
      const key = info ? info[1] : lab;
      if (seen.has(key) || !info) return;
      seen.add(key);
      lines.push(`<li>${swatch(l.color || '#c6f432', true)}<div><b>${U.esc(lab.replace('?', ' (planned)'))}</b> ${info[1]}</div></li>`);
    });
    const marks = [];
    if (ch.markers.some((m) => m.kind === 'buy' || m.kind === 'up')) marks.push(`<li><i class="mk mk-up"></i><div><b>Green arrow (B)</b> Where a buy happened.</div></li>`);
    if (ch.markers.some((m) => m.kind === 'sell' || m.kind === 'down')) marks.push(`<li><i class="mk mk-dn"></i><div><b>Red arrow (S)</b> Where a sell or short happened.</div></li>`);
    if (ch.markers.some((m) => m.kind === 'dot')) marks.push(`<li><i class="mk mk-dot"></i><div><b>Dot</b> A highlighted point: an exit, an event (E = earnings, N = news) or the candle you picked.</div></li>`);
    const body = U.el(`<div class="ch-help">
      <div class="chh-grid">
        <svg viewBox="0 0 320 190" class="chh-svg" aria-hidden="true">
          <rect x="0" y="0" width="320" height="190" rx="10" fill="#0e1217"/>
          <line x1="20" y1="150" x2="250" y2="150" stroke="#2e3640"/><line x1="250" y1="20" x2="250" y2="150" stroke="#2e3640"/>
          ${isLine ? '<polyline points="30,120 60,110 90,115 120,90 150,95 180,70 210,60 240,45" fill="none" stroke="#d4f75e" stroke-width="3"/>' : [[40, 100, 125, 92, 132, 1], [70, 95, 110, 88, 118, 0], [100, 80, 105, 72, 110, 1], [130, 70, 85, 62, 92, 1], [160, 72, 88, 66, 95, 0], [190, 55, 75, 48, 80, 1], [220, 42, 60, 36, 66, 1]].map(([x, top, bot, hi, lo, up]) => `<line x1="${x}" x2="${x}" y1="${hi}" y2="${lo}" stroke="${up ? C.up : C.down}" stroke-width="2"/><rect x="${x - 7}" y="${top}" width="14" height="${bot - top}" fill="${up ? C.up : C.down}" rx="1"/>`).join('')}
          ${ch.o.volume !== false ? [40, 70, 100, 130, 160, 190, 220].map((x, i) => `<rect x="${x - 6}" y="${150 - [10, 7, 14, 9, 6, 16, 12][i]}" width="12" height="${[10, 7, 14, 9, 6, 16, 12][i]}" fill="rgba(198, 244, 50, 0.262)"/>`).join('') : ''}
          <text x="255" y="48" fill="#9aa4b1" font-size="10">price ↑</text><text x="200" y="168" fill="#9aa4b1" font-size="10">time →</text>
          <rect x="252" y="36" width="60" height="16" rx="3" fill="${C.up}" opacity=".9"/><text x="256" y="48" fill="#0e1217" font-size="10" font-weight="700">latest</text>
        </svg>
        <ol class="chh-steps">
          <li><b>Left → right is time.</b> The oldest prices are on the left, the newest on the right. Times or dates are on the bottom edge.</li>
          <li><b>Bottom → top is price.</b> Higher on the chart = more expensive. The price scale is on the right edge.</li>
          <li>${isLine ? '<b>The blue line</b> joins the closing price of each period. Up-slope = price rising.' : `<b>Each candle is ${per}.</b> <span class="up">Green</span> = price finished higher than it started. <span class="down">Red</span> = it finished lower. The thin lines (wicks) show the highest and lowest prices reached.`}</li>
          ${ch.o.volume !== false ? '<li><b>Bars along the bottom = volume</b>: how much was bought and sold. Tall bar = lots of activity.</li>' : ''}
          <li><b>The coloured tag on the right</b> is the latest price.</li>
          <li><b>The text at the top-left</b> shows the details of the candle under your mouse or finger: O = open, H = high, L = low, C = close.</li>
        </ol>
      </div>
      ${ov.length || ch.o.panes.length ? `<h4>Indicator lines on this chart</h4><ul class="chh-list">${ov.map((k) => `<li>${swatch(C[k] || '#94a3b8', k === 'vwap')}<div><b>${OVERLAY_INFO[k][0]}</b> ${OVERLAY_INFO[k][1]}</div></li>`).join('')}${ch.o.panes.includes('rsi') ? `<li>${swatch('#a78bfa')}<div><b>RSI panel (purple)</b> Measures how fast price has moved, from 0 to 100. Above 70 = rose very fast. Below 30 = fell very fast.</div></li>` : ''}${ch.o.panes.includes('macd') ? `<li>${swatch('#c6f432')}<div><b>MACD panel</b> Shows whether momentum is speeding up (green bars) or slowing down (red bars).</div></li>` : ''}</ul>` : ''}
      ${lines.length ? `<h4>Horizontal lines on this chart</h4><ul class="chh-list">${lines.join('')}</ul>` : ''}
      ${marks.length ? `<h4>Markers</h4><ul class="chh-list">${marks.join('')}</ul>` : ''}
      ${ch.o.watermark ? `<p class="small muted">The faint "${U.esc(ch.o.watermark)}" text means these prices ${/REAL/.test(ch.o.watermark) ? 'are real historical data (view only).' : 'are generated by our market simulator. They are not real market prices.'}</p>` : ''}
      <h4>How to move around</h4>
      <ul class="chh-ctl"><li><kbd>Drag</kbd> left/right to scroll back in time</li><li><kbd>+</kbd> <kbd>−</kbd> or mouse wheel to zoom</li><li><kbd>⇥</kbd> jumps back to the latest price</li><li>Hover or tap to read a candle's prices</li></ul>
    </div>`);
    U.modal({ title: 'What am I looking at?', body, wide: true, actions: [{ label: 'Got it', cls: 'btn-primary' }] });
  };

  /* ---------------- first-visit page guides ---------------- */
  const PAGES = {
    home: { t: 'Your dashboard', s: ['<b>Continue learning</b> takes you to your next lesson.', '<b>Today’s goals</b> are three small tasks for bonus XP.', 'The <b>main menu</b> tiles open every section. Locked ones need Pro.', 'Stuck anywhere? Tap <b>Coach</b> (bottom-right) or the <b>?</b> at the top.'] },
    academy: { t: 'How the Academy works', s: ['Start at <b>Start Here</b>. Each level unlocks when you finish the one before it.', 'Every lesson has 4–5 short steps: <b>Learn → Practice → Quiz → Scenario</b>.', 'Tap any <span class="gl-demo">underlined word</span> in a lesson for a plain-English definition.', 'Finish a level, then take its <b>Knowledge Test</b>.'] },
    practice: { t: 'How to place a practice trade', s: ['Pick a stock from the <b>watchlist</b>. The chart shows its simulated price.', 'Tap <b>"What am I looking at?"</b> on the chart if anything is unclear.', 'In the order ticket, tap <b>suggest</b> to place a stop-loss, then <b>2R</b> for a target.', 'Press <b>Buy</b>. Your trade appears under <b>Positions</b>, where you can close it any time.', 'All money here is fake. Mistakes cost nothing, so experiment!'] },
    crypto: { t: 'How crypto trading works here', s: ['Same as Practice Trading, but for simulated Bitcoin, Ethereum and others.', 'Crypto never closes: the clock at the top runs day and night.', '<b>Leverage</b> lets you borrow to trade bigger. It also makes losses bigger. Beginners should keep it at 1–2×.', 'The orange <b>LIQ</b> line is where the exchange would force-close your trade.'] },
    day: { t: 'How the Day Trading Simulator works', s: ['Pick one of three stocks. A full trading day (9:30 to 16:00) then plays out on the chart.', 'Press <b>1×</b> to start time moving. Use <b>⏸</b> to pause and think.', 'Set a stop-loss (tap <b>suggest</b>), then press <b>Buy</b> or <b>Short</b>.', 'After every trade, the coach explains what you did well and what to improve.', 'Use <b>Identify what you see</b> to practise spotting patterns for XP.'] },
    swing: { t: 'How the Swing Trading Simulator works', s: ['Each click of <b>Next day</b> moves the market forward one trading day.', 'Pick a stock, set a stop-loss and target, then <b>Place order</b>. It fills at today’s closing price.', 'Watch the <b>earnings calendar</b>: prices can jump overnight on news.', 'Be patient: swing trades take days to work.'] },
    scenarios: { t: 'How scenarios work', s: ['Each scenario shows a chart up to a decision point.', 'Choose what you would do. You get an explanation either way.', 'Then the chart moves forward and you see what really happened.'] },
    portfolio: { t: 'Reading your stats', s: ['This page shows how your simulated trading is going.', 'Tap the <b>?</b> on any number to see what it means.', 'Use the buttons at the top to filter by simulator.'] },
    journal: { t: 'Why keep a journal?', s: ['Every closed trade waits here for your notes.', 'Write why you entered and what you learned. Each entry earns +20 XP.', 'The boxes at the top find your most common mistakes automatically.'] },
    challenges: { t: 'Challenges', s: ['Goals that reward skill and discipline, from Bronze to Diamond.', '<b>Play drill</b> opens a quick practice game.', 'When a challenge is complete, press <b>Claim reward</b> for XP.'] },
    tests: { t: 'Knowledge Tests', s: ['10 questions per level. Pick an answer, then press <b>Check answer</b>.', 'Score 70% or more to pass.', 'Wrong answers link to the lesson you should review.'] },
    achievements: { t: 'Ranks & badges', s: ['You rank up by earning XP: lessons, tests, scenarios and disciplined trades.', 'Profit alone earns nothing. Good habits do.'] },
  };
  TM.PAGE_HELP = PAGES;
  TM.pageIntro = function (el, id, force) {
    const P = PAGES[id];
    if (!P) return false;
    const s = S();
    s.seenTips = s.seenTips || {};
    if (!force && s.seenTips['page-' + id]) return false;
    const card = U.el(`<section class="intro-card"><div class="intro-ic">💡</div><div class="intro-b"><b>${P.t}</b><ol>${P.s.map((x) => `<li>${x}</li>`).join('')}</ol></div><button class="btn btn-sm btn-primary intro-ok">Got it</button></section>`);
    card.querySelector('.intro-ok').onclick = () => {
      s.seenTips['page-' + id] = 1;
      TM.Store.save();
      card.classList.add('bye');
      setTimeout(() => card.remove(), 250);
    };
    el.prepend(card);
    return true;
  };
  TM.pageHelpModal = function (id) {
    const P = PAGES[id];
    if (!P) {
      TM.Coach.toggle(true);
      return;
    }
    U.modal({ title: P.t, body: `<ol class="help-ol">${P.s.map((x) => `<li>${x}</li>`).join('')}</ol><p class="muted small">Still stuck? Tap <b>Coach</b> in the bottom-right corner and ask anything.</p>`, actions: [{ label: 'Got it', cls: 'btn-primary' }] });
  };
})();
