// Runs the real worker code in Node: SQLite stands in for D1, the real Workers AI is called over the REST API.
// Usage: CF_ACCOUNT=<id> node test/harness.mjs   (needs network access to api.cloudflare.com with auth)
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

import worker from "./bundle.mjs";

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync("schema.sql", "utf8"));
const stmt = (q) => ({ q, args: [], bind(...a) { this.args = a; return this; },
  async all() { return { results: sql.prepare(this.q).all(...this.args) }; },
  async first() { return sql.prepare(this.q).get(...this.args) ?? null; },
  async run() { const r = sql.prepare(this.q).run(...this.args); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }; } });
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

// fake Twilio: records what JARVIS sends, so real calls/texts are checked without spending credit
Object.assign(env, { TWILIO_SID: "ACtest", TWILIO_TOKEN: "tok", TWILIO_FROM: "+15550001111" });
const twilioSent = [], tgSent = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  if (String(url).startsWith("https://api.telegram.org/")) {
    const method = String(url).split("/").pop(), body = JSON.parse(init.body || "{}");
    tgSent.push({ method, ...body });
    return Response.json({ ok: true, result: method === "getMe" ? { username: "test_jarvis_bot" } : true });
  }
  if (!String(url).startsWith("https://api.twilio.com/")) return realFetch(url, init);
  const params = Object.fromEntries(new URLSearchParams(init.body ? String(init.body) : ""));
  twilioSent.push({ url: String(url), method: init.method, ...params });
  if (String(url).includes("IncomingPhoneNumbers.json?")) return Response.json({ incoming_phone_numbers: [{ sid: "PN1" }] });
  return Response.json({ sid: "X" + twilioSent.length });
};
assert.equal((await call("/api/settings", { phone_number: "416 555 0123" })).status, 200);
assert.equal((await (await call("/api/settings")).json()).phone_number, "+14165550123");
await settle();
let intro = twilioSent.filter((x) => x.url.endsWith("Calls.json"));
console.log("\nINTRO CALL:", intro[0]?.Twiml.match(/<Say[^>]*>([^<]*)/)?.[1]);
assert.equal(intro.length, 1, "intro call placed once on registering");
await call("/api/settings", { phone_number: "+1 416 555 0123" }); await settle();
await worker.scheduled({}, env, ctx); await settle();
assert.equal(twilioSent.filter((x) => x.url.endsWith("Calls.json")).length, 1, "no second intro for the same number");
assert.equal((await call("/api/settings", { phone_number: "12" })).status, 400);
await call("/api/settings", { reminder_calls: true });
const hook = async (path, fields, sign = true) => {
  const url = "https://example/" + path, body = new URLSearchParams(fields);
  const sig = createHmac("sha1", env.TWILIO_TOKEN).update(url + [...body.keys()].sort().map((k) => k + body.get(k)).join("")).digest("base64");
  const r = await worker.fetch(new Request(url, { method: "POST", body, headers: { "X-Twilio-Signature": sign ? sig : "nope",
    "Content-Type": "application/x-www-form-urlencoded" } }), env, ctx);
  await settle();
  return { status: r.status, text: await r.text() };
};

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
const texted = twilioSent.filter((x) => x.url.endsWith("Messages.json")), called = twilioSent.filter((x) => x.url.endsWith("Calls.json"));
assert.ok(texted.some((x) => x.To === "+14165550123" && /math/.test(x.Body)), "reminder texted");
assert.ok(called.some((x) => /math/.test(x.Twiml) && /<Gather input="speech"/.test(x.Twiml)), "reminder called and listens");
assert.ok(twilioSent.some((x) => x.url.endsWith("IncomingPhoneNumbers/PN1.json") && x.VoiceUrl === "https://example/twilio/voice"), "webhooks configured");
console.log("\nNOTIFICATIONS:", notes.map((n) => `${n.kind}: ${n.title} - ${n.body}`));
assert.ok(notes.some((n) => n.kind === "reminder" && /math/.test(n.body)), "reminder fired");

// random call
const c = await (await call("/api/checkin", {})).json();
console.log("\nCHECK-IN CALL:", c.text);
assert.ok(c.text.length > 5);
assert.ok(twilioSent.filter((x) => x.url.endsWith("Calls.json")).length > called.length, "check-in placed a real call");

// texting and talking back on a call
assert.equal((await hook("twilio/sms", { From: "+14165550123", To: "+15550001111", Body: "hi" }, false)).status, 403);
let h = await hook("twilio/sms", { From: "+14165550123", To: "+15550001111", Body: "yo what reminders do i have" });
console.log("\nTEXT REPLY:", h.text);
assert.match(h.text, /<Message>[^<]{3,}<\/Message>/);
h = await hook("twilio/voice", { From: "+15550001111", To: "+14165550123", SpeechResult: "nah I'm not doing my homework" });
console.log("\nCALL REPLY:", h.text);
assert.match(h.text, /<Gather input="speech"[^>]*><Say voice="Polly.Brian-Neural">[^<]{3,}</);
h = await hook("twilio/voice", { From: "+19998887777", To: "+15550001111" });
assert.match(h.text, /isn't linked/);
const st = await (await call("/api/state")).json();
console.log("\nmodel:", st.status.local.model, "| free AI used today ~", sql.prepare("select neurons from usage").get().neurons.toFixed(0), "neurons of 10000");
// Telegram: linking, chatting, notifications
env.TELEGRAM_TOKEN = "123:abc";
await worker.scheduled({}, env, ctx); await settle();
const wh = tgSent.find((x) => x.method === "setWebhook");
assert.equal(wh.url, "https://example/telegram");
assert.equal((await call("/api/status")).status, 200);
assert.equal((await (await call("/api/status")).json()).telegram_bot, "test_jarvis_bot");
const tgHook = async (message, secret = wh.secret_token) => {
  const r = await worker.fetch(new Request("https://example/telegram", { method: "POST", body: JSON.stringify({ message }),
    headers: { "X-Telegram-Bot-Api-Secret-Token": secret } }), env, ctx);
  await settle(); return r.status;
};
assert.equal(await tgHook({ chat: { id: 42 }, text: "hi" }, "wrong"), 403);
await tgHook({ chat: { id: 42 }, text: "hi" });
assert.match(tgSent.at(-1).text, /don't know you/);
await tgHook({ chat: { id: 42 }, text: "/start " + KEY });
assert.match(tgSent.at(-1).text, /Locked in/);
await tgHook({ chat: { id: 42 }, text: "yo whats my best friends name" });
console.log("\nTELEGRAM REPLY:", tgSent.at(-1).text);
assert.ok(tgSent.at(-1).chat_id === 42 && /Ali/.test(tgSent.at(-1).text), "telegram chat works with memory");
const smsBefore = twilioSent.filter((x) => x.url.endsWith("Messages.json")).length;
await call("/api/reminders", { text: "drink water", when: "in 1 minute" });
sql.prepare("update reminders set due=? where done=0").run(Date.now() / 1000 - 5);
await worker.scheduled({}, env, ctx); await settle();
assert.ok(tgSent.some((x) => /drink water/.test(x.text || "")), "reminder sent on telegram");
assert.equal(twilioSent.filter((x) => x.url.endsWith("Messages.json")).length, smsBefore, "no paid SMS when telegram is linked");
console.log("\nCLOUD HARNESS OK");
