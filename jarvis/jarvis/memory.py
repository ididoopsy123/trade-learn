"""Conversation log and long-term memory with hybrid (keyword + embedding) retrieval."""
import json, logging, math, re, threading, time

from . import llm

log = logging.getLogger("jarvis.memory")
STOP = set("""a an the and or but if then so to of in on at for with about from by is are was were be been am
i me my you your it its this that these those what which who whom how when where why do does did can could
would should will shall may might must have has had not no yes please jarvis tell show give know just
really very there here they them their we our us he she him her his hers ok okay hey hi hello thanks thank""".split())


def fts_query(text):
    words = [w for w in re.findall(r"\w+", text.lower()) if w not in STOP and len(w) > 1]
    return " OR ".join(f'"{w}"' for w in dict.fromkeys(words))


# ---------------------------------------------------------------- conversations
def new_conversation(db, title="New conversation"):
    t = time.time()
    return db.x("insert into conversations(title,created,updated) values(?,?,?)", (title, t, t))


def latest_conversation(db):
    r = db.one("select id from conversations order by updated desc limit 1")
    return r["id"] if r else new_conversation(db)


def add_message(db, conv_id, role, content):
    t = time.time()
    mid = db.x("insert into messages(conv_id,role,content,ts) values(?,?,?,?)", (conv_id, role, content, t))
    db.x("update conversations set updated=? where id=?", (t, conv_id))
    if role == "user":
        conv = db.one("select title from conversations where id=?", (conv_id,))
        if conv and conv["title"] == "New conversation":
            db.x("update conversations set title=? where id=?", (content[:60], conv_id))
    return mid


def recent_messages(db, conv_id, limit=16):
    rows = db.q("select role,content,ts from messages where conv_id=? order by id desc limit ?", (conv_id, limit))
    return rows[::-1]


def search_messages(db, query, exclude_conv=None, k=3):
    q = fts_query(query)
    if not q:
        return []
    return db.q("""select m.id, m.conv_id, m.role, m.content, m.ts from messages_fts f
                   join messages m on m.id=f.rowid
                   where messages_fts match ? and m.conv_id != ? and m.role='user'
                   order by bm25(messages_fts) limit ?""", (q, exclude_conv or -1, k))


# ---------------------------------------------------------------- long-term memory
def _cos(a, b):
    num = sum(x * y for x, y in zip(a, b))
    den = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return num / den if den else 0.0


def _norm(s):
    return " ".join(re.findall(r"\w+", s.lower().replace("'", "").replace("\u2019", "")))


def remember(db, text, kind="fact", source="user"):
    """Store a memory, merging with a near-duplicate if one exists. Returns (id, created_new)."""
    text = text.strip()
    if not text:
        raise ValueError("empty memory")
    vec = llm.embed(db, text)
    t = time.time()
    for m in search(db, text, k=3, touch=False, vec=vec):
        same_words = _norm(m["text"]) == _norm(text)
        if same_words or (vec and m.get("_vec") and _cos(vec, m["_vec"]) > 0.92):
            db.x("update memories set text=?, updated=?, embedding=coalesce(?, embedding) where id=?",
                 (text, t, json.dumps(vec) if vec else None, m["id"]))
            return m["id"], False
    mid = db.x("insert into memories(text,kind,created,updated,embedding,source) values(?,?,?,?,?,?)",
               (text, kind, t, t, json.dumps(vec) if vec else None, source))
    return mid, True


def forget(db, mid):
    if not db.one("select id from memories where id=?", (mid,)):
        return False
    db.x("delete from memories where id=?", (mid,))
    return True


def search(db, query, k=6, touch=True, vec=None):
    """Reciprocal-rank fusion of BM25 keyword ranks and embedding similarity ranks."""
    scores, rows = {}, {}
    q = fts_query(query)
    if q:
        for rank, r in enumerate(db.q("""select m.* from memories_fts f join memories m on m.id=f.rowid
                                         where memories_fts match ? order by bm25(memories_fts) limit 20""", (q,))):
            rows[r["id"]] = r
            scores[r["id"]] = scores.get(r["id"], 0) + 1 / (60 + rank)
    if vec is None and query.strip():
        vec = llm.embed(db, query)
    if vec:
        sims = []
        for r in db.q("select * from memories where embedding is not null"):
            r["_vec"] = json.loads(r["embedding"])
            sims.append((_cos(vec, r["_vec"]), r))
        sims.sort(key=lambda s: -s[0])
        for rank, (sim, r) in enumerate(sims[:20]):
            if sim < 0.45:
                break
            rows.setdefault(r["id"], r)["_vec"] = r["_vec"]
            scores[r["id"]] = scores.get(r["id"], 0) + 1 / (60 + rank)
    best = sorted(scores, key=lambda i: -scores[i])[:k]
    if touch and best:
        db.x(f"update memories set last_used=?, uses=uses+1 where id in ({','.join('?' * len(best))})",
             (time.time(), *best))
    out = []
    for i in best:
        r = rows[i]
        if "_vec" not in r and r.get("embedding"):
            r["_vec"] = json.loads(r["embedding"])
        r.pop("embedding", None)
        out.append(r)
    return out


def list_memories(db, query="", limit=200):
    if query.strip():
        return [{k: v for k, v in r.items() if k != "_vec"} for r in search(db, query, k=limit, touch=False)]
    return db.q("select id,text,kind,created,updated,uses from memories order by updated desc limit ?", (limit,))


EXTRACT_PROMPT = """You maintain the long-term memory of a personal assistant.
Read the exchange and list NEW durable facts about the user worth remembering for future conversations:
identity, preferences, people in their life, ongoing projects, goals, routines, important dates, possessions.
Skip small talk, one-off requests, questions, and anything about the assistant itself.
Write each fact as a short standalone sentence in third person, e.g. "The user's sister is named Maya."
Return JSON only: {"facts": ["..."]} and {"facts": []} if there is nothing worth keeping.

Already known (do not repeat): %s

User: %s
Assistant: %s"""


def extract_async(db, user_text, reply, on_saved=None):
    def run():
        try:
            known = "; ".join(m["text"] for m in search(db, user_text, k=8, touch=False)) or "nothing yet"
            res = llm.chat(db, [{"role": "user", "content": EXTRACT_PROMPT % (known, user_text, reply)}],
                           json_mode=True, allow_cloud=False)
            facts = (llm.parse_json(res["content"]) or {}).get("facts") or []
            saved = []
            for f in facts[:5]:
                if isinstance(f, str) and 8 <= len(f) <= 300:
                    mid, new = remember(db, f, kind="fact", source="auto")
                    if new:
                        saved.append(f)
            if saved and on_saved:
                on_saved(saved)
        except Exception as e:  # memory extraction is best effort; never break the conversation
            log.info("memory extraction skipped: %s", e)
    th = threading.Thread(target=run, daemon=True)
    th.start()
    return th
