"""Language model access: local Ollama first, optional OpenAI-compatible cloud fallback under a hard budget.

Internal message format:
  {"role": "system"|"user"|"assistant", "content": str, "tool_calls": [{"id","name","arguments"}]?}
  {"role": "tool", "tool_call_id": str, "name": str, "content": str}
"""
import datetime as dt, json, logging, re, time, urllib.error, urllib.request

from . import config

log = logging.getLogger("jarvis.llm")
PREFERRED = ["qwen2.5", "qwen3", "llama3.1", "llama3.2", "mistral-nemo", "mistral", "gemma3", "phi4", "llama3"]
_tags_cache = {"t": 0, "url": None, "models": None}


class LLMError(Exception):
    pass


def _post(url, body, headers=None, timeout=300):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", **(headers or {})})
    return urllib.request.urlopen(req, timeout=timeout)


def _http_error_text(e):
    try:
        return e.read().decode(errors="replace")[:500]
    except Exception:
        return str(e)


# ---------------------------------------------------------------- local (Ollama)
def ollama_models(db, max_age=15):
    """Installed model names, or None if Ollama is unreachable."""
    url = config.get(db, "ollama_url").rstrip("/")
    c = _tags_cache
    if c["url"] == url and time.time() - c["t"] < max_age:
        return c["models"]
    try:
        with urllib.request.urlopen(url + "/api/tags", timeout=3) as r:
            models = [m["name"] for m in json.load(r).get("models", [])]
    except Exception:
        models = None
    c.update(t=time.time(), url=url, models=models)
    return models


def _is_embed(name):
    return "embed" in name or "bge" in name or "minilm" in name


def pick_model(db):
    models = ollama_models(db)
    if not models:
        return None
    want = config.get(db, "llm_model")
    if want:
        for m in models:
            if m == want or m.split(":")[0] == want or m == want + ":latest":
                return m
    chat_models = [m for m in models if not _is_embed(m)]
    for p in PREFERRED:
        for m in chat_models:
            if m.startswith(p):
                return m
    return chat_models[0] if chat_models else None


def embed_model(db):
    want = config.get(db, "embed_model")
    for m in ollama_models(db) or []:
        if want and (m == want or m.split(":")[0] == want):
            return m
    return None


def embed(db, text):
    """Embedding vector from the local embed model, or None when unavailable."""
    model = embed_model(db)
    if not model:
        return None
    try:
        with _post(config.get(db, "ollama_url").rstrip("/") + "/api/embed",
                   {"model": model, "input": text[:4000], "keep_alive": "30m"}, timeout=60) as r:
            vecs = json.load(r).get("embeddings")
        return vecs[0] if vecs else None
    except Exception as e:
        log.warning("embed failed: %s", e)
        return None


class ThinkFilter:
    """Drops <think>...</think> blocks from a token stream, even when tags are split across tokens."""
    def __init__(self):
        self.buf, self.inside = "", False

    def feed(self, s):
        self.buf += s
        out = ""
        while self.buf:
            tag = "</think>" if self.inside else "<think>"
            i = self.buf.find(tag)
            if i >= 0:
                if not self.inside:
                    out += self.buf[:i]
                self.buf, self.inside = self.buf[i + len(tag):], not self.inside
                continue
            keep = 0  # hold back a possible partial tag at the end
            for k in range(min(len(tag) - 1, len(self.buf)), 0, -1):
                if tag.startswith(self.buf[-k:]):
                    keep = k
                    break
            if not self.inside:
                out += self.buf[:len(self.buf) - keep]
            self.buf = self.buf[len(self.buf) - keep:] if keep else ""
            break
        return out


def _to_ollama(messages):
    out = []
    for m in messages:
        if m["role"] == "tool":
            out.append({"role": "tool", "content": m["content"], "tool_name": m["name"]})
        elif m.get("tool_calls"):
            out.append({"role": "assistant", "content": m.get("content") or "",
                        "tool_calls": [{"function": {"name": t["name"], "arguments": t["arguments"]}}
                                       for t in m["tool_calls"]]})
        else:
            out.append({"role": m["role"], "content": m["content"]})
    return out


