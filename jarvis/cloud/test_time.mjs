// node test_time.mjs : checks the cloud worker's time-zone math
import assert from "node:assert/strict";
import { parseWhen, fmt, nextRepeat, fromLocal, localParts, ftsQuery, nextCheckin } from "./test/bundle.mjs";
const tz = "America/Toronto";
const base = fromLocal(2026, 2, 1, 10, 0, tz); // Mar 1 2026 10:00 EST
assert.equal(new Date(base * 1000).toISOString(), "2026-03-01T15:00:00.000Z");
assert.equal(parseWhen("in 10 minutes", tz, base), base + 600);
assert.equal(parseWhen("2026-03-01T15:30", tz, base), base + 5.5 * 3600);
assert.equal(parseWhen("3pm", tz, base), base + 5 * 3600);
assert.equal(parseWhen("9:00", tz, base), base + 23 * 3600); // already passed -> tomorrow
assert.equal(parseWhen("tomorrow 8am", tz, base), base + 22 * 3600);
assert.equal(parseWhen("2026-03-01T15:00:00Z", tz, base), Date.parse("2026-03-01T15:00:00Z") / 1000);
assert.throws(() => parseWhen("someday", tz, base));
// DST: Mar 8 2026 clocks spring forward; daily 9am stays 9am local
const d = nextRepeat(fromLocal(2026, 2, 7, 9, 0, tz), "daily", tz);
assert.deepEqual([localParts(d, tz).d, localParts(d, tz).h], [8, 9]);
assert.equal(localParts(nextRepeat(fromLocal(2026, 2, 6, 9, 0, tz), "weekdays", tz), tz).d, 9); // Fri -> Mon
assert.equal(localParts(nextRepeat(fromLocal(2026, 0, 31, 9, 0, tz), "monthly", tz), tz).d, 28);
assert.match(fmt(parseWhen("in 1 minutes", tz), tz), /^today /);
assert.equal(ftsQuery("what is my dog's name"), '"dog" OR "name"');
for (let i = 0; i < 200; i++) {
  const u = { s: { tz, checkins_per_day: 3 } };
  const h = localParts(nextCheckin(u, base + i * 1800), tz).h;
  assert.ok(h >= 10 && h < 21, "check-in outside waking hours: " + h);
}
console.log("time tests OK");
