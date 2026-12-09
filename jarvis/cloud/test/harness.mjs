// Runs the real worker code in Node: SQLite stands in for D1, the real Workers AI is called over the REST API.
// Usage: CF_ACCOUNT=<id> node test/harness.mjs   (needs network access to api.cloudflare.com with auth)
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

import worker from "./bundle.mjs";

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync("schema.sql", "utf8"));
const stmt = (q) => ({ q, args: [], bind(...a) { this.args = a; return this; },
  async all() { return { results: sql.prepare(this.q).all(...this.args) }; },
  async first() { return sql.prepare(this.q).get(...this.args) ?? null; },
  async run() { const r = sql.prepare(this.q).run(...this.args); return { meta: { last_row_id: Number(r.lastInsertRowid) } }; } });
const DB = { prepare: stmt, async batch(list) { for (const s of list) await s.run(); } };
const AI = { async run(model, body) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT}/ai/run/${model}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!d.success) throw new Error(JSON.stringify(d.errors));
  return d.result;
} };
const env = { DB, AI, APP_URL: "https://example/" };
const pending = [];
const ctx = { waitUntil: (p) => pending.push(p) };
const settle = async () => { while (pending.length) await pending.shift(); };

const KEY = "test-key-0123456789abcdef";
sql.prepare("insert into users(key,settings,created) values(?,?,?)").run(KEY, JSON.stringify({ tz: "America/Toronto" }), Date.now() / 1000);
const call = async (path, body, method) => {
  const r = await worker.fetch(new Request("https://x" + path, { method: method || (body ? "POST" : "GET"),
    headers: { "X-Jarvis-Token": KEY, "X-Timezone": "America/Toronto" }, body: body ? JSON.stringify(body) : undefined }), env, ctx);
  return r;
};
async function say(text) {
  const r = await call("/api/chat", { message: text });
  const raw = await r.text();
  await settle();
  const evs = raw.split("\n\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)));
  const err = evs.find((e) => e.type === "error");
  if (err) throw new Error(err.text);
  const tools = evs.filter((e) => e.type === "tool" && e.status !== "running").map((e) => `${e.name}:${e.status}`);
  const reply = evs.find((e) => e.type === "done").text;
  console.log(`\nME: ${text}\nJARVIS${tools.length ? ` [${tools}]` : ""}: ${reply}`);
  return { reply, tools };
}

// auth
assert.equal((await worker.fetch(new Request("https://x/api/state"), env, ctx)).status, 401);
assert.match(await (await worker.fetch(new Request("https://x/"), env, ctx)).text(), /JARVIS_CLOUD = true/);

await say("yo jarvis, my name is Sam and my best friend is Ali");
let r = await say("remind me in 2 minutes to finish my math homework");
assert.ok(r.tools.includes("set_reminder:ok"), "reminder tool used");
r = await say("nah i aint doing that shit, im gonna play 2k instead");
r = await say("what do you know about me?");
const mems = await (await call("/api/memories")).json();
console.log("\nMEMORIES:", mems.map((m) => m.text));
assert.ok(mems.some((m) => /Ali/.test(m.text)), "learned best friend");

// reminder fires from cron
sql.prepare("update reminders set due=? where done=0").run(Date.now() / 1000 - 5);
await worker.scheduled({}, env, ctx); await settle();
const notes = await (await call("/api/poll?after=0")).json();
console.log("\nNOTIFICATIONS:", notes.map((n) => `${n.kind}: ${n.title} - ${n.body}`));
assert.ok(notes.some((n) => n.kind === "reminder" && /math/.test(n.body)), "reminder fired");

// random call
const c = await (await call("/api/checkin", {})).json();
console.log("\nCHECK-IN CALL:", c.text);
assert.ok(c.text.length > 5);
const st = await (await call("/api/state")).json();
console.log("\nmodel:", st.status.local.model, "| free AI used today ~", sql.prepare("select neurons from usage").get().neurons.toFixed(0), "neurons of 10000");
console.log("\nCLOUD HARNESS OK");
