// Differential test: JS mirror vs TM.Review.analyze (existing grade) vs SQL lb_score/lb_series.
const fs = require('fs'), vm = require('vm'), { execFileSync } = require('child_process');
const R = require('path').join(__dirname, '../../js/') ;
global.window = global; global.TM = {};
for (const f of ['core/util.js', 'core/trading.js', 'core/challenge.js']) vm.runInThisContext(fs.readFileSync(R + f, 'utf8'), { filename: f });
TM.t = (s) => s;
const C = TM.Challenge;
const sql = (q) => { fs.writeFileSync('/tmp/lbq.sql', q + ';'); fs.chmodSync('/tmp/lbq.sql', 0o644); return execFileSync('su', ['postgres', '-c', 'psql -v ON_ERROR_STOP=1 -d lbtest -At -f /tmp/lbq.sql'], { maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(); };
let rnd = 12345; const r = (n) => (rnd = (rnd * 1103515245 + 12345) % 2147483648) % n;
const weeks = [202601, 202650, 202652, 202653, 202701, 203012];
let cases = [], checked = 0, fails = 0;
for (const n of weeks) {
  const bars = C.series(n);
  const q = C.quote(bars);
  for (let k = 0; k < 250; k++) {
    const maxQ = Math.floor(C.BAL / q.ask);
    // mix of typical and boundary decisions: exact 1.05% / 2.05% risk, exact 2:1 and 1.2:1 targets
    const qty = [100, 50, 1, maxQ, 1 + r(maxQ)][r(5)];
    let stop = r(6) === 0 ? null : q.bid - 1 - r(Math.min(q.bid - 2, [40, 150, 600][r(3)]));
    if (stop != null && r(4) === 0) { // aim at exact thresholds
      const want = [10500, 20500, 10000, 50000][r(4)];
      const per = Math.floor(want / qty); if (per >= 1 && q.ask - per < q.bid && q.ask - per >= 1) stop = q.ask - per;
    }
    let target = r(4) === 0 ? null : q.ask + 1 + r([60, 200, 900][r(3)]);
    if (stop != null && target != null && r(3) === 0) target = q.ask + [2, 1.2][r(2)] * (q.ask - stop);
    if (target != null) target = Math.round(target);
    const exitBar = r(3) === 0 ? r(C.FWD) : null;
    if (!C.invalid(bars, { qty, stop, target, exitBar })) cases.push({ n, bars, qty, stop, target, exitBar });
  }
  // targets inside the forward range so take-profit exits are covered too
  const hi = Math.max(...bars.slice(C.HIST).map((b) => b.h));
  for (let k = 0; hi > q.ask + 1 && k < 40; k++) {
    const target = q.ask + 1 + r(hi - q.ask - 1), qty = 1 + r(Math.floor(C.BAL / q.ask)), stop = r(2) ? null : Math.max(1, q.bid - 1 - r(q.bid - 2));
    const exitBar = r(4) === 0 ? r(C.FWD) : null;
    if (!C.invalid(bars, { qty, stop, target, exitBar })) cases.push({ n, bars, qty, stop, target, exitBar });
  }
}
// SQL in one round trip
const vals = cases.map((c, i) => `(${i},array[${c.bars.flatMap((b) => [b.o, b.h, b.l, b.c])}],${c.qty},${c.stop ?? 'null'},${c.target ?? 'null'},${c.exitBar ?? 'null'})`).join(',');
const out = sql(`select i, public.lb_score(n,q,s,t,x)::text from (values ${vals}) v(i,n,q,s,t,x) order by i`).split('\n');
const reasons = {};
for (const line of out) {
  const i = +line.slice(0, line.indexOf('|')); const srv = JSON.parse(line.slice(line.indexOf('|') + 1)); const c = cases[i];
  const d = { qty: c.qty, stop: c.stop, target: c.target, exitBar: c.exitBar };
  const js = TM.Challenge.grade(c.bars, d);
  const rv = TM.Review.analyze(TM.Challenge.toTrade(c.bars, d, js));
  reasons[js.reason] = (reasons[js.reason] || 0) + 1;
  checked++;
  const keys = ['score', 'grade', 'points', 'sizing', 'plan', 'entry', 'exit', 'reason', 'at', 'pnl', 'risk', 'mfe'];
  const bad = keys.filter((k) => JSON.stringify(js[k]) !== JSON.stringify(srv[k]));
  if (JSON.stringify(js.lines) !== JSON.stringify(srv.lines)) bad.push('lines');
  if (rv.score !== js.score || rv.grade !== js.grade) bad.push(`analyze(${rv.score}${rv.grade} vs ${js.score}${js.grade})`);
  const planTrue = rv.plan.filter(([, v]) => v === true).length;
  if (planTrue !== js.plan) bad.push(`plan(${planTrue} vs ${js.plan})`);
  if (bad.length) { fails++; if (fails < 6) console.log('MISMATCH', c, bad, js, srv); }
}
// invalid decisions are rejected by both
const q0 = C.quote(C.series(202650));
for (const [d, code] of [[{ qty: 0 }, 'invalid_qty'], [{ qty: 1e6 }, 'invalid_qty'], [{ qty: 10, stop: q0.bid }, 'invalid_stop'], [{ qty: 10, target: q0.ask }, 'invalid_target'], [{ qty: 10, exitBar: 24 }, 'invalid_exit_bar']]) {
  let js = ''; try { C.grade(C.series(202650), d); } catch (e) { js = e.message; }
  let s = ''; try { sql(`select public.lb_score(array[${C.series(202650).flatMap((b) => [b.o, b.h, b.l, b.c])}], ${d.qty}, ${d.stop ?? 'null'}, ${d.target ?? 'null'}, ${d.exitBar ?? 'null'})`); } catch (e) { s = (e.stderr + '').includes(code) ? code : 'other'; }
  checked++; if (js !== code || s !== code) { fails++; console.log('VALIDATION', d, js, s); }
}
console.log(`differential: ${checked} cases, ${fails} mismatches, exits:`, reasons);
process.exit(fails ? 1 : 0);
