// Browser test of the real UI against the live server. Usage: node tests/ui_test.js PORT OUTDIR
const { chromium } = require("playwright");
const [port, out] = process.argv.slice(2);
const base = `http://127.0.0.1:${port}/`;
const fails = [];
const check = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}`); if (!ok) fails.push(what); };

const MOCK = () => {
  // scripted microphone + speech synthesis recorder
  window.__spoken = [];
  window.__recs = [];
  class FakeRec {
    constructor() { window.__recs.push(this); this.running = false; }
    start() { this.running = true; setTimeout(() => this.onstart && this.onstart(), 0); }
    stop() { this.running = false; setTimeout(() => this.onend && this.onend(), 0); }
    abort() { this.stop(); }
  }
  window.SpeechRecognition = FakeRec;
  window.__hear = (text) => {
    const r = window.__recs[0];
    const res = [{ transcript: text }]; res.isFinal = true;
    r.onresult({ resultIndex: 0, results: [res] });
  };
  window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 5); };
  window.speechSynthesis.cancel = () => window.__spoken.push("<cancel>");
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(MOCK);
  await page.goto(base);
  await page.waitForSelector(".msg.assistant");
  check((await page.textContent("#chip-brain")).includes("qwen2.5"), "status chip shows local model");
  check((await page.textContent(".msg.assistant")).includes("Hassan"), "greets user by name");

  // typed chat
  await page.fill("#input", "hello there");
  await page.press("#input", "Enter");
  await page.waitForFunction(() => document.querySelectorAll(".msg.assistant .text")[1]?.textContent.includes("At your service"));
  check(true, "typed message gets streamed reply");
  check((await page.evaluate(() => window.__spoken)).some((s) => s.includes("At your service")), "reply is spoken aloud");

  // wake word with command in one breath -> reminder tool -> agenda updates
  await page.evaluate(() => window.__hear("Jarvis remind me in 45 minutes to stretch"));
  await page.waitForSelector(".tool-chip.ok");
  check((await page.textContent(".tool-chip.ok")).includes("setting reminder"), "voice command triggers reminder tool");
  await page.waitForFunction(() => document.querySelector("#agenda").textContent.includes("stretch"));
  check(true, "agenda shows new reminder");

  // ignores speech without the wake word
  const before = await page.locator(".msg.user").count();
  await page.evaluate(() => window.__hear("random background chatter"));
  await page.waitForTimeout(400);
  check((await page.locator(".msg.user").count()) === before, "ignores speech without wake word");

  // wake word alone arms, next utterance is the command
  await page.evaluate(() => window.__hear("Jarvis"));
  check((await page.textContent("#state-label")) === "Listening", "bare wake word arms listening");
  await page.evaluate(() => window.__hear("what do you know about me"));
  await page.waitForFunction((n) => document.querySelectorAll(".msg.user").length > n, before);
  check((await page.locator(".msg.user").last().textContent()).includes("what do you know"), "armed utterance sent as command");
  await page.waitForFunction(() => !document.querySelector(".msg.assistant:last-child .bubble").textContent.endsWith("…") && document.querySelector("#state-label").textContent !== "Thinking");

  // approval by voice
  await page.evaluate(() => window.__hear("Jarvis run echo approved-by-voice"));
  await page.waitForSelector("#approval[open]");
  check((await page.textContent("#approval-args")).includes("echo approved-by-voice"), "approval dialog shows command");
  await page.screenshot({ path: `${out}/approval.png` });
  await page.evaluate(() => window.__hear("yes go ahead"));
  await page.waitForFunction(() => document.querySelector(".msg.assistant:last-child .text").textContent.includes("approved-by-voice"));
  check(!(await page.isVisible("#approval[open]")), "voice 'yes' approves and closes dialog");

  // approval denied by click
  await page.fill("#input", "run echo nope");
  await page.press("#input", "Enter");
  await page.waitForSelector("#approval[open]");
  await page.click("#deny");
  await page.waitForFunction(() => document.querySelector(".msg.assistant:last-child .text").textContent.includes("declined"));
  check(true, "deny button declines action");

  // barge-in: "jarvis stop" while speaking cancels speech
  await page.evaluate(() => { window.__spoken = []; window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); u.onstart && u.onstart(); }; });
  await page.evaluate(() => window.__hear("Jarvis hello"));
  await page.waitForFunction(() => window.__spoken.some((s) => s.includes("At your service")));
  await page.evaluate(() => window.__hear("stop"));
  check((await page.evaluate(() => window.__spoken)).includes("<cancel>"), "barge-in 'stop' cancels speech");

  // proactive notification pushed by monitor -> toast + spoken + feed
  await page.evaluate(() => fetch("/api/reminders", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Token": window.JARVIS_TOKEN }, body: JSON.stringify({ text: "check the oven", when: "in 1 seconds" }) }));
  await page.waitForSelector(".toast:has-text('check the oven')", { timeout: 8000 });
  check((await page.evaluate(() => window.__spoken)).some((s) => s.includes("check the oven")), "monitor reminder toasts and is spoken");
  check((await page.textContent("#feed")).includes("check the oven"), "notification appears in feed");
  await page.screenshot({ path: `${out}/main.png` });

  // memory drawer
  await page.click("#btn-memory");
  await page.fill("#mem-add input", "My favourite team is the Raptors");
  await page.click("#mem-add button");
  await page.waitForSelector("#mem-list li:has-text('Raptors')");
  check(true, "memory can be added in drawer");
  await page.locator("#mem-list li:has-text('Raptors') button").click();
  await page.waitForTimeout(300);
  check(!(await page.textContent("#mem-list")).includes("Raptors"), "memory can be deleted");
  await page.keyboard.press("Escape");

  // settings save round trip
  await page.click("#btn-settings");
  await page.waitForSelector("#perm-list select");
  await page.fill("[name=location]", "Toronto");
  await page.selectOption("select[data-tool=open_app]", "ask");
  await page.click("#phone-test");
  await page.waitForFunction(() => /Sent|Failed/.test(document.querySelector("#phone-status").textContent));
  check((await page.textContent("#phone-status")).startsWith("Sent"), "phone test alert sends and saves a random topic");
  await page.screenshot({ path: `${out}/settings.png` });
  await page.click("#settings-form button[type=submit]");
  await page.waitForFunction(() => document.querySelector("#save-status").textContent === "Saved.");
  const s = await page.evaluate(() => fetch("/api/settings", { headers: { "X-Jarvis-Token": window.JARVIS_TOKEN } }).then((r) => r.json()));
  check(s.location === "Toronto" && s.permissions.open_app === "ask", "settings persist (location, permission)");
  await page.keyboard.press("Escape");

  // reload keeps the conversation
  await page.reload();
  await page.waitForSelector(".msg.user");
  check((await page.locator(".msg.user").count()) >= 5, "conversation history restored after reload");

  // mobile layout
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await phone.addInitScript(MOCK);
  await phone.goto(base);
  await phone.waitForSelector(".msg");
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(!overflow, "no horizontal overflow on phone");
  check(await phone.evaluate(() => !window.__recs[0]?.running), "phone doesn't auto-start always-on listening");
  check(await phone.evaluate(() => fetch("/static/manifest.webmanifest").then((r) => r.ok)), "installable app manifest served");
  await phone.screenshot({ path: `${out}/phone.png` });

  check(errors.length === 0, "no JS errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  console.log(fails.length ? `${fails.length} FAILED` : "ALL UI CHECKS PASSED");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
