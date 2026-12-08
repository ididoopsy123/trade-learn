# JARVIS

A personal assistant that runs on your own computer. You talk to it, it answers out loud in its own voice and personality, it remembers you, keeps your calendar and reminders, alerts you before things happen, and can do approved tasks on your computer.

It costs **$0 to run**. The brain is a free local model (Ollama), the voice is built into your browser, and everything is stored in one file on your machine. An optional cloud fallback exists. It is off by default and hard-capped at your monthly budget (default **$5 CAD**).

## Install (about 10 minutes, once)

1. **Python 3.10+**. Windows: install from python.org and tick *Add Python to PATH*. Mac: `brew install python` or python.org.
2. **Ollama**, the free local brain: download it from <https://ollama.com> and install it. It runs in the background.
3. **Download the models** in a terminal:
   ```
   ollama pull qwen2.5:7b          # the brain (~4.7 GB). Weaker PC / no GPU: ollama pull llama3.2:3b
   ollama pull nomic-embed-text    # smarter memory search (~270 MB)
   ```
4. Optional: `pip install psutil` adds CPU and battery readings on every OS.
5. Use **Chrome or Edge** for voice. Firefox and Safari work for typing only.

No other packages are needed. JARVIS uses only Python's standard library.

## Launch

- Windows: double-click `start-jarvis.bat`
- Mac: double-click `start-jarvis.command`
- Linux: `./start-jarvis.sh`

Your browser opens at <http://127.0.0.1:8765>. Allow the microphone when asked. Then open **Settings** (gear icon) and enter your name and city.

**Start with your computer** (so reminders and alerts work all day): run `python -m jarvis --install-autostart` once. It then starts silently at login; open <http://127.0.0.1:8765> any time. Undo with `--remove-autostart`.

## Talking to it

- Say **"Jarvis, …"** in one breath ("Jarvis, remind me in 20 minutes to check the oven"), or say "Jarvis", wait for the chime, then speak.
- Click the orb or mic (or press **Ctrl+Space**) to talk without the wake word. **Esc** or "Jarvis, stop" interrupts it.
- Typing always works, even with the microphone off.

Things to try:

| Say | What happens |
|---|---|
| "My sister is Maya and she lives in Ottawa." | Remembered and used in future conversations |
| "What do you know about me?" | Recalls your memories |
| "Add dentist next Tuesday at 3pm." | Calendar event, alert 10 minutes before |
| "Remind me every weekday at 9 to stand up." | Repeating reminder |
| "What's my day look like?" / "What's the weather?" / "Any news on the economy?" | Agenda, Open-Meteo forecast, RSS headlines |
| "Who was Ada Lovelace?" | Wikipedia / DuckDuckGo lookup |
| "Open Spotify." / "Open youtube.com." / "Search the web for cheap flights to Lisbon." | Opens apps and pages |
| "How's my battery?" / "What's in my Documents folder?" | System status, file browsing (home folder only) |
| "Run ipconfig." / "Write my notes to ~/notes.txt." | Asks your permission first (click or say "yes") |

## What runs in the background

While JARVIS is running, even with the browser closed:

- reminders fire on time, including repeats; ones missed while it was off are announced when it starts
- events alert 10 minutes before (adjustable per event)
- a **daily briefing** at 8:00 (weather, today's events, reminders); change the time in Settings
- warnings for low battery, low disk or nearly full memory (at most once every 6 hours each)
- **Google / Outlook / iCloud calendars** sync every 15 minutes if you paste their private ICS link into Settings (Google: Calendar settings → *Secret address in iCal format*)

Alerts appear in the page and are spoken when it is open, and come as a desktop notification when it isn't.

## Privacy, safety and cost

- The server only listens on `127.0.0.1`. Every request needs a private token, and requests from other websites are rejected.
- **Permissions** (Settings → Computer control): each action is *allow*, *ask* or *deny*. Running commands and writing files ask by default. File access is limited to your home folder.
- Memory is yours: open the **Memory** panel to see, search, add or delete anything.
- **Spending:** cloud fallback is off. If you turn it on (for example Google Gemini's free tier, via its OpenAI-compatible endpoint), JARVIS tracks every call and refuses cloud calls once either the monthly CAD budget or the daily request cap is reached. Spend shows in the top bar.
- Everything lives in `~/.jarvis/` (`jarvis.db` plus logs). Back up that folder to keep your memories. Delete it to start fresh.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Brain: offline" | Start Ollama (open the app, or run `ollama serve`) |
| "Brain: no model" | `ollama pull qwen2.5:7b` |
| Slow replies | Use `llama3.2:3b` (Settings → Chat model). The first reply after startup loads the model, so it is always slower. |
| Voice note about the speech service | Chrome/Edge speech recognition uses an online service; typing works offline. Newer Chrome versions recognise on-device, and JARVIS uses that when available. |
| Mic blocked | Click the lock icon in the address bar → allow microphone |
| Port in use | `python -m jarvis --port 8777` |

## For developers

```
python -m unittest discover tests        # backend: 30 tests
python tests/ui_server.py 8799 &         # live server against a scripted model
node tests/ui_test.js 8799 /tmp          # 21 browser checks (needs playwright)
```

Design decisions are in [DECISIONS.md](DECISIONS.md).