def _chat_ollama(db, model, messages, tools, on_token, json_mode):
    body = {"model": model, "messages": _to_ollama(messages), "stream": True, "keep_alive": "30m",
            "options": {"temperature": 0.2 if json_mode else 0.6, "num_ctx": 8192}}
    if tools:
        body["tools"] = [{"type": "function", "function": t} for t in tools]
    if json_mode:
        body["format"] = "json"
    url = config.get(db, "ollama_url").rstrip("/") + "/api/chat"
    try:
        resp = _post(url, body)
    except urllib.error.HTTPError as e:
        err = _http_error_text(e)
        if tools and "does not support tools" in err:
            log.warning("%s has no tool support; answering without tools", model)
            return _chat_ollama(db, model, messages, None, on_token, json_mode)
        raise LLMError(f"Ollama error: {err}")
    content, calls, filt, tin, tout = "", [], ThinkFilter(), 0, 0
    with resp:
        for line in resp:
            if not line.strip():
                continue
            d = json.loads(line)
            if d.get("error"):
                raise LLMError("Ollama error: " + d["error"])
            msg = d.get("message") or {}
            piece = filt.feed(msg.get("content") or "")
            if piece:
                content += piece
                if on_token:
                    on_token(piece)
            for i, tc in enumerate(msg.get("tool_calls") or []):
                f = tc.get("function", {})
                args = f.get("arguments") or {}
                if isinstance(args, str):
                    args = _loads(args)
                calls.append({"id": f"call_{len(calls)}_{i}", "name": f.get("name"), "arguments": args})
            if d.get("done"):
                tin, tout = d.get("prompt_eval_count", 0), d.get("eval_count", 0)
    record_usage(db, "ollama", model, tin, tout, 0.0)
    return {"content": content.strip(), "tool_calls": calls, "provider": "local", "model": model}


# ---------------------------------------------------------------- cloud (OpenAI-compatible)
def _to_openai(messages):
    out = []
    for m in messages:
        if m["role"] == "tool":
            out.append({"role": "tool", "tool_call_id": m["tool_call_id"], "content": m["content"]})
        elif m.get("tool_calls"):
            out.append({"role": "assistant", "content": m.get("content") or None,
                        "tool_calls": [{"id": t["id"], "type": "function",
                                        "function": {"name": t["name"], "arguments": json.dumps(t["arguments"])}}
                                       for t in m["tool_calls"]]})
        else:
            out.append({"role": m["role"], "content": m["content"]})
    return out


def month_spend(db):
    start = dt.datetime.now().replace(day=1, hour=0, minute=0, second=0, microsecond=0).timestamp()
    return db.one("select coalesce(sum(cost),0) s from usage where ts>=?", (start,))["s"]


def cloud_requests_today(db):
    start = dt.datetime.now().replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
    return db.one("select count(*) n from usage where provider='cloud' and ts>=?", (start,))["n"]


def record_usage(db, provider, model, tin, tout, cost):
    db.x("insert into usage(ts,provider,model,tokens_in,tokens_out,cost) values(?,?,?,?,?,?)",
         (time.time(), provider, model, tin, tout, cost))


def cloud_ready(db):
    """(ok, reason). The budget gate: no cloud call is made unless this says ok."""
    if not config.get(db, "cloud_enabled"):
        return False, "cloud fallback is off"
    if not config.get(db, "cloud_api_key"):
        return False, "no cloud API key set"
    budget = config.get(db, "monthly_budget_cad")
    if month_spend(db) >= budget:
        return False, f"monthly budget of ${budget:.2f} CAD reached"
    if cloud_requests_today(db) >= config.get(db, "cloud_daily_requests"):
        return False, "daily cloud request limit reached"
    return True, ""


