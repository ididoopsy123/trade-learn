/* TRADE MASTERY — weekly challenge: one shared scenario per ISO week, scored by the decision grade.
   The score is computed the same way here (instant practice runs and the replay) and in supabase/leaderboard.sql
   (the official, ranked score). Everything is integer cents so both agree exactly. The ranked chart comes from the
   server (only its history until the ranked attempt is in); series() here draws public practice charts for demo mode.
   Simulated money only. */
(function () {
  'use strict';
  const M = 2147483647;
  const HIST = 30,
    FWD = 24,
    BAL = 1000000, // $10,000 in cents
    HALF = 2; // half the bid/ask spread, cents
  const LS = 'tradeMastery.challenge';

  /* ISO week in UTC, e.g. { key: '2026-W50', n: 202650, ends: Date (next Monday 00:00 UTC) } */
  function week(now = new Date()) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const dow = d.getUTCDay() || 7;
    const ends = new Date(d.getTime() + (8 - dow) * 864e5);
    d.setUTCDate(d.getUTCDate() + 4 - dow);
    const y = d.getUTCFullYear();
    const w = Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
    return { key: `${y}-W${String(w).padStart(2, '0')}`, n: y * 100 + w, ends };
  }
  const weekN = (key) => +key.slice(0, 4) * 100 + +key.slice(6, 8);

  /* 54 daily bars {o,h,l,c} in cents for a public practice chart (same shape as the server's lb_bars) */
  function series(n) {
    let x = (n * 48271) % M || 1;
    const next = () => (x = (x * 48271) % M);
    const v = 20 + (next() % 31);
    let c = 4000 + (next() % 6001);
    const df = [-Math.floor(v / 6), Math.floor(v / 8), Math.floor(v / 4)][next() % 3];
    const bars = [];
    for (let i = 0; i < HIST + FWD; i++) {
      const drift = i < HIST ? Math.floor(v / 5) : df;
      const o = c;
      c = Math.max(100, o + Math.floor(((next() % 2001) * v) / 1000) - v + drift);
      const h = Math.max(o, c) + Math.floor((next() % (v + 1)) / 2);
      const l = Math.max(50, Math.min(o, c) - Math.floor((next() % (v + 1)) / 2));
      bars.push({ o, h, l, c });
    }
    return bars;
  }

  const fromFlat = (a) => Array.from({ length: a.length / 4 }, (_, i) => ({ o: a[i * 4], h: a[i * 4 + 1], l: a[i * 4 + 2], c: a[i * 4 + 3] }));
  const quote = (bars) => {
    const last = bars[HIST - 1].c;
    return { bid: last - HALF, ask: last + HALF, mid: last };
  };

  /* decisions → error code or null; mirrors the checks in lb_score() */
  function invalid(bars, d) {
    const q = quote(bars);
    if (!Number.isInteger(d.qty) || d.qty < 1 || d.qty * q.ask > BAL) return 'invalid_qty';
    if (d.stop != null && (!Number.isInteger(d.stop) || d.stop < 1 || d.stop >= q.bid)) return 'invalid_stop';
    if (d.target != null && (!Number.isInteger(d.target) || d.target <= q.ask)) return 'invalid_target';
    if (d.exitBar != null && (!Number.isInteger(d.exitBar) || d.exitBar < 0 || d.exitBar >= FWD)) return 'invalid_exit_bar';
    return null;
  }

  /* replay + score; mirrors lb_score(). Returns the same fields the server returns. */
  function grade(bars, d) {
    const err = invalid(bars, d);
    if (err) throw new Error(err);
    const e = quote(bars).ask;
    let ex = null,
      reason = 'session-end',
      at = FWD - 1,
      mfe = 0;
    for (let i = 0; i < FWD; i++) {
      const b = bars[HIST + i];
      mfe = Math.max(mfe, (b.h - e) * d.qty);
      if (d.stop != null && b.l <= d.stop) [ex, reason, at] = [d.stop, 'stop', i];
      else if (d.target != null && b.h >= d.target) [ex, reason, at] = [d.target, 'target', i];
      else if (d.exitBar === i) [ex, reason, at] = [b.c - HALF, 'manual', i];
      if (ex != null) break;
    }
    if (ex == null) ex = bars[HIST + FWD - 1].c - HALF;
    const pnl = (ex - e) * d.qty;
    const risk = d.stop == null ? null : (e - d.stop) * d.qty;
    const ok2 = risk != null && risk * 10000 <= 205 * BAL;
    const lines = [];
    const L = (c, p) => lines.push({ c, p });
    if (risk == null) L('nostop', -30);
    else if (risk * 10000 <= 105 * BAL) L('risk1', 10);
    else if (ok2) L('risk2', 5);
    else if (risk * 100 <= 5 * BAL) L('risk5', -15);
    else L('riskx', -28);
    if (risk != null && d.target != null) {
      if (d.target - e >= 2 * (e - d.stop)) L('rr2', 6);
      else if (10 * (d.target - e) >= 12 * (e - d.stop)) L('rrok', 0);
      else L('rrlow', -8);
    } else if (risk != null) L('notarget', 0);
    if (reason === 'target') L('xtarget', 6);
    else if (reason === 'stop') L(ok2 ? 'xstop' : 'xstop0', ok2 ? 4 : 0);
    else if (reason === 'manual') {
      if (pnl < 0 && risk != null && pnl * 100 < -115 * risk) L('xbigloss', -10);
      else if (pnl > 0 && risk != null && mfe > 2 * risk && pnl * 10 < 8 * risk) L('xgaveback', 0);
      else if (pnl > 0) L('xprofit', 2);
      else L('xmanual', 0);
    } else L('xend', 0);
    const score = Math.max(0, Math.min(100, lines.reduce((s, l) => s + l.p, 70)));
    const sizing = ok2 ? Math.max(0, 50 - Math.floor(Math.abs(risk - BAL / 100) / 200)) : 0;
    const plan = (d.stop != null) + ok2 + (risk != null && d.target != null) + 1 + (reason !== 'manual');
    const g = score >= 90 ? 'A' : score >= 78 ? 'B' : score >= 62 ? 'C' : score >= 45 ? 'D' : 'F';
    return { score, grade: g, points: score * 10 + sizing + plan * 10, sizing, plan, lines, entry: e, exit: ex, reason, at, pnl, risk, mfe };
  }

  /* a trade object in dollars that TM.Review.analyze / html understand (shows P&L next to the grade) */
  function toTrade(bars, d, res) {
    const q = quote(bars);
    const c = (v) => (v == null ? null : v / 100);
    return {
      id: 'ch-' + Date.now(),
      sym: 'WEEKLY',
      side: 'long',
      mode: 'challenge',
      qty: d.qty,
      entry: c(res.entry),
      exit: c(res.exit),
      stop: c(d.stop),
      origStop: c(d.stop),
      target: c(d.target),
      lev: 1,
      fees: 0,
      feeRate: 0,
      funding: 0,
      pnl: c(res.pnl),
      riskPlanned: c(res.risk),
      riskPct: res.risk == null ? null : res.risk / (BAL / 100), // one division of integers, so thresholds match the server exactly
      rrPlanned: d.stop != null && d.target != null ? (d.target - res.entry) / (res.entry - d.stop) : null,
      r: res.risk ? res.pnl / res.risk : null,
      mfe: c(res.mfe),
      exitReason: res.reason,
      entryQuote: { bid: c(q.bid), ask: c(q.ask), mid: c(q.mid) },
      exitQuote: res.reason === 'manual' || res.reason === 'session-end' ? { bid: c(res.exit), ask: c(res.exit + 2 * HALF), mid: c(res.exit + HALF) } : null,
      stopMoves: [],
    };
  }

  /* per-device memory of this week's runs (never sent anywhere): { week, best, runs, ranked } */
  const local = {
    get(wk) {
      try {
        const v = JSON.parse(localStorage.getItem(LS) || 'null');
        return v && v.week === wk ? v : { week: wk, best: null, runs: 0, ranked: null };
      } catch (e) {
        return { week: wk, best: null, runs: 0, ranked: null };
      }
    },
    set(v) {
      try {
        localStorage.setItem(LS, JSON.stringify(v));
      } catch (e) {}
    },
  };

  /* Practice rivals: simulated competitors, re-rolled each week. One beginner rival is always beatable
     by a planned trade (any stop at 2% risk or less with a target scores 850+). */
  const RIVALS = [
    ['maya_trades', 1052],
    ['jlin.charts', 1010],
    ['OwenK', 972],
    ['priya_r', 944],
    ['candle_cam', 911],
    ['dtorres', 884],
    ['sam.wu', 852],
    ['nora_b', 818],
    ['the_pullback', 779],
    ['ahmed.k', 741],
    ['lucasm', 702],
    ['rookie_rae', 640, true],
    ['ben_learns', 586],
    ['zoe.p', 521],
    ['kofi_a', 448],
  ];
  function rivals(n) {
    let x = (n * 16807) % M || 7;
    const next = () => (x = (x * 16807) % M);
    return RIVALS.map(([alias, base, beginner]) => ({ alias, points: Math.max(300, Math.min(1100, base + (next() % 37) - 18)), beginner: !!beginner, sim: true })).sort((a, b) => b.points - a.points);
  }

  /* standard competition ranking: ties share a rank; to_next = points to pass the next higher score */
  function rankOf(points, others) {
    const higher = others.filter((o) => o.points > points);
    const nxt = higher.length ? Math.min(...higher.map((o) => o.points)) : null;
    return { rank: higher.length + 1, total: others.length + 1, to_next: nxt == null ? null : nxt - points + 1 };
  }

  TM.Challenge = { HIST, FWD, BAL, HALF, week, weekN, series, fromFlat, quote, invalid, grade, toTrade, local, rivals, rankOf };
})();
