# Design decisions

| Decision | Chosen | Why | Rejected |
|---|---|---|---|
| Language model | Ollama, local; auto-picks the best installed model (qwen2.5 > qwen3 > llama3.1 …) | Free, private, works offline, native tool calling | Paid APIs (budget), llama.cpp bindings (install pain on Windows) |
| Cloud fallback | Any OpenAI-compatible endpoint, off by default, monthly CAD cap + daily request cap, checked before every call | Keeps JARVIS usable if the PC can't run a model, without surprise bills | Always-on cloud |
| Dependencies | Python standard library only (psutil optional) | Nothing to break on install or update; double-click launch | FastAPI/uvicorn, Electron |
| Speech | Browser Web Speech API (recognition) + speechSynthesis (voice), sentence-by-sentence streaming | Free, zero install, fast first word; on-device recognition used when the browser offers it | Whisper/Piper (GBs of models, GPU, more failure points) |
| Wake word | Continuous recognition matching "Jarvis"; barge-in with "stop" | No extra model or service | Porcupine (account + key), openWakeWord (heavy deps) |
| Memory | SQLite FTS5 (BM25, porter stemming) + Ollama embeddings, merged with reciprocal-rank fusion; LLM extracts durable facts after each turn; near-duplicate merging | Accurate on names and keywords and on meaning; degrades to keyword-only without the embed model | Vector DBs (extra services) |
| Storage | One SQLite file in `~/.jarvis`, WAL mode | Survives restarts and crashes; easy backup | JSON files |
| Calendar | Local events + read-only ICS feed sync with RRULE expansion | Works with Google/Outlook/iCloud without OAuth apps or keys | Google API OAuth (needs a cloud project per user) |
| Information | Open-Meteo, RSS, Wikipedia, DuckDuckGo instant answers; cached, stale copy served when offline | No keys, no cost | Paid search APIs |
| Computer control | Tool permissions allow/ask/deny; approval dialog answerable by voice; files confined to home; http(s) links only | Useful, with the dangerous actions gated | Unrestricted shell |
| Phone access | Tailscale (free) + `tailscale serve` HTTPS; installable web app | Works away from home, real HTTPS (phones require it for the mic), no port forwarding, Tailscale login is the access control | Native apps (app store, Mac for iOS builds), opening a port to the internet |
| Phone alerts | ntfy push (free app, JSON publish, urgent priority for reminders/events, retries when offline) | Rings even when the app is closed, no account or cost | Twilio calls/SMS (paid), Firebase (developer account per user) |
| Security | 127.0.0.1 only, per-install token header, Host check (DNS rebinding), no CORS | Other websites can't drive your assistant | Open port |
| Small-model robustness | Retries; falls back to no-tools if a model lacks tool support; accepts tool calls written as JSON text; strips `<think>` blocks | Local models are less disciplined than cloud ones | |

Assumptions: one user per computer; Chrome or Edge for voice; Canadian dollars for budgets; news defaults to CBC + BBC (change in Settings).
