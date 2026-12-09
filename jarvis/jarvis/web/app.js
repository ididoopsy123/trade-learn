"use strict";
/* JARVIS front end: conversation, voice (wake word, barge-in, streaming speech), agenda, notifications, settings. */

const $ = (s, el = document) => el.querySelector(s);
const CLOUD = !!window.JARVIS_CLOUD;
let TOKEN = window.JARVIS_TOKEN;
if (CLOUD) { // cloud edition: each person opens their private link (?k=...) once per device
  const k = new URLSearchParams(location.search).get("k");
  if (k) localStorage.setItem("jarvis_key", k);
  TOKEN = k || localStorage.getItem("jarvis_key") || "";
  document.body.classList.add("cloud");
}
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const S = { conv: null, settings: {}, status: {}, busy: false, approval: null, state: "idle" };

// ------------------------------------------------------------------ api
async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { "Content-Type": "application/json", "X-Jarvis-Token": TOKEN, "X-Timezone": TZ, ...(opts.headers || {}) },
    body: opts.body && typeof opts.body !== "string" ? JSON.stringify(opts.body) : opts.body,
  });
  if (res.status === 403 && !CLOUD) { location.reload(); throw new Error("session expired"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const hhmm = (ts) => new Date(ts * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
function dayName(ts) {
  const d = new Date(ts * 1000), t = new Date();
  const diff = Math.round((new Date(d.toDateString()) - new Date(t.toDateString())) / 864e5);
  return diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
}

// ------------------------------------------------------------------ orb
const orb = (() => {
  const c = $("#orb"), g = c.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = c.height = 320 * dpr;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const colors = { idle: [79, 216, 255], listening: [79, 216, 255], thinking: [255, 181, 71], speaking: [120, 230, 255], error: [255, 97, 112] };
  let t = 0, level = 0;
  function frame() {
    const st = S.state, [r, gg, b] = colors[st] || colors.idle;
    const target = st === "idle" ? 0.15 : st === "thinking" ? 0.55 : 0.85;
    level += (target - level) * 0.06;
    t += reduce ? 0 : st === "thinking" ? 0.035 : 0.012;
    const W = c.width, cx = W / 2, R = W * 0.34;
    g.clearRect(0, 0, W, W);
    const glow = g.createRadialGradient(cx, cx, R * 0.1, cx, cx, R * 1.4);
    glow.addColorStop(0, `rgba(${r},${gg},${b},${0.22 + level * 0.25})`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = glow; g.fillRect(0, 0, W, W);
    const pulse = st === "speaking" ? Math.sin(t * 9) * 0.04 + 0.04 : st === "listening" ? Math.sin(t * 5) * 0.03 : 0;
    const rings = [[1, 2.2, 0.9, 1], [0.86, 1.2, 1.7, -1.6], [0.72, 3, 0.6, 2.3], [0.58, 1.4, 1.3, -3]];
    rings.forEach(([k, w, span, speed], i) => {
      g.lineWidth = w * dpr * (1 + level);
      g.strokeStyle = `rgba(${r},${gg},${b},${0.35 + 0.15 * i + level * 0.2})`;
      const rad = R * (k + pulse);
      for (let s = 0; s < 3; s++) {
        const a = t * speed + (s * Math.PI * 2) / 3;
        g.beginPath(); g.arc(cx, cx, rad, a, a + span); g.stroke();
      }
    });
    const core = g.createRadialGradient(cx, cx, 0, cx, cx, R * 0.42);
    core.addColorStop(0, "rgba(255,255,255,0.95)");
    core.addColorStop(0.35, `rgba(${r},${gg},${b},0.9)`);
    core.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = core; g.beginPath(); g.arc(cx, cx, R * (0.42 + pulse + level * 0.05), 0, Math.PI * 2); g.fill();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

const LABELS = { idle: "Standing by", listening: "Listening", thinking: "Thinking", speaking: "Speaking", error: "Attention" };
function setState(st) {
  S.state = st;
  $("#state-label").textContent = LABELS[st];
  $("#btn-mic").classList.toggle("live", st === "listening");
}

// ------------------------------------------------------------------ speech output
const speaker = {
  buf: "", live: [], voice: null,
  enabled() { return S.settings.speak_replies && "speechSynthesis" in window; },
  pickVoice() {
    const vs = speechSynthesis.getVoices();
    const want = S.settings.voice_name;
    const smooth = (v) => /Natural|Premium|Enhanced|Neural|Online/i.test(v.name); // high-quality voices, not the robotic defaults
    const male = (v) => /Daniel|UK English Male|Ryan|George|Arthur|Oliver|Thomas|Brian/i.test(v.name);
    const gb = (v) => /en-GB/i.test(v.lang);
    return vs.find((v) => v.name === want) ||
      vs.find((v) => gb(v) && male(v) && smooth(v)) || vs.find((v) => gb(v) && smooth(v)) ||
      vs.find((v) => male(v) && gb(v)) || vs.find((v) => /^en/i.test(v.lang) && smooth(v)) ||
      vs.find((v) => /en-GB/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null;
  },
  feed(text) {
    this.buf += text;
    let m;
    while ((m = this.buf.match(/^([\s\S]*?[.!?…:;])(\s+)/)) || (m = this.buf.match(/^([\s\S]*?)(\n+)/))) {
      this.say(m[1]);
      this.buf = this.buf.slice(m[0].length);
    }
  },
  flush() { this.say(this.buf); this.buf = ""; },
  say(text) {
    text = String(text).replace(/[*_`#>]+/g, "").replace(/https?:\/\/\S+/g, "the link").trim();
    if (!text || !this.enabled() || /^[{[]/.test(text)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = this.pickVoice(); u.rate = 1.0; u.pitch = 1.0;
    u.onstart = () => setState("speaking");
    u.onend = u.onerror = () => {
      this.live = this.live.filter((x) => x !== u);
      if (!this.live.length && !S.busy) setState(ear.armed ? "listening" : "idle");
    };
    this.live.push(u); // keep a reference: Chrome drops callbacks of collected utterances
    speechSynthesis.speak(u);
  },
  speaking() { return this.live.length > 0; },
  stop() { this.buf = ""; this.live = []; if ("speechSynthesis" in window) speechSynthesis.cancel(); if (!S.busy) setState("idle"); },
};
if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = fillVoices;

let audioCtx;
function chime(up = true) {
  try {
    audioCtx = audioCtx || new AudioContext();
    const o = audioCtx.createOscillator(), v = audioCtx.createGain(), n = audioCtx.currentTime;
    o.frequency.setValueAtTime(up ? 660 : 520, n);
    o.frequency.exponentialRampToValueAtTime(up ? 990 : 390, n + 0.12);
    v.gain.setValueAtTime(0.0001, n); v.gain.exponentialRampToValueAtTime(0.12, n + 0.02);
    v.gain.exponentialRampToValueAtTime(0.0001, n + 0.22);
    o.connect(v).connect(audioCtx.destination); o.start(n); o.stop(n + 0.25);
  } catch { /* audio is a nicety */ }
}

// ------------------------------------------------------------------ speech input
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const WAKE = /\b(jarvis|jervis|javis|jarvas)\b/i;
const ear = {
  rec: null, on: false, want: false, armed: false, timer: null, errors: 0, local: true,
  init() {
    if (!SR) { voiceNote("Voice input needs Chrome or Edge. Typing works everywhere."); return; }
    const r = (this.rec = new SR());
    r.lang = navigator.language || "en-US";
    r.continuous = true;
    r.interimResults = true;
    if ("processLocally" in r) r.processLocally = this.local; // on-device recognition where the browser has it
    r.onstart = () => { this.on = true; };
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim();
        if (e.results[i].isFinal) { this.errors = 0; voiceNote(""); this.final(t); } else if (this.armed) $("#input").value = t;
      }
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        if (this.local && "processLocally" in r) { this.local = false; r.processLocally = false; return; }
        this.want = false; voiceNote("Microphone access is blocked. Allow it for this page to talk to JARVIS.");
      } else if (e.error === "language-not-supported" && this.local) {
        this.local = false; r.processLocally = false;
      } else if (e.error === "network") {
        this.errors++; voiceNote("Speech recognition can't reach its service (it needs internet in this browser). Typing still works; retrying…");
      } else if (e.error === "audio-capture") {
        this.want = false; voiceNote("No microphone found.");
      }
    };
    r.onend = () => {
      this.on = false;
      if (this.want) setTimeout(() => this.start(), this.errors ? Math.min(15000, 1500 * this.errors) : 200);
    };
    // phones: always-on listening drains battery and stops when the screen locks, so it's tap-to-talk there
    if (S.settings.wake_word && !matchMedia("(pointer: coarse)").matches) this.start();
  },
  start() { if (!this.rec || this.on) return; this.want = true; try { this.rec.start(); } catch { /* already starting */ } },
  stop() { this.want = false; try { this.rec && this.rec.stop(); } catch { /* not running */ } },
  arm() {
    if (!this.rec) return;
    speaker.stop();
    this.armed = true; setState("listening"); chime(true);
    clearTimeout(this.timer); this.timer = setTimeout(() => this.disarm(), 9000);
    this.start();
  },
  disarm() {
    this.armed = false; clearTimeout(this.timer);
    if (S.state === "listening") setState("idle");
    if (!S.settings.wake_word) this.stop();
  },
  final(t) {
    const low = t.toLowerCase();
    if (S.approval) {
      if (/\b(yes|yeah|approve|approved|do it|go ahead|confirm|sure|okay)\b/.test(low)) return answerApproval(true);
      if (/\b(no|nope|deny|cancel|don't|stop)\b/.test(low)) return answerApproval(false);
    }
    if (speaker.speaking() && /\b(stop|quiet|enough|cancel|shut up|pause)\b/.test(low) && (WAKE.test(low) || low.split(" ").length <= 3)) {
      return speaker.stop();
    }
    if (this.armed) { this.disarm(); $("#input").value = ""; return send(t.replace(WAKE, "").replace(/^[\s,.!?]+/, "")); }
    const m = low.match(WAKE);
    if (m && S.settings.wake_word) {
      speaker.stop(); // barge-in
      const cmd = t.slice(m.index + m[0].length).replace(/^[\s,.!?]+/, "").trim();
      if (cmd.length > 1) send(cmd); else this.arm();
    }
  },
};
function voiceNote(text) { const n = $("#voice-note"); n.textContent = text; n.hidden = !text; }

// ------------------------------------------------------------------ conversation
function addMsg(role, text, cls = "") {
  const el = document.createElement("div");
  el.className = `msg ${role} ${cls}`;
  el.innerHTML = `<div class="bubble">${role === "assistant" ? '<div class="tools"></div>' : ""}<span class="text"></span></div>`;
  $(".text", el).textContent = text;
  if (role === "assistant" && text) $(".text", el).innerHTML = md(text);
  const tr = $("#transcript");
  tr.append(el);
  while (tr.children.length > 120) tr.firstChild.remove();
  tr.scrollTop = tr.scrollHeight;
  return el;
}
function md(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
}
const TOOL_LABEL = {
  remember: "remembering", recall: "searching memory", forget: "forgetting", set_preference: "updating profile",
  add_event: "adding event", list_events: "checking calendar", delete_event: "removing event", set_reminder: "setting reminder",
  list_reminders: "checking reminders", cancel_reminder: "cancelling reminder", get_weather: "weather", get_news: "news",
  lookup: "looking up", system_status: "system check", open_url: "opening link", web_search: "web search",
  open_app: "opening app", run_command: "running command", list_directory: "listing folder", read_file: "reading file", write_file: "writing file",
};

async function send(text) {
  text = (text || "").trim();
  if (!text) return;
  if (S.busy) { toast({ kind: "info", title: "One moment", body: "Still working on your last request." }); return; }
  S.busy = true; speaker.stop(); setState("thinking");
  addMsg("user", text);
  const el = addMsg("assistant", ""), out = $(".text", el), toolsEl = $(".tools", el);
  let full = "", chips = {};
  try {
    const res = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Token": TOKEN, "X-Timezone": TZ },
      body: JSON.stringify({ message: text, conversation_id: S.conv }),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (!line.startsWith("data: ")) continue;
        const ev = JSON.parse(line.slice(6));
        if (ev.type === "start") S.conv = ev.conversation_id;
        else if (ev.type === "token") { full += ev.text; out.textContent = full; speaker.feed(ev.text); }
        else if (ev.type === "retract") { full = full.slice(0, full.length - ev.text.length); out.textContent = full; speaker.buf = ""; }
        else if (ev.type === "tool") {
          const key = ev.name + JSON.stringify(ev.args);
          const chip = chips[key] || (chips[key] = toolsEl.appendChild(document.createElement("span")));
          chip.className = `tool-chip ${ev.status}`;
          chip.textContent = `${TOOL_LABEL[ev.name] || ev.name}${ev.status === "ok" ? " ✓" : ev.status === "running" ? "…" : " ✕"}`;
          chip.title = typeof ev.result === "string" ? ev.result : JSON.stringify(ev.args);
        } else if (ev.type === "approval") showApproval(ev);
        else if (ev.type === "error") throw new Error(ev.text);
        else if (ev.type === "done") { out.innerHTML = md(ev.text); speaker.flush(); }
        $("#transcript").scrollTop = 1e9;
      }
    }
  } catch (err) {
    el.classList.add("error");
    out.textContent = err.message || "Something went wrong.";
    speaker.buf = "";
    setState("error");
    speaker.say(err.message.split(".")[0] + ".");
  } finally {
    S.busy = false;
    closeApproval();
    if (!speaker.speaking() && S.state !== "error") setState(ear.armed ? "listening" : "idle");
    refreshAgenda();
  }
}

// ------------------------------------------------------------------ approvals
function showApproval(ev) {
  S.approval = ev.id;
  const what = { run_command: "run this command", write_file: "write this file", open_app: "open this app" }[ev.name] || `use ${ev.name}`;
  $("#approval-text").textContent = `JARVIS would like to ${what}:`;
  $("#approval-args").textContent = ev.args.command || ev.args.path || JSON.stringify(ev.args, null, 2);
  $("#approval").showModal();
  chime(false);
  speaker.say(`I need your permission to ${what}. Shall I go ahead?`);
}
async function answerApproval(ok) {
  if (!S.approval) return;
  const id = S.approval; S.approval = null;
  if ($("#approval").open) $("#approval").close(ok ? "approve" : "deny");
  await api("/api/approve", { method: "POST", body: { id, approved: ok } }).catch(() => {});
}
function closeApproval() { S.approval = null; if ($("#approval").open) $("#approval").close(); }
$("#approval").addEventListener("close", () => { if (S.approval) answerApproval($("#approval").returnValue === "approve"); });

// ------------------------------------------------------------------ agenda, feed, status
async function refreshAgenda() {
  try { renderAgenda(await api("/api/agenda?days=7")); } catch { /* offline briefly */ }
}
function renderAgenda({ events, reminders }) {
  const items = [
    ...events.map((e) => ({ ts: e.start, title: e.title, sub: e.location, kind: "ev", id: e.id, src: e.source })),
    ...reminders.map((r) => ({ ts: r.due, title: r.text, sub: r.repeat ? `repeats ${r.repeat}` : "", kind: "rem", id: r.id })),
  ].sort((a, b) => a.ts - b.ts);
  const box = $("#agenda");
  if (!items.length) { box.innerHTML = '<p class="empty">Nothing scheduled this week. Ask me to add something.</p>'; return; }
  let html = "", last = "";
  for (const it of items) {
    const day = dayName(it.ts);
    if (day !== last) { html += `<div class="day-label">${esc(day)}</div>`; last = day; }
    const canDelete = it.kind === "rem" || it.src === "local";
    html += `<div class="item ${it.kind}"><span class="t">${hhmm(it.ts)}</span><span class="what">${esc(it.title)}${it.sub ? `<div class="sub">${esc(it.sub)}</div>` : ""}</span>
      ${canDelete ? `<button class="x" data-kind="${it.kind}" data-id="${it.id}" aria-label="Remove ${esc(it.title)}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>` : ""}</div>`;
  }
  box.innerHTML = html;
}
$("#agenda").addEventListener("click", async (e) => {
  const b = e.target.closest(".x");
  if (!b) return;
  await api(`/api/${b.dataset.kind === "rem" ? "reminders" : "events"}/${b.dataset.id}`, { method: "DELETE" });
  refreshAgenda();
});
$("#add-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target), when = f.get("when");
  try {
    if (f.get("kind") === "event") await api("/api/events", { method: "POST", body: { title: f.get("title"), start: when } });
    else await api("/api/reminders", { method: "POST", body: { text: f.get("title"), when, repeat: f.get("repeat") } });
    e.target.reset(); refreshAgenda();
  } catch (err) { toast({ kind: "system", title: "Couldn't add", body: err.message }); }
});

function feedItem(n) {
  const li = document.createElement("li");
  if (!n.read) li.className = "unread";
  li.innerHTML = `<div class="h"><b>${esc(n.title)}</b><time>${hhmm(n.ts)}</time></div>${n.body ? `<p>${esc(n.body)}</p>` : ""}`;
  return li;
}
function renderFeed(list) {
  const ul = $("#feed");
  ul.innerHTML = list.length ? "" : '<li class="empty">All quiet.</li>';
  list.forEach((n) => ul.append(feedItem(n)));
}

function renderStatus(st) {
  S.status = st;
  const brain = $("#chip-brain"), net = $("#chip-net"), cost = $("#chip-cost");
  if (st.local.running && st.local.model) { brain.textContent = `Brain: ${st.local.model}`; brain.className = "chip ok"; }
  else if (st.cloud.ready) { brain.textContent = "Brain: cloud fallback"; brain.className = "chip warn"; }
  else { brain.textContent = st.local.running ? "Brain: no model" : "Brain: offline"; brain.className = "chip bad"; }
  net.textContent = st.internet ? "Net: online" : "Net: offline"; net.className = `chip ${st.internet ? "ok" : "warn"}`;
  cost.textContent = `Cloud $${st.cloud.spent_cad.toFixed(2)} / $${Number(st.cloud.budget_cad).toFixed(2)}`;
  cost.className = `chip ${st.cloud.spent_cad >= st.cloud.budget_cad ? "bad" : ""}`;
  const s = st.system || {}, rows = [];
  const meter = (pct, hotWhenHigh = true) => `<div class="meter"><i class="${(hotWhenHigh ? pct > 85 : pct < 15) ? "hot" : ""}" style="width:${Math.max(2, Math.min(100, pct))}%"></i></div>`;
  if (s.cpu_pct != null) rows.push(["CPU", `${Math.round(s.cpu_pct)}%${meter(s.cpu_pct)}`]);
  else if (s.cpu_load_1m != null) rows.push(["Load", s.cpu_load_1m]);
  if (s.memory_used_pct != null) rows.push(["Memory", `${Math.round(s.memory_used_pct)}% used${meter(s.memory_used_pct)}`]);
  if (s.disk_free_gb != null) rows.push(["Disk", `${s.disk_free_gb} GB free${meter(100 - s.disk_free_pct)}`]);
  if (s.battery_pct != null) rows.push(["Battery", `${s.battery_pct}%${s.charging ? " ⚡" : ""}${meter(s.battery_pct, false)}`]);
  rows.push(["Memory AI", st.local.embeddings ? "semantic + keyword" : "keyword"]);
  $("#sys").innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
  const hint = $("#brain-hint");
  if (hint) hint.textContent = !st.local.running ? "Ollama isn't running. Install it from ollama.com and start it." :
    !st.local.models.length ? "No models installed. Run: ollama pull qwen2.5:7b" :
    `Installed: ${st.local.models.join(", ")}${st.local.embeddings ? "" : ". Tip: ollama pull nomic-embed-text for smarter memory."}`;
  const sh = $("#spend-hint");
  if (sh) sh.textContent = `This month: $${st.cloud.spent_cad.toFixed(4)} CAD of $${Number(st.cloud.budget_cad).toFixed(2)}; ${st.cloud.requests_today} cloud requests today. ${st.cloud.enabled && !st.cloud.ready ? "Paused: " + st.cloud.reason : ""}`;
}
async function refreshStatus() { try { renderStatus(await api("/api/status")); } catch { /* server restarting */ } }

// ------------------------------------------------------------------ notifications stream
const toast = (n) => {
  const el = document.createElement("div");
  el.className = `toast ${n.kind}`;
  el.innerHTML = `<b>${esc(n.title)}</b>${n.body ? `<p>${esc(n.body)}</p>` : ""}`;
  el.onclick = () => el.remove();
  $("#toasts").append(el);
  setTimeout(() => el.remove(), n.kind === "info" ? 3500 : 12000);
};
function onEvent(ev) {
  if (ev.type === "hello") { refreshStatus(); return; }
  if (ev.type === "memory") { toast({ kind: "info", title: "Noted", body: ev.facts.join(" ") }); return; }
  if (ev.type !== "notification") return;
  chime(true);
  const feed = $("#feed"); $(".empty", feed)?.remove(); feed.prepend(feedItem({ ...ev, read: 0 }));
  if (ev.kind === "checkin") { addMsg("assistant", ev.body); speaker.say(ev.body); } // JARVIS started a conversation
  else { toast(ev); if (ev.speak !== false) speaker.say(`${ev.title}. ${ev.body || ""}`); }
  if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification(ev.title, { body: ev.body });
  refreshAgenda();
}
async function connectStream() {
  if (!CLOUD) {
    const es = new EventSource(`/api/stream?token=${encodeURIComponent(TOKEN)}`);
    es.onmessage = (m) => onEvent(JSON.parse(m.data));
    es.onerror = () => { $("#chip-brain").className = "chip bad"; $("#chip-brain").textContent = "JARVIS: reconnecting…"; };
    return;
  }
  let last = (await api("/api/last-notification").catch(() => ({ id: 0 }))).id;
  S.poll = async () => {
    try {
      for (const n of await api(`/api/poll?after=${last}`)) { last = Math.max(last, n.id); onEvent({ ...n, type: "notification" }); }
    } catch { /* offline for a moment */ }
  };
  setInterval(S.poll, 15000);
}

// ------------------------------------------------------------------ drawers
function openDrawer(id) {
  document.querySelectorAll(".drawer").forEach((d) => (d.hidden = d.id !== id));
  $(`#${id}`).querySelector("input, select, button")?.focus();
}
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => (b.closest(".drawer").hidden = true)));
$("#btn-memory").onclick = () => { openDrawer("drawer-memory"); loadMemories(); };
$("#btn-settings").onclick = () => { openDrawer("drawer-settings"); loadSettings(); };

async function loadMemories() {
  const q = $("#mem-search").value;
  const list = await api(`/api/memories?q=${encodeURIComponent(q)}`);
  const ul = $("#mem-list");
  ul.innerHTML = list.length ? "" : `<li class="empty">${q ? "No matches." : "Nothing yet. Tell JARVIS about yourself."}</li>`;
  for (const m of list) {
    const li = document.createElement("li");
    li.innerHTML = `<span>${esc(m.text)}<small>${m.source === "auto" ? "learned" : "added"} ${new Date((m.updated || m.created) * 1000).toLocaleDateString()}</small></span>
      <button aria-label="Delete memory"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>`;
    li.querySelector("button").onclick = async () => { await api(`/api/memories/${m.id}`, { method: "DELETE" }); li.remove(); };
    ul.append(li);
  }
}
let memTimer;
$("#mem-search").addEventListener("input", () => { clearTimeout(memTimer); memTimer = setTimeout(loadMemories, 250); });
$("#mem-add").addEventListener("submit", async (e) => {
  e.preventDefault();
  await api("/api/memories", { method: "POST", body: { text: e.target.text.value } });
  e.target.reset(); loadMemories();
});

function fillVoices() {
  const sel = $("#voice-select");
  if (!sel || !("speechSynthesis" in window)) return;
  const cur = S.settings.voice_name || "";
  sel.innerHTML = '<option value="">Automatic</option>' + speechSynthesis.getVoices()
    .filter((v) => /^en/i.test(v.lang)).map((v) => `<option>${esc(v.name)}</option>`).join("");
  sel.value = cur;
}
const LIST_KEYS = ["ics_urls", "news_feeds", "allowed_commands"];
async function loadSettings() {
  const [s, toolsList, st] = await Promise.all([api("/api/settings"), api("/api/tools"), api("/api/status")]);
  S.settings = s; renderStatus(st);
  const f = $("#settings-form");
  for (const el of f.elements) {
    if (!el.name || !(el.name in s)) continue;
    if (el.type === "checkbox") el.checked = !!s[el.name];
    else if (LIST_KEYS.includes(el.name)) el.value = s[el.name].join("\n");
    else if (el.name !== "llm_model" && el.name !== "voice_name") el.value = s[el.name];
  }
  const ms = $("#model-select");
  ms.innerHTML = '<option value="">Automatic</option>' + st.local.models.map((m) => `<option>${esc(m)}</option>`).join("");
  if (s.llm_model && !st.local.models.includes(s.llm_model)) ms.insertAdjacentHTML("beforeend", `<option>${esc(s.llm_model)}</option>`);
  ms.value = s.llm_model;
  fillVoices();
  $("#perm-list").innerHTML = toolsList.map((t) => `<label class="perm"><span>${esc(TOOL_LABEL[t.name] || t.name)}<small>${esc(t.description)}</small></span>
    <select data-tool="${t.name}" data-default="${t.default}">${["allow", "ask", "deny"].map((p) => `<option ${p === t.permission ? "selected" : ""}>${p}</option>`).join("")}</select></label>`).join("");
  const sync = st.calendars || {};
  $("#sync-status").textContent = Object.values(sync).map((x) => (x.ok ? `${x.events} events synced` : `failed: ${x.error}`)).join("; ");
}
$("#settings-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, body = {};
  for (const el of f.elements) {
    if (!el.name || !(el.name in S.settings)) continue;
    body[el.name] = el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) : el.value;
  }
  body.permissions = {};
  document.querySelectorAll("#perm-list select").forEach((s) => { if (s.value !== s.dataset.default) body.permissions[s.dataset.tool] = s.value; });
  try {
    S.settings = await api("/api/settings", { method: "POST", body });
    $("#save-status").textContent = "Saved.";
    if (S.settings.wake_word) ear.start(); else if (!ear.armed) ear.stop();
    refreshStatus();
  } catch (err) { $("#save-status").textContent = err.message; }
  setTimeout(() => ($("#save-status").textContent = ""), 3000);
});
$("#voice-test").onclick = () => {
  const prev = S.settings.voice_name, prevSpeak = S.settings.speak_replies;
  S.settings.voice_name = $("#voice-select").value; S.settings.speak_replies = true;
  speaker.say("At your service. All systems are running normally.");
  S.settings.voice_name = prev; S.settings.speak_replies = prevSpeak;
};
$("#phone-test").onclick = async () => {
  const t = $("#ntfy-topic");
  if (!t.value) t.value = "jarvis-" + crypto.getRandomValues(new Uint32Array(2)).join("").slice(0, 14);
  $("#phone-status").textContent = "Sending…";
  try {
    await api("/api/settings", { method: "POST", body: { ntfy_topic: t.value, ntfy_server: $("[name=ntfy_server]").value } });
    S.settings.ntfy_topic = t.value;
    const r = await api("/api/phone/test", { method: "POST" });
    $("#phone-status").textContent = r.ok ? `Sent. Subscribe to "${t.value}" in the ntfy app if you haven't.` : "Failed: " + r.error;
  } catch (err) { $("#phone-status").textContent = err.message; }
};
$("#tg-connect").onclick = async () => {
  const bot = (await api("/api/status")).telegram_bot;
  if (!bot) { $("#tg-status").textContent = "Telegram isn't set up on the server yet."; return; }
  location.href = `https://t.me/${bot}?start=${encodeURIComponent(localStorage.getItem("jarvis_key") || "")}`;
};
$("#call-now").onclick = async () => {
  $("#call-status").textContent = "Dialing…";
  try { await api("/api/checkin", { method: "POST" }); $("#call-status").textContent = ""; S.poll && S.poll(); }
  catch (err) { $("#call-status").textContent = err.message; }
};
$("#sync-now").onclick = async () => {
  $("#sync-status").textContent = "Syncing…";
  const r = await api("/api/calendar/sync", { method: "POST" }).catch((e) => ({ e: { ok: false, error: e.message } }));
  $("#sync-status").textContent = Object.values(r).map((x) => (x.ok ? `${x.events} events synced` : `failed: ${x.error}`)).join("; ") || "No feeds set (save first).";
  refreshAgenda();
};

// ------------------------------------------------------------------ wiring
$("#ask").addEventListener("submit", (e) => { e.preventDefault(); const i = $("#input"); const t = i.value; i.value = ""; send(t); });
$("#btn-mic").onclick = () => (ear.armed ? ear.disarm() : ear.arm());
$("#orb-btn").onclick = () => (speaker.speaking() ? speaker.stop() : ear.armed ? ear.disarm() : ear.arm());
$("#btn-new").onclick = async () => { S.conv = (await api("/api/conversations", { method: "POST" })).id; $("#transcript").innerHTML = ""; toast({ kind: "info", title: "New conversation", body: "Long-term memory carries over." }); };
$("#btn-briefing").onclick = () => api("/api/briefing", { method: "POST" });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { speaker.stop(); ear.disarm(); document.querySelectorAll(".drawer").forEach((d) => (d.hidden = true)); }
  if (e.key === " " && e.ctrlKey) { e.preventDefault(); ear.armed ? ear.disarm() : ear.arm(); }
});
document.addEventListener("click", () => {
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
  if ("speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance("")); // iOS only speaks after a tap
}, { once: true });
setInterval(() => { $("#clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }, 1000);
setInterval(refreshStatus, 30000);
setInterval(refreshAgenda, 60000);

(async function boot() {
  try {
    const st = await api("/api/state");
    S.settings = st.settings; S.conv = st.conversation;
    renderStatus(st.status); renderAgenda(st.agenda); renderFeed(st.notifications);
    const hist = await api(`/api/conversations/${S.conv}`);
    hist.messages.slice(-40).forEach((m) => addMsg(m.role, m.content));
    if (!hist.messages.length) {
      const name = st.settings.address || st.settings.user_name;
      addMsg("assistant", `Good to see you${name ? ", " + name : ""}. Say “Jarvis” or type below. ${st.settings.user_name ? "" : "Open Settings to tell me your name and city."}`.trim());
    }
    if (st.notifications.length) api("/api/notifications/read", { method: "POST" });
  } catch (err) { addMsg("assistant", CLOUD ? err.message : "I can't reach my core service: " + err.message, "error"); }
  connectStream();
  ear.init();
  refreshStatus();
})();