def _chat_cloud(db, messages, tools, on_token, json_mode):
    model = config.get(db, "cloud_model")
    body = {"model": model, "messages": _to_openai(messages), "stream": True,
            "stream_options": {"include_usage": True}, "temperature": 0.2 if json_mode else 0.6,
            "max_tokens": 1500}
    if tools:
        body["tools"] = [{"type": "function", "function": t} for t in tools]
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    url = config.get(db, "cloud_base_url").rstrip("/") + "/chat/completions"
    try:
        resp = _post(url, body, {"Authorization": "Bearer " + config.get(db, "cloud_api_key")}, timeout=120)
    except urllib.error.HTTPError as e:
        record_usage(db, "cloud", model, 0, 0, 0.0)  # failed calls still count toward the daily cap
        raise LLMError(f"cloud error {e.code}: {_http_error_text(e)}")
    content, parts, usage, filt = "", {}, None, ThinkFilter()
    with resp:
        for raw in resp:
            line = raw.decode(errors="replace").strip()
            if not line.startswith("data:"):
                continue
            data = line[5:].strip()
            if data == "[DONE]":
                break
            d = json.loads(data)
            usage = d.get("usage") or usage
            for ch in d.get("choices") or []:
                delta = ch.get("delta") or {}
                piece = filt.feed(delta.get("content") or "")
                if piece:
                    content += piece
                    if on_token:
                        on_token(piece)
                for tc in delta.get("tool_calls") or []:
                    p = parts.setdefault(tc.get("index", 0), {"id": "", "name": "", "args": ""})
                    p["id"] = tc.get("id") or p["id"]
                    f = tc.get("function") or {}
                    p["name"] += f.get("name") or ""
                    p["args"] += f.get("arguments") or ""
    if usage:
        tin, tout = usage.get("prompt_tokens", 0), usage.get("completion_tokens", 0)
    else:  # estimate ~4 chars per token
        tin = sum(len(m.get("content") or "") for m in messages) // 4
        tout = len(content) // 4
    cost = tin * config.get(db, "cloud_price_in") / 1e6 + tout * config.get(db, "cloud_price_out") / 1e6
    record_usage(db, "cloud", model, tin, tout, cost)
    calls = [{"id": p["id"] or f"call_{i}", "name": p["name"], "arguments": _loads(p["args"])}
             for i, p in sorted(parts.items())]
    return {"content": content.strip(), "tool_calls": calls, "provider": "cloud", "model": model}


def _loads(s):
    try:
        v = json.loads(s or "{}")
        return v if isinstance(v, dict) else {}
    except ValueError:
        return {}


# ---------------------------------------------------------------- entry point
def chat(db, messages, tools=None, on_token=None, json_mode=False, allow_cloud=True):
    model = pick_model(db)
    local_err = None
    if model:
        for attempt in range(2):
            streamed = []
            try:
                tok = (lambda s: (streamed.append(s), on_token(s))) if on_token else None
                return _chat_ollama(db, model, messages, tools, tok, json_mode)
            except (urllib.error.URLError, ConnectionError, TimeoutError, OSError, LLMError) as e:
                local_err = e
                log.warning("local model failed (attempt %d): %s", attempt + 1, e)
                if streamed:  # don't replay half an answer
                    raise LLMError(f"local model stopped mid-answer: {e}")
                _tags_cache["t"] = 0
                time.sleep(0.5)
    if allow_cloud:
        ok, why = cloud_ready(db)
        if ok:
            try:
                return _chat_cloud(db, messages, tools, on_token, json_mode)
            except (urllib.error.URLError, ConnectionError, TimeoutError, OSError) as e:
                raise LLMError(f"cloud model unreachable: {e}")
        cloud_note = f" Cloud fallback unavailable: {why}."
    else:
        cloud_note = ""
    if model is None and ollama_models(db) is None:
        raise LLMError("My local brain (Ollama) isn't running. Start Ollama and try again." + cloud_note)
    if model is None:
        raise LLMError("Ollama has no chat model installed. Run: ollama pull qwen2.5:7b" + cloud_note)
    raise LLMError(f"The local model failed: {local_err}." + cloud_note)


def parse_json(text):
    """First JSON object found in text, or None."""
    m = re.search(r"\{.*\}", text or "", re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except ValueError:
        return None
