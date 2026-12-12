/* TRADE MASTERY — app shell: navigation, router, top bar, global market loop, settings, onboarding */
(function () {
  'use strict';
  const U = TM.U;
  const S = () => TM.Store.s;

  const NAV = [
    { id: 'home', icon: '◧', label: 'Dashboard', g: '' },
    { id: 'academy', icon: '🎓', label: 'Trading Academy', n: 1, g: 'Learn' },
    { id: 'practice', icon: '📈', label: 'Practice Trading', n: 2, g: 'Trade' },
    { id: 'day', icon: '⚡', label: 'Day Trading Sim', n: 3, g: 'Trade' },
    { id: 'swing', icon: '🌊', label: 'Swing Trading Sim', n: 4, g: 'Trade' },
    { id: 'crypto', icon: '🪙', label: 'Crypto Trading', n: 5, g: 'Trade' },
    { id: 'scenarios', icon: '🎬', label: 'Market Scenarios', g: 'Learn' },
    { id: 'portfolio', icon: '💼', label: 'Portfolio & Stats', n: 6, g: 'Track' },
    { id: 'challenges', icon: '🏁', label: 'Trading Challenges', n: 7, g: 'Track' },
    { id: 'leaderboard', icon: '🏆', label: 'Weekly Challenge', g: 'Track' },
    { id: 'achievements', icon: '🏅', label: 'Achievements', n: 8, g: 'Track' },
    { id: 'journal', icon: '📓', label: 'Trading Journal', n: 9, g: 'Track' },
    { id: 'tests', icon: '🧠', label: 'Knowledge Tests', n: 10, g: 'Learn' },
  ];
  TM.NAV = NAV;
  const ICON = {
    home: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
    academy: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z"/><path d="M22 6h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></svg>',
    practice: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/></svg>',
    day: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    swing: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/><path d="M2 18c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/></svg>',
    crypto: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="M15.5 9.5A6 6 0 1 1 9.5 15.5"/></svg>',
    scenarios: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9l5 3-5 3z"/></svg>',
    portfolio: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    challenges: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>',
    achievements: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/></svg>',
    journal: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    leaderboard: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/></svg>',
    tests: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 12l3 3 5-6"/></svg>',
  };
  TM.ICON = ICON;
  TM.ICON.lock = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  TM.Views = TM.Views || {};
  let current = null;
  let currentId = '';

  /* ---------------- price helpers for the main account ---------------- */
  TM.mainPrice = (sym) => TM.Live.price(sym);
  TM.mainEquity = () => TM.Trading.equity(S().account, TM.mainPrice);

  const quoteOf = (sym) => {
    const q = TM.Live.quote(sym);
    return { bid: q.bid, ask: q.ask, mid: q.last };
  };
  TM.quoteOf = quoteOf;

  /* ---------------- global market loop ---------------- */
  let lastSample = 0;
  function processMain() {
    const acct = S().account;
    if (!acct.positions.length && !acct.orders.length) return;
    const eq = TM.mainEquity();
    TM.Live.ASSETS.forEach((d) => {
      const p = TM.Live.price(d.sym);
      const bar = { h: p, l: p, c: p, o: p };
      if (acct.orders.some((o) => o.sym === d.sym)) {
        const filled = TM.Trading.fillOrders(acct, d.sym, bar, (o) => ({
          sym: o.sym,
          side: o.side,
          qty: o.qty,
          entry: o.limit,
          stop: o.stop,
          target: o.target,
          lev: o.lev,
          mode: o.mode,
          feeRate: o.feeRate,
          equity: eq,
          ctx: TM.Market.context(TM.Live.series(o.sym, '1m')),
          t: TM.Live.simT,
          quote: quoteOf(o.sym),
        }));
        filled.forEach((p2) => {
          U.toast(`Limit order filled: ${p2.side.toUpperCase()} ${U.num(p2.qty, p2.qty % 1 ? 4 : 0)} ${p2.sym} @ ${U.price(p2.entry)}`, 'good');
          U.sound('fill');
        });
      }
      if (acct.positions.some((x) => x.sym === d.sym)) {
        const q = quoteOf(d.sym);
        const closed = TM.Trading.process(acct, d.sym, bar, {
          t: TM.Live.simT,
          // a triggered stop is a market order: it fills at the current bid (long) or ask (short), never better than the stop
          stopFill: (pos) => (pos.side === 'long' ? Math.min(pos.stop, q.bid) : Math.max(pos.stop, q.ask)),
          quote: null,
        });
        // the guided first trade gets the full review (with the Pro offer); other automatic exits just toast
        closed.forEach((t) => TM.Progress.afterTrade(t, { silent: !(t.meta && t.meta.guided) }));
      }
    });
  }
  function fundingCheck(prevT) {
    const now = TM.Live.simT;
    if (Math.floor(prevT / 28800) === Math.floor(now / 28800)) return;
    const acct = S().account;
    let total = 0;
    acct.positions
      .filter((p) => p.mode === 'crypto' && p.lev > 1)
      .forEach((p) => {
        const rate = TM.Live.funding(p.sym);
        const fee = p.qty * TM.Live.price(p.sym) * rate * (p.side === 'long' ? 1 : -1);
        p.funding = (p.funding || 0) + fee;
        total += fee;
      });
    if (total) U.toast(`Funding settled on leveraged crypto: <b class="${U.cls(-total)}">${U.smoney(-total)}</b>`, total > 0 ? 'bad' : 'good');
  }
  function stormCheck() {
    const m = S().market;
    if (!m.storm) return;
    if (S().account.positions.some((p) => p.mode === 'crypto' && p.lev > 1)) m.storm.engaged = true;
    if (m.ticks >= m.storm.end) {
      TM.Live.storm(false);
      const survived = m.storm.engaged && S().counters.liquidations === m.storm.liq;
      if (survived) {
        TM.Store.inc('stormsSurvived');
        U.toast('🌪️ The volatility storm is over — you survived <b>without liquidation</b>!', 'good', { ms: 6000 });
        TM.Coach.say('Storm survived. Notice how lower leverage and real stops kept you alive while price whipped around.');
      } else if (!m.storm.engaged) U.toast('🌪️ The storm has passed. Trade with leverage during a storm to complete the Crypto Survivor challenge.', 'info', { ms: 6000 });
      else U.toast('🌪️ The storm has passed. You were liquidated during it — lower your leverage next time.', 'bad', { ms: 6000 });
      m.storm = null;
      TM.Progress.checkAchievements();
      TM.Store.save();
      TM.bus.emit('storm');
    }
  }
  function loop() {
    const sp = S().settings.speed;
    if (sp > 0 && TM.Live.ready) {
      for (let k = 0; k < sp; k++) {
        const prevT = TM.Live.simT;
        TM.Live.tick();
        processMain();
        fundingCheck(prevT);
        stormCheck();
      }
      TM.bus.emit('tick');
    }
    const now = Date.now();
    if (now - lastSample > 2000) {
      lastSample = now;
      TM.Trading.sampleEquity(S().account, TM.mainEquity());
      TM.Live.remember();
      updateTop();
      TM.Store.save();
    }
  }

  /* ---------------- top bar ---------------- */
  function updateTop() {
    const s = S();
    const r = TM.Progress.rank();
    const lp = TM.Progress.levelProgress();
    const nr = TM.Progress.nextRank();
    const el = document.getElementById('top-stats');
    if (!el) return;
    const eq = TM.mainEquity();
    const pnl = eq - s.account.start;
    el.innerHTML = `
      <a class="tchip rank-chip" href="#achievements" title="${r.name} — ${nr ? nr.xp - s.xp + ' XP to ' + nr.name : 'Top rank'}"><span class="rc-t"><b>${r.name}</b><span class="xpbar"><i style="width:${lp.pct.toFixed(1)}%"></i></span></span><span class="mono xp">${s.xp} XP</span></a>
      <a class="tchip bal-chip" href="#portfolio" title="Simulated account equity"><span class="muted small">SIM equity</span><b class="mono">${U.money(eq)}</b><span class="mono small ${U.cls(pnl)}">${U.smoney(pnl, 0)}</span></a>`;
    const badge = (id, n) => {
      const b = document.querySelector(`.nav a[data-id="${id}"] .nbadge`);
      if (b) {
        b.textContent = n;
        b.hidden = !n;
      }
    };
    badge('challenges', TM.Progress.unclaimed());
    badge('journal', TM.JournalUI ? TM.JournalUI.pending().length : 0);
  }
  TM.updateTop = updateTop;

  function buildShell() {
    const side = document.getElementById('side');
    side.innerHTML = `
      <a class="logo" href="#home"><span class="logo-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="12" width="5" height="12" rx="1" fill="#ff5d6c"/><line x1="7.5" y1="8" x2="7.5" y2="28" stroke="#ff5d6c" stroke-width="1.6"/><rect x="14" y="7" width="5" height="14" rx="1" fill="#3ddc97"/><line x1="16.5" y1="3" x2="16.5" y2="25" stroke="#3ddc97" stroke-width="1.6"/><rect x="23" y="4" width="5" height="10" rx="1" fill="#3ddc97"/><line x1="25.5" y1="1" x2="25.5" y2="18" stroke="#3ddc97" stroke-width="1.6"/></svg></span><span class="logo-t">Trade <b>Mastery</b></span></a>
      <nav class="nav">${['', 'Learn', 'Trade', 'Track']
        .map((g) => (g ? `<div class="nav-g">${TM.t(g)}</div>` : '') + NAV.filter((n) => n.g === g).map((n) => `<a href="#${n.id}" data-id="${n.id}"><span class="nic">${ICON[n.id] || ''}</span><span class="nl">${TM.t(n.label)}</span>${TM.Pro.canView(n.id) ? '' : '<span class="pro-tag nav-pro">PRO</span>'}<span class="nbadge" hidden>0</span></a>`).join(''))
        .join('')}</nav>
      <div class="side-foot">
        ${TM.Pro.has() ? '' : '<button class="side-up" id="side-up"><b>Upgrade to Pro</b><span>Unlock every simulator & lesson</span></button>'}
        <button class="btn btn-ghost btn-sm" id="open-settings">${TM.t('Settings')}</button>
        <p class="tiny muted">All prices, accounts and trades are <b>simulated</b>. No real money. Educational only — not financial advice.</p>
        <p class="tiny"><a href="/">Home</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a>${TM.Pro.has() ? '' : ' · <a href="#" id="side-pro">Get Pro</a>'}</p>
      </div>`;
    document.getElementById('open-settings').onclick = settings;
    const su = document.getElementById('side-up');
    if (su) su.onclick = () => TM.Pro.upgrade();
    const sp = document.getElementById('side-pro');
    if (sp)
      sp.onclick = (e) => {
        e.preventDefault();
        TM.Pro.upgrade();
      };
    const top = document.getElementById('top');
    top.innerHTML = `<button class="icon-btn burger" aria-label="Open menu">☰</button><h1 id="page-title">Dashboard</h1><div class="sim-badge" title="Prices are generated by a market simulator">● SIMULATED MARKET</div><div id="top-stats"></div><button class="icon-btn" id="top-help" aria-label="How this page works" title="How this page works">?</button><div class="acct"><button class="avatar" id="top-acct" aria-haspopup="true" aria-label="Account menu">${U.esc(((TM.Auth.user && (TM.Auth.user.name || TM.Auth.user.email)) || '?').trim()[0].toUpperCase())}${TM.Pro.has() ? '<i class="av-pro">PRO</i>' : ''}</button>
      <div class="acct-menu" hidden><div class="am-h"><div class="avatar lg">${U.esc(((TM.Auth.user && (TM.Auth.user.name || TM.Auth.user.email)) || '?').trim()[0].toUpperCase())}</div><div><b>${U.esc((TM.Auth.user && TM.Auth.user.name) || 'Trader')}</b><span class="muted small">${U.esc((TM.Auth.user && TM.Auth.user.email) || '')}</span></div></div>
      <div class="am-plan">${TM.Pro.has() ? '<span class="pill pill-ok">✓ Pro member</span>' : '<span class="pill">Free plan</span><button class="btn btn-sm btn-primary" data-am="pro">Upgrade</button>'}</div>
      <button data-am="settings">${TM.t('Settings')}</button><button data-am="help">${TM.t('Help for this page')}</button><a href="/">${TM.t('Website')}</a><button data-am="out" class="am-out">${TM.t('Sign out')}</button></div></div>`;
    U.$('.burger', top).onclick = () => document.body.classList.toggle('nav-open');
    const am = U.$('.acct-menu', top);
    U.$('#top-acct', top).onclick = (e) => {
      e.stopPropagation();
      am.hidden = !am.hidden;
    };
    if (!buildShell.bound) {
      buildShell.bound = true;
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.acct')) U.$$('.acct-menu').forEach((m) => (m.hidden = true));
      });
    }
    U.on(am, 'click', '[data-am]', async (e, b) => {
      am.hidden = true;
      const a = b.dataset.am;
      if (a === 'settings') settings();
      if (a === 'help') TM.pageHelpModal(currentId);
      if (a === 'pro') TM.Pro.upgrade();
      if (a === 'out') {
        b.disabled = true;
        await TM.Auth.signOut();
        location.hash = '';
        location.reload();
      }
    });
    U.$('#top-help', top).onclick = () => TM.pageHelpModal(currentId);
    document.getElementById('scrim').onclick = () => document.body.classList.remove('nav-open');
  }

  /* ---------------- router ---------------- */
  function route() {
    const h = (location.hash || '#home').slice(1);
    let id = h,
      param = null;
    const m = h.match(/^(lesson|test|scenario)-(.+)$/);
    if (m) {
      id = { lesson: 'lesson', test: 'tests', scenario: 'scenarios' }[m[1]];
      param = m[2];
    }
    if (!TM.Views[id]) {
      id = 'home';
      param = null;
    }
    if (current && current.destroy) {
      try {
        current.destroy();
      } catch (e) {
        console.error(e);
      }
    }
    current = null;
    document.body.classList.remove('nav-open');
    // fresh container per page so event listeners from the previous page never leak or stack
    document.querySelectorAll('.view-intro').forEach((x) => x.remove());
    const old = document.getElementById('view');
    const view = old.cloneNode(false);
    old.replaceWith(view);
    view.className = 'view view-' + id;
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    const navId = id === 'lesson' ? 'academy' : id === 'challenge' ? 'leaderboard' : id;
    U.$$('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.id === navId));
    const nav = NAV.find((n) => n.id === navId);
    document.getElementById('page-title').textContent = nav ? nav.label : 'Trade Mastery';
    TM.Coach.setContext({ view: id, hint: null, label: nav ? nav.label : '' });
    currentId = id;
    try {
      const PRO_REASON = { day: 'The Day Trading Simulator is part of Pro', swing: 'The Swing Trading Simulator is part of Pro', crypto: 'Crypto Trading is part of Pro' };
      if (!TM.Pro.canView(id)) {
        TM.Pro.wall(view, PRO_REASON[id]);
        updateTop();
        return;
      }
      current = TM.Views[id](view, param) || null;
      if (!param) {
        const slot = U.el('<div class="view-intro"></div>');
        if (TM.pageIntro(slot, id)) {
          // on the dashboard the tips sit under the Continue card so the next action stays first
          const hero = id === 'home' && view.querySelector('.hero');
          if (hero) hero.after(slot);
          else view.before(slot);
        }
      }
    } catch (e) {
      console.error(e);
      view.innerHTML = `<div class="card"><h3>Something went wrong</h3><p class="muted">${U.esc(e.message)}</p><a class="btn" href="#home">Back to dashboard</a></div>`;
    }
    updateTop();
  }
  TM.route = route;

  /* ---------------- settings ---------------- */
  function settings() {
    const s = S();
    const body = U.el(`<div class="settings">
      <h4 style="margin-top:0">${TM.t('Account')}</h4>
      <div class="set-row"><span><b>${U.esc((TM.Auth.user && TM.Auth.user.email) || '')}</b><br><span class="muted small">${TM.Auth.mode() === 'supabase' ? TM.t('Online account · progress syncs across devices') : 'Demo account · saved on this device only'}</span></span><button class="btn btn-sm btn-ghost" id="set-out">${TM.t('Sign out')}</button></div>
      <label class="fld">${TM.t('Your trader name')}<input id="set-name" value="${U.esc(s.name)}" maxlength="24"></label>
      <div class="set-row"><span>${TM.t('Language')}</span>${TM.i18n.picker('set-lang')}</div>
      ${TM.i18n.lang !== 'en' ? `<p class="muted small">${TM.t('Some screens are still in English. More of the app will be translated over time.')}</p>` : ''}
      <div class="set-row"><span>${TM.t('Sound effects')}</span><label class="sw"><input type="checkbox" id="set-sound" ${s.settings.sound ? 'checked' : ''}><i></i></label></div>
      <div class="set-row"><span>${TM.t('Coach hints during simulations')}</span><label class="sw"><input type="checkbox" id="set-hints" ${s.settings.hints ? 'checked' : ''}><i></i></label></div>
      <div class="set-row"><span>${TM.t('Reduce motion')}</span><label class="sw"><input type="checkbox" id="set-motion" ${s.settings.reduceMotion ? 'checked' : ''}><i></i></label></div>
      <div class="set-row"><span>${TM.t('Unlock all Academy levels')} <small class="muted">${TM.t('(for experienced traders)')}</small></span><label class="sw"><input type="checkbox" id="set-unlock" ${s.settings.unlockAll ? 'checked' : ''}><i></i></label></div>
      <div class="set-row"><span>${TM.t('Practice market speed')}</span><div class="seg seg-sm" id="set-speed">${[0, 1, 2, 5].map((v) => `<button data-v="${v}" class="${s.settings.speed === v ? 'on' : ''}">${v ? v + '×' : '⏸'}</button>`).join('')}</div></div>
      <h4>${TM.t('Plan')}</h4>
      <div class="set-row"><span>${TM.Pro.has() ? '✓ <b>Pro</b>' + (TM.Auth.user && TM.Auth.user.pro ? ' (linked to your account)' : ' (license key on this device)') : TM.t('Free plan')}</span>${TM.Pro.has() ? (TM.Auth.user && TM.Auth.user.pro ? '' : '<button class="btn btn-sm btn-ghost" id="set-pro-off">Remove key from this device</button>') : `<button class="btn btn-sm btn-primary" id="set-pro">${TM.t('Upgrade to Pro')}</button>`}</div>
      <h4>${TM.t('Save data')}</h4>
      <p class="muted small">${TM.Auth.mode() === 'supabase' ? TM.t('Progress saves automatically and syncs to your account.') : TM.Store.storageOk() ? 'Progress is saved automatically on this device.' : '⚠️ Browser storage is blocked here, so progress will not survive a refresh. Use Export to keep a copy.'}</p>
      <div class="btn-row"><button class="btn btn-ghost" id="set-export">${TM.t('Export progress')}</button><label class="btn btn-ghost">${TM.t('Import progress')}<input type="file" id="set-import" accept=".json,application/json" hidden></label></div>
      <textarea id="set-export-box" class="mono small" rows="3" hidden readonly></textarea>
      <h4>${TM.t('Reset')}</h4>
      <div class="danger-zone">
        <div><b>${TM.t('Reset trading account')}</b><p class="muted small">${TM.t('Back to $10,000, closes all positions and simulator sessions. Keeps XP, lessons, journal and history.')}</p><button class="btn btn-sell btn-sm" id="set-reset-acct">${TM.t('Reset account')}</button></div>
        <div><b>${TM.t('Reset everything')}</b><p class="muted small">${TM.t('Erases all progress, XP, achievements, journal and trades.')}</p><button class="btn btn-sell btn-sm" id="set-reset-all">${TM.t('Reset everything')}</button></div>
      </div>
      <div class="confirm-box" hidden></div>
    </div>`);
    const md = U.modal({ title: TM.t('Settings'), body, actions: [{ label: TM.t('Done'), cls: 'btn-primary' }], onClose: () => route() });
    body.querySelector('#set-lang').onchange = (e) => TM.i18n.set(e.target.value);
    const $ = (id) => body.querySelector('#' + id);
    if ($('set-pro')) $('set-pro').onclick = () => TM.Pro.upgrade();
    $('set-out').onclick = async () => {
      await TM.Auth.signOut();
      location.hash = '';
      location.reload();
    };
    if ($('set-pro-off'))
      $('set-pro-off').onclick = async () => {
        await TM.Pro.deactivate();
        md.close();
        U.toast('License removed from this device. You can activate it again on another device.', 'info');
      };
    $('set-name').oninput = (e) => {
      s.name = e.target.value.trim();
      TM.Store.save();
    };
    $('set-sound').onchange = (e) => ((s.settings.sound = e.target.checked), TM.Store.save());
    $('set-hints').onchange = (e) => ((s.settings.hints = e.target.checked), TM.Store.save());
    $('set-motion').onchange = (e) => {
      s.settings.reduceMotion = e.target.checked;
      document.body.classList.toggle('reduce-motion', e.target.checked);
      TM.Store.save();
    };
    $('set-unlock').onchange = (e) => ((s.settings.unlockAll = e.target.checked), TM.Store.save());
    U.on($('set-speed'), 'click', 'button', (e, b) => {
      s.settings.speed = +b.dataset.v;
      U.$$('button', $('set-speed')).forEach((x) => x.classList.toggle('on', x === b));
      TM.Store.save();
      TM.bus.emit('speed');
    });
    $('set-export').onclick = () => {
      const box = $('set-export-box');
      box.hidden = false;
      box.value = TM.Store.exportData();
      box.select();
      const done = () => U.toast('Save data copied. Paste it into a .json file to keep it.', 'good');
      try {
        navigator.clipboard.writeText(box.value).then(done, () => U.toast('Select the text in the box and copy it manually.', 'info'));
      } catch (e) {
        U.toast('Select the text in the box and copy it manually.', 'info');
      }
    };
    $('set-import').onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          TM.Store.importData(rd.result);
          U.toast('Progress imported.', 'good');
          location.reload();
        } catch (err) {
          U.toast(err.message || 'Could not import that file.', 'bad');
        }
      };
      rd.readAsText(f);
    };
    const confirmBox = body.querySelector('.confirm-box');
    const ask = (text, fn) => {
      confirmBox.hidden = false;
      confirmBox.innerHTML = `<p>${text}</p><div class="btn-row"><button class="btn btn-ghost btn-sm" data-a="no">Cancel</button><button class="btn btn-sell btn-sm" data-a="yes">Yes, reset</button></div>`;
      confirmBox.querySelector('[data-a=no]').onclick = () => (confirmBox.hidden = true);
      confirmBox.querySelector('[data-a=yes]').onclick = fn;
      confirmBox.scrollIntoView({ block: 'nearest' });
    };
    $('set-reset-acct').onclick = () =>
      ask('Reset your simulated trading account to $10,000? Open positions will be discarded.', () => {
        TM.Store.resetAccount();
        TM.Live.init();
        md.close();
        U.toast('Account reset to $10,000.', 'good');
      });
    $('set-reset-all').onclick = () =>
      ask('Erase ALL progress? This cannot be undone.', () => {
        TM.Store.resetAll();
        location.hash = '#home';
        location.reload();
      });
  }
  TM.openSettings = settings;

  /* ---------------- onboarding ---------------- */
  function onboarding() {
    const name = S().name;
    const body = U.el(`<div class="onb">
      <div class="onb-hero"><div class="onb-candles"><i></i><i></i><i></i><i></i><i></i><i></i></div><h2>Welcome${name ? ', ' + U.esc(name) : ''}!</h2><p>You have <b>$10,000 of practice money</b>. None of it is real, so you can't lose anything here. We'll start from the very beginning: what trading is and how to read a chart.</p></div>
      <div class="onb-steps"><div><span>1</span><b>Learn the basics</b><small>5 short lessons. No experience needed.</small></div><div><span>2</span><b>Practise</b><small>Place pretend trades on realistic charts.</small></div><div><span>3</span><b>Build good habits</b><small>The coach grades your discipline, not your luck.</small></div></div>
      <p class="tiny muted">Stuck anywhere? Tap <b>?</b> at the top of any page, or ask <b>Coach</b> in the bottom-right corner.</p>
    </div>`);
    U.modal({
      title: '',
      body,
      cls: 'modal-onb',
      dismissable: false,
      actions: [
        {
          label: 'Start with the basics →',
          cls: 'btn-primary btn-lg',
          onClick: () => {
            S().onboarded = true;
            TM.Store.saveNow();
            location.hash = '#lesson-0-1';
            TM.Coach.say(`Welcome${S().name ? ', ' + U.esc(S().name) : ''}! Lesson 0.1 starts from zero. Tap any <b>underlined word</b> for a definition, and <b>💡 Hint</b> if an exercise has you stuck.`);
          },
        },
      ],
    });
  }

  /* ---------------- dashboard ---------------- */
  TM.Views.home = function (el) {
    const s = S();
    const r = TM.Progress.rank();
    const lp = TM.Progress.levelProgress();
    const nr = TM.Progress.nextRank();
    const next = TM.Lessons.next();
    const d = TM.Progress.daily();
    const st = TM.Trading.stats(s.trades);
    const eq = TM.mainEquity();
    const done = TM.Lessons.list.filter((l) => s.lessons[l.id] && s.lessons[l.id].done).length;
    const rec = TM.Coach.recommend();
    const firstTradeDue = !s.trades.some((t) => t.mode === 'practice' || t.mode === 'crypto') && !s.account.positions.length;
    const tile = (n) => `<a class="tile" href="#${n.id}"><span class="tile-ic">${ICON[n.id] || ''}</span><b>${n.label}${TM.Pro.canView(n.id) ? '' : ' ' + TM.Pro.tag()}</b><span class="muted small">${
      {
        academy: `${done}/${TM.Lessons.list.length} lessons complete`,
        practice: 'Paper trade 6 simulated stocks',
        day: 'Live trading-day session, 9:30 → 16:00',
        swing: '8-week campaign with gaps & earnings',
        crypto: '24/7 market, leverage & funding',
        scenarios: `${Object.keys(s.scenarios).length}/${TM.Scenarios.list.length} realistic scenarios done`,
        portfolio: `${st.n} trades · ${st.winRate.toFixed(0)}% win rate`,
        challenges: `${Object.keys(s.challenges).length}/${TM.Progress.CH.length} challenges completed`,
        leaderboard: 'Same chart for everyone this week. Free',
        achievements: `${Object.keys(s.achievements).length}/${TM.Progress.ACH.length} badges unlocked`,
        journal: `${Object.keys(s.journal).length} entries`,
        tests: `${Object.values(s.quiz.levels).filter((x) => x.passed).length}/${TM.Tests.levels.length} tests passed`,
      }[n.id] || ''
    }</span></a>`;
    el.innerHTML = `
      <section class="hero card">
        <div class="hero-l">
                    <h2>${next ? 'Continue: <span>' + U.esc(next.title) + '</span>' : 'Curriculum complete. Keep sharpening.'}</h2>
          <p class="muted">${next ? `${next.level === 'C' ? 'Crypto track' : next.level === 0 ? 'Start Here' : 'Level ' + next.level} · Lesson ${next.id.replace('-', '.')} · ${next.topics.join(' · ')}` : 'Revisit tests, run scenarios and keep journaling your simulated trades.'}</p>
          <div class="btn-row">${next ? `<a class="btn btn-primary btn-lg" href="#lesson-${next.id}">${done ? 'Continue learning' : 'Start with the basics'}</a>` : ''}${firstTradeDue ? '<a class="btn btn-ghost" href="#guided">Your first practice trade (3 min)</a>' : '<a class="btn btn-ghost" href="#practice">Open the trading terminal</a>'}</div>
          ${firstTradeDue ? '<p class="small muted first-trade-note">New here? After a lesson or two, try one <b>guided practice trade</b>: pick a stop, size it to risk 1%, set a target, and get your decisions graded. Simulated money only.</p>' : ''}
          <div class="path-strip" aria-label="Your learning path">${TM.Lessons.LEVELS.filter((L) => L.id !== 'C')
            .map((L) => {
              const ls = TM.Lessons.ofLevel(L.id);
              const nd = ls.filter((l) => s.lessons[l.id] && s.lessons[l.id].done).length;
              const cur = next && next.level === L.id;
              const open = TM.Lessons.levelUnlocked(L.id);
              return `<a class="ps ${nd === ls.length ? 'done' : ''} ${cur ? 'cur' : ''} ${open ? '' : 'lock'}" href="#academy" title="${U.esc(L.name)}"><span class="muted">${L.id === 0 ? 'Start' : 'Level ' + L.id} ${open ? '' : '🔒'}</span><b>${L.icon} ${U.esc(L.name.replace('Start Here: ', ''))}</b><span class="xpbar"><i style="width:${(nd / ls.length) * 100}%"></i></span></a>`;
            })
            .join('')}</div>
        </div>
        <div class="hero-r">
          <div class="rank-big"><span class="rb-ic">${r.icon}</span><div><div class="muted small">Current rank</div><b>${r.name}</b><div class="xpbar xpbar-lg"><i style="width:${lp.pct.toFixed(1)}%"></i></div><div class="small muted">${s.xp} XP${nr ? ` · ${nr.xp - s.xp} XP to <b>${nr.name}</b>` : ' · Top rank'}</div></div></div>
          <div class="ranks-mini">${TM.Progress.RANKS.map((k, i) => `<span class="${i <= TM.Progress.rankIndex() ? 'on' : ''}" title="${k.name} (${k.xp} XP)">${k.icon}</span>`).join('')}</div>
        </div>
      </section>
      <div class="grid g3">
        <section class="card">
          <h3>Today’s goals <span class="pill">${d.streak || 0}-day streak</span></h3>
          <ul class="goals">${d.goals
            .map((g) => {
              const G = TM.Progress.GOALS[g];
              const cnt = (d.count && d.count[g]) || 0;
              return `<li class="${d.done[g] ? 'done' : ''}"><span class="gchk">${d.done[g] ? '✓' : ''}</span><span>${G.text}${G.need ? ` <span class="muted">(${Math.min(cnt, G.need)}/${G.need})</span>` : ''}</span>${G.href ? `<a class="btn btn-sm btn-ghost" href="${G.href}">Go</a>` : '<button class="btn btn-sm btn-ghost" data-coach>Ask</button>'}</li>`;
            })
            .join('')}</ul>
          <p class="tiny muted">+40 XP each, +60 bonus for all three. Goals reward learning and discipline, not trading volume.</p>
        </section>
        <section class="card">
          <h3>Simulated account</h3>
          <div class="kv"><span>Equity</span><b class="mono">${U.money(eq)}</b></div>
          <div class="kv"><span>Total P&L</span><b class="mono ${U.cls(eq - s.account.start)}">${U.smoney(eq - s.account.start)}</b></div>
          <div class="kv"><span>Today</span><b class="mono ${U.cls(eq - s.account.daily.start)}">${U.smoney(eq - s.account.daily.start)}</b></div>
          <div class="kv"><span>Open positions</span><b class="mono">${s.account.positions.length}</b></div>
          <div class="kv"><span>Closed trades (all modes)</span><b class="mono">${st.n}</b></div>
          <canvas class="spark" id="home-eq"></canvas>
        </section>
        <section class="card">
          <h3>Coach Nova recommends</h3>
          ${rec.length ? `<ul class="recs">${rec.map((x) => `<li><a href="#lesson-${x.l.id}"><b>${x.l.id.replace('-', '.')} ${U.esc(x.l.title)}</b><span class="muted small">Because ${x.why}.</span></a></li>`).join('')}</ul>` : '<p class="muted">You are all caught up!</p>'}
          <button class="btn btn-ghost btn-sm" data-coach>Ask the coach</button>
        </section>
      </div>
      ${['Learn', 'Trade', 'Track'].map((g) => `<div class="tile-g"><h4>${g}</h4><div class="tiles">${NAV.filter((n) => n.g === g).map(tile).join('')}</div></div>`).join('')}`;
    U.lineChart(el.querySelector('#home-eq'), s.account.equityCurve.map((p) => p.v), { baseline: s.account.start, empty: 'Your equity curve appears after you trade' });
    U.$$('[data-coach]', el).forEach((b) => (b.onclick = () => TM.Coach.toggle(true)));
    const off = TM.bus.on('progress', () => {});
    return { destroy: off };
  };

  /* ---------------- boot ---------------- */
  let started = false;
  async function start(user, fresh) {
    if (started) return;
    started = true;
    TM.Store.init(user.id);
    await TM.Auth.pullSave();
    if (user.name && (!S().name || fresh)) S().name = user.name;
    // language lives in the account settings so it follows sign-in; a guest's choice carries into a new account
    const savedLang = S().settings.lang;
    if (savedLang && savedLang !== TM.i18n.lang) return TM.i18n.set(savedLang);
    if (!savedLang && TM.i18n.lang !== 'en') {
      S().settings.lang = TM.i18n.lang;
      TM.Store.save();
    }
    TM.Pro.init();
    if (window.TMTrack) {
      TMTrack.uid = user.id;
      TMTrack.perSession('app_open');
      TMTrack.once('account_active', null, true); // first time this account is seen signed in (after email confirmation)
    }
    document.body.classList.toggle('reduce-motion', !!S().settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const params = new URLSearchParams(location.search);
    const intro = params.get('intro');
    const intent = params.get('intent');
    let completion = null;
    try {
      completion = JSON.parse(localStorage.getItem('tradeMastery.introComplete') || 'null');
    } catch (e) {}
    // a guest who finished lesson 1 on this device: bring that progress into the account (never over existing progress)
    const continuing = !!completion && (intro === 'continue' || intro === 'confirmed' || !location.hash || location.hash === '#home');
    let guestXP = 0;
    if (continuing) {
      if (!(S().lessons['0-1'] && S().lessons['0-1'].done)) {
        S().lessons['0-1'] = completion;
        guestXP = 80 + ((completion.quiz && completion.quiz.r) || 0) * 10;
      }
      TM.Store.saveNow();
      localStorage.removeItem('tradeMastery.introComplete');
      history.replaceState(null, '', location.pathname + '#lesson-0-2');
    } else {
      if (intro || intent) history.replaceState(null, '', location.pathname + location.hash);
      if (fresh || intro === 'confirmed') location.hash = '#home';
    }
    buildShell();
    TM.Coach.init();
    TM.Live.init();
    TM.Progress.daily();
    window.addEventListener('hashchange', route);
    route();
    document.body.classList.add('app-ready');
    setInterval(loop, 400);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') U.closeTopModal();
    });
    TM.bus.on('trade:recorded', updateTop);
    TM.bus.on('pro', () => {
      buildShell();
      route();
    });
    TM.bus.on('xp', updateTop);
    if (guestXP) TM.Progress.addXP(guestXP, 'Lesson 0.1 complete');
    if (continuing) {
      S().onboarded = true;
      U.toast('✓ Account ready and lesson 1 saved. On to lesson 2!', 'good', { ms: 5000 });
    } else if (intro === 'confirmed') {
      // email confirmed in a browser that doesn't have the guest progress (e.g. a different device)
      S().onboarded = true;
      U.toast("✓ Email confirmed, you're in! Finished lesson 1 in another browser? Jump straight to lesson 2.", 'good', { ms: 9000, action: { label: 'Lesson 2 →', fn: () => (location.hash = '#lesson-0-2') } });
    } else if (!S().onboarded && TM.Auth.linkType !== 'recovery') setTimeout(onboarding, 350);
    if (TM.Auth.linkType === 'recovery') setTimeout(newPasswordPrompt, 400);
    else if (intent === 'pro' && !TM.Pro.has()) setTimeout(() => TM.Pro.upgrade('Get the full academy and every simulator'), 500);
    TM.Progress.checkAchievements();
  }
  function newPasswordPrompt() {
    const body = U.el(`<form class="newpw"><p class="muted">You opened a password-reset link. Choose a new password for <b>${U.esc(TM.Auth.user.email)}</b>.</p>
      <label class="fld">New password<input type="password" id="np-pw" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters"></label>
      <div class="w-fb np-fb"></div></form>`);
    U.modal({
      title: 'Set a new password',
      body,
      actions: [
        { label: 'Later', cls: 'btn-ghost' },
        {
          label: 'Save password',
          cls: 'btn-primary',
          onClick: () => {
            const fb = body.querySelector('.np-fb');
            TM.Auth.updatePassword(body.querySelector('#np-pw').value).then((r) => {
              if (r.ok) {
                U.closeTopModal();
                U.toast('✓ Password updated.', 'good');
              } else {
                fb.className = 'w-fb np-fb show fb-bad';
                fb.textContent = r.msg;
              }
            });
            return false;
          },
        },
      ],
    });
  }
  /* Tap-to-confirm page for email links. Verifying only on a tap stops inbox link scanners from using up the link. */
  function verifyScreen() {
    const rec = TM.Auth.pendingVerify.type === 'recovery';
    // (the full-screen card covers the app; no logged-out class, so start() can show the app straight after)
    const box = TM.U.el(`<div class="verify-wrap"><div class="verify-card">
      <div class="verify-ic">${rec ? '🔑' : '✉️'}</div>
      <h1>${rec ? TM.t('Reset your password') : TM.t('One tap to finish')}</h1>
      <p>${rec ? 'Tap below to continue, then choose a new password.' : TM.t('Tap below to confirm your email. You’ll go straight to your next lesson.')}</p>
      <button class="btn btn-primary btn-lg" id="verify-go">${rec ? 'Continue to new password →' : TM.t('Confirm my email →')}</button>
      <p class="verify-msg tiny muted" role="status"></p>
    </div></div>`);
    document.body.appendChild(box);
    const go = box.querySelector('#verify-go');
    go.addEventListener('click', async () => {
      go.disabled = true;
      go.textContent = TM.t('Confirming…');
      const u = await TM.Auth.verifyPending();
      box.remove();
      if (u) start(u, true);
      else {
        const intro = new URLSearchParams(location.search).get('intro');
        TM.Login.show((x) => start(x, true), intro === 'reset' || intro === 'confirmed' ? 'in' : undefined);
      }
    });
  }

  async function boot() {
    const user = await TM.Auth.init();
    document.body.classList.remove('booting');
    if (user) start(user, !!TM.Auth.linkType);
    else if (TM.Auth.pendingVerify) verifyScreen();
    else {
      const params = new URLSearchParams(location.search);
      const intro = params.get('intro');
      if (intro === 'lesson' && location.hash === '#lesson-0-1') {
        TM.Store.initPreview();
        document.body.classList.add('intro-preview');
        const view = document.getElementById('view');
        TM.Views.lesson(view, '0-1', true);
        const back = view.querySelector('.lesson-top a');
        back.href = '/';
        back.textContent = TM.t('← Home');
        // guests can switch language from lesson 1; the choice moves into their account settings after sign-up
        back.insertAdjacentHTML('afterend', TM.i18n.picker('guest-lang'));
        view.querySelector('#guest-lang').onchange = (e) => TM.i18n.set(e.target.value);
        window.addEventListener('hashchange', () => location.reload());
      } else {
        if (window.TMTrack && intro === 'continue') TMTrack.perSession('signup_view');
        TM.Login.show((u) => start(u, true), intro === 'continue' ? params.get('tab') === 'in' ? 'in' : 'up' : intro === 'confirmed' || intro === 'reset' ? 'in' : undefined);
        // confirmed the email in another tab of this browser? pick up that session here too
        window.addEventListener('storage', (e) => {
          if (e.key === 'tradeMastery.session' && e.newValue && document.getElementById('auth')) setTimeout(() => location.reload(), 1500);
        });
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
