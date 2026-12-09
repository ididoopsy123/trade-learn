"""User-editable settings with defaults. Stored in the settings table so they survive restarts."""

DEFAULTS = {
    "user_name": "",
    "address": "",                 # how JARVIS addresses you, e.g. "sir", "boss", or your name
    "ollama_url": "http://127.0.0.1:11434",
    "llm_model": "",               # empty = pick the best installed model automatically
    "embed_model": "nomic-embed-text",
    "cloud_enabled": False,        # optional fallback when the local model is unreachable
    "cloud_base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
    "cloud_model": "gemini-2.5-flash",
    "cloud_api_key": "",
    "cloud_price_in": 0.0,         # CAD per million input tokens (0 for free tiers)
    "cloud_price_out": 0.0,        # CAD per million output tokens
    "monthly_budget_cad": 5.0,
    "cloud_daily_requests": 200,
    "location": "",                # city for weather, e.g. "Toronto"
    "news_feeds": ["https://www.cbc.ca/webfeed/rss/rss-topstories",
                   "https://feeds.bbci.co.uk/news/world/rss.xml"],
    "ics_urls": [],                # e.g. Google Calendar "secret address in iCal format"
    "briefing_enabled": True,
    "briefing_time": "08:00",
    "health_alerts": True,
    "speak_replies": True,
    "wake_word": True,
    "voice_name": "",
    "ntfy_topic": "",              # phone alerts: secret topic name in the free ntfy app
    "ntfy_server": "https://ntfy.sh",
    "allowed_commands": [],        # shell commands that run without asking
    "permissions": {},             # tool name -> allow | ask | deny (overrides tool defaults)
}

SECRET_KEYS = {"cloud_api_key"}


def get(db, key):
    return db.get(key, DEFAULTS.get(key))


def all_settings(db, masked=True):
    out = {k: get(db, k) for k in DEFAULTS}
    if masked:
        for k in SECRET_KEYS:
            out[k] = "••••••••" if out[k] else ""
    return out


def update(db, values):
    for k, v in values.items():
        if k not in DEFAULTS:
            raise ValueError(f"unknown setting: {k}")
        if k in SECRET_KEYS and v == "••••••••":
            continue  # masked value sent back unchanged
        d = DEFAULTS[k]
        if isinstance(d, bool):
            v = bool(v)
        elif isinstance(d, float):
            v = float(v)
        elif isinstance(d, int):
            v = int(v)
        elif isinstance(d, list) and isinstance(v, str):
            v = [s.strip() for s in v.splitlines() if s.strip()]
        elif isinstance(d, list) and not isinstance(v, list):
            raise ValueError(f"{k} must be a list")
        elif isinstance(d, dict) and not isinstance(v, dict):
            raise ValueError(f"{k} must be an object")
        elif isinstance(d, str):
            v = str(v)
        db.set(k, v)
