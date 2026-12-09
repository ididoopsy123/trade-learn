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

## On your phone

The brain stays on your computer (phones are too small to run it), so your phone works as a remote for it. **Your computer has to be on with JARVIS running**, so turn on autostart (above). Everything here is free.

**1. Use JARVIS from your phone, anywhere**
1. Install **Tailscale** (tailscale.com, free) on your computer and your phone, and sign in to both with the same account.
2. On the computer, run once: `tailscale serve --bg 8765`. If it asks you to enable HTTPS, follow its link and click Enable. It prints an address like `https://my-pc.tail1234.ts.net`.
3. On the phone, open that address (Chrome on Android, Safari on iPhone), allow the microphone, and **Add to Home Screen**. It now opens like an app.

On the phone it's tap-to-talk: tap the orb, speak, and it answers out loud. The "Jarvis" wake word is computer-only, because phones stop the microphone when the screen locks. Only devices signed in to your Tailscale account can reach your JARVIS, so your friend's phone reaches theirs and yours reaches yours.

**2. Alerts that ring your phone**
1. Install the free **ntfy** app (Android or iPhone).
2. In JARVIS, open Settings → Phone alerts → **Save & send test**. It picks a secret topic name for you.
3. In the ntfy app, tap **+** and subscribe to exactly that name. The test alert arrives.

Reminders and event alerts are sent as *urgent*: loud, long vibration. On Android, ntfy's settings can also keep urgent alerts ringing and let them through Do Not Disturb. Briefings and system warnings arrive as normal notifications.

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

## Cloud edition (no PC needed, free)

`cloud/` runs JARVIS on Cloudflare's free tier (Workers + D1 database + Workers AI), so it works 24/7 with your PC off.

- **Each person gets a private link** (`https://<worker>.workers.dev/?k=<key>`). Open it once on your phone, then Share → Add to Home Screen. Don't share your link: it *is* your login.
- **Phone "calls"**: install the free **ntfy** app, tap +, and subscribe to your topic (shown in Settings). Reminders, event alerts and JARVIS's random check-in calls arrive as urgent notifications; tap one to open JARVIS and talk back.
- **Real calls and texts (Twilio free trial)**: create a free Twilio account (no card), get a free number, and add both of your phone numbers under Phone Numbers → Verified Caller IDs (trial accounts can only reach verified numbers). In the Cloudflare dashboard → Workers → jarvis → Settings → Variables and Secrets, add three **secrets**: `TWILIO_SID`, `TWILIO_TOKEN` and `TWILIO_FROM` (the Twilio number, like +14165550123). JARVIS points the number's call and text webhooks at itself within a minute. Then put your phone number in Settings → Random calls and save: JARVIS calls you within seconds to introduce itself. Reminders get a text and a call, random check-ins are calls you can talk back on, and you can text or call the number to talk to JARVIS. Trial calls start with a short Twilio notice, and texts start with "Sent from your Twilio trial account". The trial credit (about $15 USD) lasts months at this usage; when it runs out, calls and texts stop and ntfy keeps working.
- **Telegram (free forever)**: message @BotFather in Telegram, send `/newbot`, and add the token it gives you as a Cloudflare secret named `TELEGRAM_TOKEN`. Then each person taps Settings → Connect Telegram in their JARVIS app. Reminders, briefings and check-ins also arrive there, you can text JARVIS anytime, and Twilio texts stop (to save credit) once Telegram is linked.
- **Saving call credit**: random calls ring your real phone; reminders only call if you tick "Also call me for reminders". About 1 call a day each with 2 minutes of talk uses roughly $3 USD a month including the number, so the trial lasts around 4–5 months; 3 calls a day each burns it in about 6–8 weeks.
- **Random calls**: a few times a day (10am–9pm your time) JARVIS pings you with a question to learn more about you. Turn it off or change how many in Settings → Random calls, or hit "Call me now".
- **Personality**: foul-mouthed and roasts you when you slack, but it won't use slurs and drops the act if you're actually upset.
- **Free limits**: about 10,000 AI "neurons" a day shared by everyone (roughly 150–200 messages). Past ~70% it switches to a smaller, faster model; if it runs out it says so until midnight UTC. Nothing is ever billed: the account has no paid plan.
- **Not in the cloud**: computer control, ICS calendar sync and the system panel (those need the PC edition).

Deploy (developers): `cd cloud && npm install && npx wrangler d1 execute jarvis-db --remote --file schema.sql && npx wrangler deploy`.
Add a user: `npx wrangler d1 execute jarvis-db --remote --command "insert into users(key,settings,created) values('<random 32 chars>','{\"ntfy_topic\":\"jarvis-<random>\"}',unixepoch())"`.
Tests: `npm test` (time math offline; the conversation harness needs `CF_ACCOUNT` and Cloudflare API access).

## Troubleshooting

| Problem | Fix |
|---|---|
| "Brain: offline" | Start Ollama (open the app, or run `ollama serve`) |
| "Brain: no model" | `ollama pull qwen2.5:7b` |
| Slow replies | Use `llama3.2:3b` (Settings → Chat model). The first reply after startup loads the model, so it is always slower. |
| Voice note about the speech service | Chrome/Edge speech recognition uses an online service; typing works offline. Newer Chrome versions recognise on-device, and JARVIS uses that when available. |
| Mic blocked | Click the lock icon in the address bar → allow microphone |
| Phone can't connect | Computer asleep or JARVIS not running; check Tailscale is on (connected) on both |
| No phone alerts | Topic name in the ntfy app must match Settings exactly; tap Save & send test |
| iPhone mic doesn't work from the home-screen icon | Open the same address in Safari instead |
| Port in use | `python -m jarvis --port 8777` |

## For developers

```
python -m unittest discover tests        # backend: 32 tests
python tests/ui_server.py 8799 &         # live server against a scripted model
node tests/ui_test.js 8799 /tmp          # 25 browser checks (needs playwright)
```

Design decisions are in [DECISIONS.md](DECISIONS.md).
