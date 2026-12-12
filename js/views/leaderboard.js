/* TRADE MASTERY — weekly challenge (#challenge) and leaderboard (#leaderboard).
   One shared scenario per week, scored by the decision grade. Official scores come from the server
   (supabase/leaderboard.sql); practice runs are scored in the browser and never sent. Free for everyone. */
(function () {
  'use strict';
  const U = TM.U;
  const C = TM.Challenge;
  const $ = (root, sel) => root.querySelector(sel);
  const d$ = (cents) => U.money(cents / 100);
  const sd$ = (cents) => U.smoney(cents / 100);
  const online = () => TM.Auth.mode() === 'supabase' && !!TM.Auth.user;

  const LINE = {
    nostop: 'No stop-loss: one bad move could take the whole account',
    risk1: 'Risk 1% of the account or less',
    risk2: 'Risk within 1–2% of the account',
    risk5: 'Risk 2–5% of the account: too big for one idea',
    riskx: 'Risk over 5% of the account: gambling-sized',
    rr2: 'Target at least 2× the risk',
    rrok: 'Target 1.2–2× the risk (no points; aim for 2:1)',
    rrlow: 'Target smaller than 1.2× the risk',
    notarget: 'No target set (no points)',
    xtarget: 'Exit: the target was hit. Plan executed',
    xstop: 'Exit: stopped out at the planned, small loss',
    xstop0: 'Exit: stopped out (no points: risk was over 2%)',
    xbigloss: 'Exit: closed by hand for more than the planned loss',
    xgaveback: 'Exit: closed by hand after giving back most of the gain (no points)',
    xprofit: 'Exit: closed by hand in profit',
    xmanual: 'Exit: closed by hand (no points)',
    xend: 'Exit: neither stop nor target hit in 24 days, closed at the end (no points)',
  };
  const REASON = { target: 'Target hit', stop: 'Stop hit', manual: 'Closed by hand', 'session-end': 'Closed at the end' };
  const ERR = {
    invalid_qty: 'Shares must be a whole number of at least 1, and cost no more than the $10,000 balance.',
    invalid_stop: 'The stop-loss must be below the current bid.',
    invalid_target: 'The target must be above your entry price.',
    invalid_exit_bar: 'Pick a day between 1 and 24.',
    week_over: 'This week’s challenge just ended and a new one started. Reload the page to play the new week.',
    sign_in_required: 'Sign in again to submit a ranked attempt.',
    alias_required: 'Choose an alias first.',
    alias_invalid: 'Use 3–20 letters, numbers, dots, dashes or underscores. No spaces or @.',
    alias_taken: 'That alias is taken. Try another.',
  };
  const errText = (e) => ERR[(e && e.message) || ''] || (/abort|network|fetch/i.test((e && e.message) || '') ? 'Could not reach the server. Check your connection and try again.' : 'Something went wrong. Please try again.');

  function countdown(ends) {
    const ms = Math.max(0, ends - Date.now());
    const d = Math.floor(ms / 864e5),
      h = Math.floor((ms % 864e5) / 36e5),
      m = Math.floor((ms % 36e5) / 6e4);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  }
  const weekLabel = (key) => 'Week ' + +key.slice(6) + ', ' + key.slice(0, 4);

  /* the score breakdown: what raised or lowered it */
  function breakdown(res) {
    const rows = [['Every attempt starts at', 700, 'base']]
      .concat(res.lines.map((l) => [TM.t(LINE[l.c] || l.c), l.p * 10, l.p > 0 ? 'up' : l.p < 0 ? 'down' : 'flat']))
      .concat([
        [res.sizing ? `Sizing bonus: risk ${d$(res.risk)}, ${d$(Math.abs(res.risk - C.BAL / 100))} from exactly 1%` : res.risk == null ? 'Sizing bonus: needs a stop-loss' : 'Sizing bonus: only when risk is 2% or less', res.sizing, res.sizing ? 'up' : 'flat'],
        [`Plan steps followed: ${res.plan} of 5`, res.plan * 10, 'up'],
      ]);
    return `<table class="ch-break"><tbody>${rows
      .map(([k, v, c]) => `<tr class="${c}"><td>${k}</td><td class="mono">${c === 'base' ? v : (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v)}</td></tr>`)
      .join('')}<tr class="tot"><td>Score</td><td class="mono">${res.points}</td></tr></tbody></table>`;
  }

  /* a card that names what the ranking is against; the simulated label travels with it when shared */
  function rankCard({ week, points, grade, rank, total, sim }) {
    const text = `Trade Mastery weekly challenge · ${weekLabel(week)} · ${points} points (grade ${grade})${rank ? ` · #${rank} of ${total}${sim ? ' vs simulated competitors' : ' players'}` : ''}`;
    const el = U.el(`<div class="lb-card">
      <div class="lb-card-top"><b>${weekLabel(week)}</b>${sim ? '<span class="sim-tag">Simulated competitors</span>' : '<span class="pill">Real players</span>'}</div>
      <div class="lb-card-n"><span class="mono">${points}</span><small>points · grade ${grade}</small></div>
      ${rank ? `<div class="lb-card-r">#${rank} <span class="muted">of ${total}${sim ? ' (practice rivals)' : ' players this week'}</span></div>` : ''}
      <button class="btn btn-ghost btn-sm" data-share>Share</button>
    </div>`);
    $(el, '[data-share]').onclick = async () => {
      const url = location.origin + location.pathname + '#challenge';
      try {
        if (navigator.share) await navigator.share({ text, url });
        else {
          await navigator.clipboard.writeText(text + ' ' + url);
          U.toast('Copied to the clipboard', 'good');
        }
      } catch (e) {}
    };
    return el;
  }

  /* ---------------- #challenge ---------------- */
  TM.Views.challenge = function (el) {
    const wk = C.week();
    let me = null; // server state (online)
    let bars = null; // {o,h,l,c} cents
    let ranked = false; // is the next run the scored one?
    let timer = null;
    let chart = null;
    const store = C.local.get(wk.key);

    el.innerHTML = `
      <section class="card ch-head">
        <div class="ch-head-t">
          <h2>Weekly challenge</h2>
          <span class="pill mono">${weekLabel(wk.key)}</span>
          <span class="muted small">New scenario in <b class="mono" id="ch-left">${countdown(wk.ends)}</b></span>
        </div>
        <p class="muted">Everyone gets the same chart, the same <b>$10,000</b> simulated balance and the same rules this week. Plan one trade, then the next 24 days play out. You are scored on your decisions (position size, stop, target, sticking to the plan), not on luck.</p>
        <div class="btn-row"><a class="btn btn-ghost btn-sm" href="#leaderboard">See the leaderboard</a></div>
      </section>
      <div id="ch-done"></div>
      <div class="ch-grid">
        <section class="card ch-chart"><div class="ch-box"></div><p class="tiny muted" id="ch-cap">Daily chart · 30 days of history. Buyers pay the ask; there are no fees.</p></section>
        <aside class="card ch-ticket" id="ch-ticket"><p class="muted">Loading this week’s scenario…</p></aside>
      </div>
      <section id="ch-result" aria-live="polite"></section>`;

    const leftT = setInterval(() => ($(el, '#ch-left').textContent = countdown(wk.ends)), 30000);

    function drawChart(n, lines, marks) {
      if (!chart) chart = new TM.Chart($(el, '.ch-box'), { height: window.innerWidth < 700 ? 280 : 380, volume: false, symbol: 'WEEKLY', zoomButtons: false, interactive: false, timeMode: 'day', watermark: 'SIMULATED' });
      const t0 = Math.floor(wk.ends / 1000) - 60 * 86400;
      chart.setData(bars.slice(0, n).map((b, i) => ({ t: t0 + i * 86400, o: b.o / 100, h: b.h / 100, l: b.l / 100, c: b.c / 100, v: 0 })), { fit: true, fitBars: 60 });
      chart.setLines(lines || []);
      chart.setMarkers(marks || []);
    }

    function ticket() {
      const q = C.quote(bars);
      const maxQ = Math.floor(C.BAL / q.ask);
      const box = $(el, '#ch-ticket');
      box.innerHTML = `
        <h3>${ranked ? 'Your ranked attempt' : 'Practice run'} ${ranked ? '<span class="pill pill-real">Counts once</span>' : '<span class="pill">Unranked</span>'}</h3>
        <p class="small muted">${
          ranked
            ? 'This is your one scored attempt this week. Unranked practice runs open right after it.'
            : online()
              ? 'Practice as often as you like. Practice runs are never sent or ranked.'
              : 'Demo accounts practise on a public chart. Sign in with an online account to play the ranked chart.'
        }</p>
        <div class="kv"><span>Bid / Ask</span><b class="mono">${U.price(q.bid / 100)} / ${U.price(q.ask / 100)}</b></div>
        <div class="kv"><span>Balance</span><b class="mono">$10,000.00</b></div>
        <label class="fld">Shares to buy <span class="muted small">(max ${maxQ})</span><input id="ch-q" type="number" inputmode="numeric" min="1" max="${maxQ}" step="1" placeholder="e.g. 50"></label>
        <label class="fld">Stop-loss price<input id="ch-s" type="number" inputmode="decimal" step="0.01" placeholder="below ${U.price(q.bid / 100)}"></label>
        <label class="fld">Take-profit price<input id="ch-t" type="number" inputmode="decimal" step="0.01" placeholder="above ${U.price(q.ask / 100)}"></label>
        <label class="fld">Time exit<select id="ch-x"><option value="">Hold to stop or target</option>${[5, 10, 15, 20].map((d) => `<option value="${d - 1}">Close by hand after day ${d}</option>`).join('')}</select></label>
        <div class="ch-calc" id="ch-calc"></div>
        <p class="ch-err" id="ch-err" role="alert" hidden></p>
        <button class="btn btn-primary btn-lg ch-go" id="ch-go">${ranked ? 'Submit my plan and play' : 'Play the 24 days'}</button>`;
      const num = (id) => {
        const v = $(box, id).value.trim();
        return v === '' ? null : +v;
      };
      const read = () => {
        const qty = num('#ch-q'),
          s = num('#ch-s'),
          t = num('#ch-t'),
          x = $(box, '#ch-x').value;
        return { qty: qty == null ? NaN : qty, stop: s == null ? null : Math.round(s * 100), target: t == null ? null : Math.round(t * 100), exitBar: x === '' ? null : +x };
      };
      const sync = () => {
        const d = read();
        const risk = d.stop != null && d.qty > 0 ? (q.ask - d.stop) * d.qty : null;
        const rr = d.stop != null && d.target != null && q.ask > d.stop ? (d.target - q.ask) / (q.ask - d.stop) : null;
        const pct = risk != null ? risk / (C.BAL / 100) : null;
        $(box, '#ch-calc').innerHTML = `
          <div class="kv"><span>Cost</span><b class="mono">${d.qty > 0 ? d$(d.qty * q.ask) : '—'}</b></div>
          <div class="kv"><span>Risk if stopped</span><b class="mono ${pct == null ? '' : pct <= 2.05 ? 'up' : 'down'}">${risk != null && risk > 0 ? `${d$(risk)} (${pct.toFixed(2)}%)` : '—'}</b></div>
          <div class="kv"><span>Reward : risk</span><b class="mono ${rr == null ? '' : rr >= 2 ? 'up' : rr < 1.2 ? 'down' : ''}">${rr != null && rr > 0 ? rr.toFixed(2) + ' : 1' : '—'}</b></div>`;
        const lines = [{ id: 'e', price: q.ask / 100, color: '#c6f432', label: 'Entry' }];
        if (d.stop) lines.push({ id: 's', price: d.stop / 100, color: '#ff5d6c', label: 'Stop' });
        if (d.target) lines.push({ id: 't', price: d.target / 100, color: '#3ddc97', label: 'Target' });
        chart.setLines(lines);
      };
      box.addEventListener('input', sync);
      sync();
      $(box, '#ch-go').onclick = async () => {
        const d = read();
        const err = C.invalid(bars, d);
        const errEl = $(box, '#ch-err');
        if (err) {
          errEl.hidden = false;
          errEl.textContent = ERR[err];
          return;
        }
        errEl.hidden = true;
        const go = $(box, '#ch-go');
        go.disabled = true;
        if (!ranked) return play(d, C.grade(bars, d), null);
        go.textContent = 'Scoring on the server…';
        try {
          const res = await TM.Auth.rpc('lb_submit', { p_week: wk.key, p_qty: d.qty, p_stop: d.stop, p_target: d.target, p_exit_bar: d.exitBar });
          bars = C.fromFlat(res.bars);
          if (res.duplicate) U.toast('You already used this week’s ranked attempt. Showing that result.', 'info');
          me = Object.assign(me || {}, { attempt: res });
          play({ qty: res.qty, stop: res.stop, target: res.target, exitBar: res.exit_bar }, res, res);
        } catch (e) {
          go.disabled = false;
          go.textContent = 'Submit my plan and play';
          errEl.hidden = false;
          errEl.textContent = errText(e);
        }
      };
    }

    /* replay the 24 days, then show the result */
    function play(d, res, official) {
      $(el, '#ch-result').innerHTML = '';
      const lines = [{ id: 'e', price: res.entry / 100, color: '#c6f432', label: 'Entry' }];
      if (d.stop) lines.push({ id: 's', price: d.stop / 100, color: '#ff5d6c', label: 'Stop' });
      if (d.target) lines.push({ id: 't', price: d.target / 100, color: '#3ddc97', label: 'Target' });
      const marks = [{ i: C.HIST - 1, kind: 'buy', text: 'Buy' }];
      const end = C.HIST + res.at;
      const done = () => {
        drawChart(C.HIST + C.FWD, lines, marks.concat([{ i: end, kind: 'sell', price: res.exit / 100, text: REASON[res.reason] }]));
        $(el, '#ch-cap').textContent = `The 24 days after your entry. ${REASON[res.reason]} on day ${res.at + 1}.`;
        result(d, res, official);
      };
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) return done();
      let n = C.HIST;
      timer = setInterval(() => {
        n++;
        drawChart(n, lines, marks);
        if (n >= C.HIST + C.FWD) {
          clearInterval(timer);
          timer = null;
          done();
        }
      }, 90);
    }

    function result(d, res, official) {
      const rv = TM.Review.analyze(C.toTrade(bars, d, res));
      const rivals = C.rivals(wk.n);
      const local = C.local.get(wk.key);
      if (!official) {
        local.runs++;
        if (res.points > (local.best || 0)) [local.best, local.bestGrade] = [res.points, res.grade];
        C.local.set(local);
      }
      const vsR = C.rankOf(res.points, rivals);
      const above = rivals.filter((r) => r.points > res.points).slice(-1)[0];
      let standing;
      if (official) {
        standing = res.ranked
          ? `<p class="ch-rank"><b>#${res.rank}</b> of ${res.total} on this week’s board. ${res.to_next ? `<b class="mono">${res.to_next}</b> more points would move you up one spot.` : 'You’re at the top.'}</p>`
          : `<p class="ch-rank">You’re not on the public board. <a href="#leaderboard">Join with an alias</a> to see your rank. Your score is saved either way.</p>`;
      } else {
        standing = `<p class="ch-rank">Practice score, not ranked. Against the practice rivals (<span class="sim-tag">Simulated competitors</span>) it would place <b>#${vsR.rank}</b> of ${vsR.total}${above ? `; <b class="mono">${vsR.to_next}</b> more points passes ${U.esc(above.alias)}` : ''}.</p>`;
      }
      const box = U.el(`<div class="card ch-res">
        <div class="ch-res-top">
          <div class="rv-grade g-${res.grade}">${res.grade}<small>${TM.t('decision grade')}</small></div>
          <div>
            <div class="ch-pts"><span class="mono">${res.points}</span> <span class="muted">points${official ? '' : ' (practice)'}</span></div>
            <div class="rv-out ${U.cls(res.pnl)}">Simulated P&L ${sd$(res.pnl)} <span class="pill">${REASON[res.reason]}</span></div>
            ${standing}
          </div>
        </div>
        <h4>What raised or lowered your score</h4>
        ${breakdown(res)}
        <details class="ch-rv"><summary>Full trade review: grade, simulated P&L and fills</summary>${TM.Review.html(C.toTrade(bars, d, res), rv)}</details>
        <div class="btn-row"><a class="btn btn-primary" href="#leaderboard">See the leaderboard</a><button class="btn btn-ghost" id="ch-again">Practice again (unranked)</button></div>
      </div>`);
      const card = rankCard(official ? { week: wk.key, points: res.points, grade: res.grade, rank: res.ranked ? res.rank : null, total: res.total, sim: false } : { week: wk.key, points: res.points, grade: res.grade, rank: vsR.rank, total: vsR.total, sim: true });
      box.appendChild(card);
      const again = () => {
        ranked = false;
        drawChart(C.HIST);
        $(el, '#ch-cap').textContent = 'Daily chart · 30 days of history. Buyers pay the ask; there are no fees.';
        ticket();
        $(el, '#ch-ticket').scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      $(box, '#ch-again').onclick = again;
      // the plan just played: the ticket now says what happened and offers a practice run
      const tk = $(el, '#ch-ticket');
      tk.innerHTML = `<h3>${official ? 'Ranked attempt used' : 'Practice run done'}</h3><p class="small muted">${official ? 'Your score is saved. Practise on the same chart as often as you like; practice runs are never ranked.' : 'Try a different size, stop or target and compare the score.'}</p><button class="btn btn-ghost ch-go" id="ch-again2">Practice again (unranked)</button>`;
      $(tk, '#ch-again2').onclick = again;
      const out = $(el, '#ch-result');
      out.innerHTML = '';
      out.appendChild(box);
      if (official) showDone();
      out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }

    /* compact note of the ranked result above the practice ticket */
    function showDone() {
      const a = me && me.attempt;
      $(el, '#ch-done').innerHTML = a ? `<div class="card ch-done"><span>Your ranked attempt this week: <b class="mono">${a.points}</b> points, grade <b>${a.grade}</b>, ${sd$(a.pnl)} simulated.</span><a class="btn btn-ghost btn-sm" href="#leaderboard">Leaderboard</a></div>` : '';
    }

    async function load() {
      if (online()) {
        try {
          me = await TM.Auth.rpc('lb_me');
          bars = C.fromFlat(me.bars);
          ranked = !me.attempt;
        } catch (e) {
          $(el, '#ch-ticket').innerHTML = `<p class="ch-err">${U.esc(errText(e))}</p><button class="btn btn-ghost" id="ch-retry">Try again</button>`;
          $(el, '#ch-retry').onclick = load;
          return;
        }
      } else {
        bars = C.series(wk.n);
        ranked = false;
      }
      drawChart(C.HIST);
      ticket();
      showDone();
    }
    load();
    return {
      destroy() {
        clearInterval(leftT);
        if (timer) clearInterval(timer);
        if (chart && chart.destroy) chart.destroy();
      },
    };
  };

  /* ---------------- #leaderboard ---------------- */
  TM.Views.leaderboard = function (el) {
    const wk = C.week();
    let tab = 'real';
    try {
      tab = sessionStorage.getItem('tm.lbTab') || 'real';
    } catch (e) {}
    el.innerHTML = `
      <section class="card lb-head">
        <div>
          <h2>Leaderboard</h2>
          <p class="muted">${weekLabel(wk.key)} · the board resets with a new scenario in <b class="mono">${countdown(wk.ends)}</b> (Monday 00:00 UTC). Ranked by the weekly challenge score: your decision grade, sizing and plan.</p>
        </div>
        <a class="btn btn-primary" href="#challenge" id="lb-play">Play this week’s challenge</a>
      </section>
      <div class="tabs lb-tabs" role="tablist">
        <button role="tab" id="t-real" aria-controls="lb-real">This week</button>
        <button role="tab" id="t-sim" aria-controls="lb-sim">Practice rivals <span class="sim-tag">Simulated competitors</span></button>
      </div>
      <section class="card lb-panel" id="lb-real" role="tabpanel" aria-labelledby="t-real"></section>
      <section class="card lb-panel" id="lb-sim" role="tabpanel" aria-labelledby="t-sim"></section>`;

    const setTab = (t) => {
      tab = t;
      try {
        sessionStorage.setItem('tm.lbTab', t);
      } catch (e) {}
      ['real', 'sim'].forEach((k) => {
        $(el, '#t-' + k).setAttribute('aria-selected', String(k === t));
        $(el, '#t-' + k).classList.toggle('on', k === t);
        $(el, '#lb-' + k).hidden = k !== t;
      });
    };
    $(el, '#t-real').onclick = () => setTab('real');
    $(el, '#t-sim').onclick = () => setTab('sim');
    setTab(tab);

    const row = (r) => `<tr class="${r.me ? 'me' : ''}"><td class="mono">${r.rank}</td><td>${U.esc(r.alias)}${r.me ? ' <span class="pill pill-real">You</span>' : ''}${r.beginner ? ' <span class="pill">Beginner rival</span>' : ''}${r.next ? ' <span class="pill pill-ok">Your next rival</span>' : ''}</td><td>${r.grade || ''}</td><td class="mono">${r.points}</td></tr>`;
    const table = (rows, sim) => `<table class="lb-table"><thead><tr><th>#</th><th>${sim ? 'Rival' : 'Alias'}</th><th>${sim ? '' : 'Grade'}</th><th>Points</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`;

    /* ---- real players ---- */
    async function real() {
      const box = $(el, '#lb-real');
      if (TM.Auth.mode() !== 'supabase') {
        box.innerHTML = `<h3>This week</h3><p class="muted">The real board needs online accounts, and this copy of Trade Mastery runs demo accounts saved on this device. Practise on the public chart and compare yourself with the practice rivals instead.</p>`;
        return;
      }
      box.innerHTML = '<p class="muted">Loading this week’s board…</p>';
      let board, me;
      try {
        [board, me] = await Promise.all([TM.Auth.rpc('lb_board', { p_week: wk.key }), online() ? TM.Auth.rpc('lb_me') : null]);
      } catch (e) {
        box.innerHTML = `<p class="ch-err">${U.esc(errText(e))}</p><button class="btn btn-ghost" id="lb-retry">Try again</button>`;
        $(box, '#lb-retry').onclick = real;
        return;
      }
      if (me && me.attempt) $(el, '#lb-play').textContent = 'See your result';
      const few = board.total < 5;
      box.innerHTML = `
        <h3>This week <span class="muted small">${board.total} ${board.total === 1 ? 'player' : 'players'} so far</span></h3>
        ${few ? `<p class="lb-empty"><b>Be one of the first to set a score this week.</b> ${board.total ? 'Only a few people have joined the board so far.' : 'Nobody has joined the board yet.'}</p>` : ''}
        ${board.rows.length ? table(board.rows, false) : ''}
        <div class="lb-you" id="lb-you"></div>
        <div class="lb-opt" id="lb-opt"></div>`;
      if (!me) return;
      const you = $(box, '#lb-you');
      if (me.attempt && me.ranked) you.innerHTML = `<p>You’re <b>#${me.rank}</b> of ${me.total} with <b class="mono">${me.attempt.points}</b> points. ${me.to_next ? `<b class="mono">${me.to_next}</b> more points would move you up one spot.` : 'You’re at the top.'} One scored attempt per week, so use the practice runs to prepare for next week.</p>`;
      else if (me.attempt) you.innerHTML = `<p>Your score this week: <b class="mono">${me.attempt.points}</b> points (grade ${me.attempt.grade}). Join the board below to see your rank.</p>`;
      else you.innerHTML = `<p class="muted">You haven’t played this week’s ranked attempt yet.</p>`;
      opt(me);
    }

    function opt(me) {
      const box = $(el, '#lb-opt');
      box.innerHTML = me.opt_in
        ? `<div class="lb-opt-in"><p>You’re on the board as <b>${U.esc(me.alias)}</b>.</p><div class="btn-row"><button class="btn btn-ghost btn-sm" id="lb-leave">Leave the board</button><button class="btn btn-ghost btn-sm" id="lb-clear">Remove my public name</button></div></div>`
        : `<h4>Show your score on the board</h4>
           <p class="small">Not on the board, you still compete: your score and standing are shown only to you.</p>
           <p class="small muted">Off until you join. Only your alias, grade and points are shown, never your email or name. You can leave any time and your row disappears straight away.</p>
           <div class="lb-join"><label class="fld">Alias<input id="lb-alias" maxlength="20" autocomplete="off" spellcheck="false" placeholder="e.g. steady_trader" value="${U.esc(me.alias || '')}"></label><button class="btn btn-primary" id="lb-join">Join the board</button></div>
           <p class="ch-err" id="lb-err" role="alert" hidden></p>`;
      const set = async (on) => {
        const err = $(box, '#lb-err');
        const btn = $(box, on === 'clear' ? '#lb-clear' : on ? '#lb-join' : '#lb-leave');
        btn.disabled = true;
        try {
          const a = on === true ? $(box, '#lb-alias').value.trim() : null;
          if (on && /@/.test(a)) throw new Error('alias_invalid');
          if (on === 'clear') await TM.Auth.rpc('lb_clear_player');
          else await TM.Auth.rpc('lb_set_player', { p_opt_in: on, p_alias: a });
          U.toast(on === 'clear' ? 'Public name removed. Your score stays private.' : on ? 'You’re on this week’s board' : 'You left the board', 'good');
          real();
        } catch (e) {
          btn.disabled = false;
          if (err) {
            err.hidden = false;
            err.textContent = errText(e);
          } else U.toast(errText(e), 'bad');
        }
      };
      if (me.opt_in) {
        $(box, '#lb-leave').onclick = () => set(false);
        $(box, '#lb-clear').onclick = () => set('clear');
      }
      else $(box, '#lb-join').onclick = () => set(true);
    }

    /* ---- practice rivals (simulated) ---- */
    function sim() {
      const box = $(el, '#lb-sim');
      const local = C.local.get(wk.key);
      const rivals = C.rivals(wk.n);
      const mine = local.best;
      const all = rivals.map((r) => Object.assign({}, r));
      if (mine != null) all.push({ alias: 'You (best practice run)', points: mine, me: true });
      all.sort((a, b) => b.points - a.points || (a.me ? -1 : 0));
      all.forEach((r) => (r.rank = 1 + all.filter((o) => o.points > r.points).length));
      // the rival to chase: the closest one above you, or the beginner rival if you haven't played yet
      const nextR = mine != null ? all.filter((r) => !r.me && r.points > mine).slice(-1)[0] : all.find((r) => r.beginner);
      if (nextR) nextR.next = true;
      box.innerHTML = `
        <div class="lb-sim-h"><h3>Practice rivals</h3><span class="sim-tag">Simulated competitors</span></div>
        <p class="small muted">These are not real people. They are computer-made scores for practice, refreshed each week, so you always have someone to beat. <b>rookie_rae</b> is the beginner rival: any trade with a stop at 2% risk or less and a 2:1 target beats them.</p>
        ${table(all, true)}
        <div id="lb-sim-card"></div>
        ${mine == null ? '<p class="muted small">Play a practice run to see where you would place.</p>' : ''}`;
      if (mine != null) {
        const me = all.find((r) => r.me);
        $(box, '#lb-sim-card').appendChild(rankCard({ week: wk.key, points: mine, grade: local.bestGrade || '—', rank: me.rank, total: all.length, sim: true }));
      }
    }

    real();
    sim();
    return {};
  };
})();
