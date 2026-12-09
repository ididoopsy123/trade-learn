"""Test double that speaks Ollama's HTTP protocol (/api/tags, streaming /api/chat with tool calls, /api/embed)
and the OpenAI-compatible streaming protocol (/v1/chat/completions). Behaviour is scripted by the test."""
import hashlib, json, math, re, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def bow_embed(text, dim=64):
    v = [0.0] * dim
    for w in re.findall(r"\w+", text.lower()):
        v[int(hashlib.md5(w.encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1
    return [x / n for x in v]


def default_brain(req):
    """Rule-based stand-in for a model. Returns (content, tool_calls)."""
    msgs = req["messages"]
    last = msgs[-1]
    if req.get("format") == "json" or req.get("response_format"):
        m = re.search(r"User: (.*)\nAssistant:", last["content"], re.S)
        said = m.group(1) if m else ""
        facts = [f"The user's {a} is {b}." for a, b in re.findall(r"my (\w+(?: \w+)?) is (\w+)", said, re.I)]
        return json.dumps({"facts": facts}), []
    if last["role"] == "tool":
        return f"Done: {last['content'][:200]}", []
    text = last["content"].lower()
    m = re.search(r"remind me in (\d+) minutes? to (.+)", text)
    if m:
        return "", [("set_reminder", {"text": m.group(2), "when": f"in {m.group(1)} minutes"})]
    if text.startswith("run "):
        return "", [("run_command", {"command": text[4:]})]
    if "what do you know" in text or "who is my" in text:
        system = msgs[0]["content"]
        return "From memory: " + " | ".join(l[2:] for l in system.splitlines() if l.startswith("- ")), []
    if "inline" in text:
        return json.dumps({"name": "list_reminders", "parameters": {}}), []
    return "At your service.", []


class Fake:
    def __init__(self, brain=default_brain, models=("qwen2.5:7b", "nomic-embed-text:latest")):
        self.brain, self.models, self.requests, self.fail = brain, list(models), [], False
        fake = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _json(self, obj, code=200):
                b = json.dumps(obj).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)

            def do_GET(self):
                if fake.fail:
                    return self._json({"error": "down"}, 500)
                if self.path == "/api/tags":
                    return self._json({"models": [{"name": m} for m in fake.models]})
                self._json({}, 404)

            def do_POST(self):
                req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                fake.requests.append((self.path, req))
                if fake.fail:
                    return self._json({"error": "down"}, 500)
                if self.path == "/":  # ntfy publish
                    return self._json({"id": "x"})
                if self.path == "/api/embed":
                    return self._json({"embeddings": [bow_embed(req["input"])]})
                if self.path == "/api/chat":
                    content, calls = fake.brain(req)
                    if not req.get("tools"):
                        calls = []
                    self.send_response(200)
                    self.send_header("Content-Type", "application/x-ndjson")
                    self.end_headers()
                    for i in range(0, len(content), 7):  # stream in small pieces
                        self.wfile.write(json.dumps({"message": {"role": "assistant", "content": content[i:i + 7]}, "done": False}).encode() + b"\n")
                    if calls:
                        self.wfile.write(json.dumps({"message": {"role": "assistant", "content": "", "tool_calls": [
                            {"function": {"name": n, "arguments": a}} for n, a in calls]}, "done": False}).encode() + b"\n")
                    self.wfile.write(json.dumps({"message": {"role": "assistant", "content": ""}, "done": True,
                                                 "prompt_eval_count": 100, "eval_count": 20}).encode() + b"\n")
                    return
                if self.path == "/v1/chat/completions":
                    content, calls = fake.brain(req)
                    if not req.get("tools"):
                        calls = []
                    self.send_response(200)
                    self.send_header("Content-Type", "text/event-stream")
                    self.end_headers()
                    w = lambda d: self.wfile.write(b"data: " + json.dumps(d).encode() + b"\n\n")
                    for i in range(0, len(content), 7):
                        w({"choices": [{"delta": {"content": content[i:i + 7]}}]})
                    for i, (n, a) in enumerate(calls):
                        s = json.dumps(a)
                        w({"choices": [{"delta": {"tool_calls": [{"index": i, "id": f"c{i}", "function": {"name": n, "arguments": s[:5]}}]}}]})
                        w({"choices": [{"delta": {"tool_calls": [{"index": i, "function": {"arguments": s[5:]}}]}}]})
                    w({"choices": [], "usage": {"prompt_tokens": 1000, "completion_tokens": 500}})
                    self.wfile.write(b"data: [DONE]\n\n")
                    return
                self._json({}, 404)

        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.srv.daemon_threads = True
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def close(self):
        self.srv.shutdown()
        self.srv.server_close()
