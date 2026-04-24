"""
AutoForge AI - Self-Improving LLM System Backend
Closed-loop LLMOps: Generate -> Evaluate -> Feedback -> Dataset -> Optimize -> Deploy
"""
import os
import re
import json
import uuid
import time
import random
import logging
import asyncio
from pathlib import Path
from datetime import datetime, timezone
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict

from google import genai
from google.genai import types, errors

# ------------------------------------------------------------
# Setup
# ------------------------------------------------------------
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
GOOGLE_API_KEY = os.environ.get("GOOGLE_API_KEY", os.environ.get("GEMINI_API_KEY", os.environ.get("AUTOFORGE_LLM_KEY", "")))
# Initialize GenAI Client
genai_client = genai.Client(api_key=GOOGLE_API_KEY)

GEN_MODEL = "gemini-3-flash-preview"
JUDGE_MODEL = "gemini-3-flash-preview"

import certifi

client = AsyncIOMotorClient(MONGO_URL, tlsCAFile=certifi.where())
db = client[DB_NAME]

app = FastAPI(title="AutoForge AI")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
log = logging.getLogger("autoforge")


# ------------------------------------------------------------
# Models
# ------------------------------------------------------------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class PromptVersion(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    content: str
    is_active: bool = False
    performance_score: float = 0.0
    usage_count: int = 0
    created_at: str = Field(default_factory=now_iso)


class PromptCreate(BaseModel):
    name: str
    content: str
    set_active: bool = False


class Scores(BaseModel):
    relevance: float
    accuracy: float
    coherence: float
    overall: float
    rationale: str = ""


class Interaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    query: str
    response: str
    prompt_version_id: str
    prompt_version_name: str
    scores: Scores
    feedback: Optional[Literal["up", "down"]] = None
    regeneration_count: int = 0
    latency_ms: int = 0
    response_chars: int = 0
    created_at: str = Field(default_factory=now_iso)


class GenerateRequest(BaseModel):
    query: str
    prompt_version_id: Optional[str] = None  # if None, use active


class FeedbackRequest(BaseModel):
    interaction_id: str
    rating: Literal["up", "down"]


class ABTestRequest(BaseModel):
    prompt_a_id: str
    prompt_b_id: str
    queries: List[str]


# ------------------------------------------------------------
# Helpers
# ------------------------------------------------------------
DEFAULT_SYSTEM_PROMPT = (
    "You are AutoForge, a precise and helpful AI assistant. "
    "Answer the user's question clearly, accurately, and concisely. "
    "Prefer structured answers when helpful. Avoid filler. Do not hallucinate."
)


async def get_active_prompt() -> dict:
    doc = await db.prompts.find_one({"is_active": True}, {"_id": 0})
    if not doc:
        # ensure default exists
        seeded = await seed_default_prompt()
        return seeded
    return doc


async def seed_default_prompt() -> dict:
    existing = await db.prompts.find_one({"name": "v1-baseline"}, {"_id": 0})
    any_active = await db.prompts.find_one({"is_active": True}, {"_id": 0})
    if existing:
        # Only re-activate v1-baseline if nothing is currently active
        if not any_active:
            await db.prompts.update_one({"id": existing["id"]}, {"$set": {"is_active": True}})
            existing["is_active"] = True
        return existing
    pv = PromptVersion(
        name="v1-baseline",
        content=DEFAULT_SYSTEM_PROMPT,
        is_active=not any_active,
    ).model_dump()
    await db.prompts.insert_one(pv.copy())
    return pv


async def seed_demo_prompts():
    """Add a couple of alternative prompt versions for nice A/B testing demos."""
    alternatives = [
        {
            "name": "v2-structured",
            "content": (
                "You are AutoForge, a world-class technical assistant. For every answer: "
                "(1) start with a one-line TL;DR, (2) provide 2-4 key points as bullets, "
                "(3) end with a concrete example if relevant. Be factual and concise."
            ),
        },
        {
            "name": "v3-step-by-step",
            "content": (
                "You are AutoForge, an expert assistant. Think step-by-step silently, then "
                "produce a crisp final answer in at most 6 sentences. Prioritize correctness "
                "and clarity. If uncertain, say so."
            ),
        },
    ]
    for a in alternatives:
        exists = await db.prompts.find_one({"name": a["name"]}, {"_id": 0})
        if exists:
            continue
        pv = PromptVersion(name=a["name"], content=a["content"], is_active=False).model_dump()
        await db.prompts.insert_one(pv.copy())


def _new_session_id() -> str:
    return f"autoforge-{uuid.uuid4().hex[:12]}"


async def generate_response(query: str, system_prompt: str) -> str:
    try:
        response = await genai_client.aio.models.generate_content(
            model=GEN_MODEL,
            contents=query,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                safety_settings=[
                    types.SafetySetting(category="HARM_CATEGORY_HARASSMENT", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_HATE_SPEECH", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_DANGEROUS_CONTENT", threshold="BLOCK_NONE"),
                ]
            ),
        )
        if not response.text:
            raise ValueError("Model returned an empty response (possibly blocked by safety filters).")
        return response.text.strip()
    except errors.ClientError as e:
        if "429" in str(e) or "RESOURCE_EXHAUSTED" in str(e):
            log.warning(f"Quota exceeded: {e}")
            raise HTTPException(status_code=429, detail="Gemini API Quota exceeded. Please try again in a few minutes.")
        log.error(f"Generation client error: {e}")
        raise HTTPException(status_code=502, detail=f"Gemini API error: {str(e)}")
    except Exception as e:
        log.error(f"Generation failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate response: {str(e)}")


JUDGE_SYSTEM = (
    "You are a strict but fair LLM-as-judge evaluator. Given a user query and an AI response, "
    "score the response on three dimensions from 0.0 to 1.0:\n"
    "- relevance: how well it addresses the query\n"
    "- accuracy: factual correctness and reliability\n"
    "- coherence: clarity, structure, and readability\n\n"
    "Return ONLY a compact JSON object with keys relevance, accuracy, coherence, rationale. "
    "No markdown, no code fences, no extra text."
)


def _parse_judge_json(text: str) -> dict:
    text = text.strip()
    # strip possible code fences
    text = re.sub(r"^```(?:json)?", "", text).strip()
    text = re.sub(r"```$", "", text).strip()
    # extract first JSON object
    m = re.search(r"\{.*\}", text, re.DOTALL)
    if m:
        text = m.group(0)
    return json.loads(text)


def _clip(x, lo=0.0, hi=1.0):
    try:
        x = float(x)
    except Exception:
        return lo
    return max(lo, min(hi, x))


async def evaluate_response(query: str, response: str) -> Scores:
    judge_query = (
        f"USER QUERY:\n{query}\n\n"
        f"AI RESPONSE:\n{response}\n\n"
        "Now output the JSON."
    )
    try:
        raw = await genai_client.aio.models.generate_content(
            model=JUDGE_MODEL,
            contents=judge_query,
            config=types.GenerateContentConfig(
                system_instruction=JUDGE_SYSTEM,
                safety_settings=[
                    types.SafetySetting(category="HARM_CATEGORY_HARASSMENT", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_HATE_SPEECH", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_DANGEROUS_CONTENT", threshold="BLOCK_NONE"),
                ]
            ),
        )
        data = _parse_judge_json(raw.text)
        rel = _clip(data.get("relevance", 0))
        acc = _clip(data.get("accuracy", 0))
        coh = _clip(data.get("coherence", 0))
        rationale = str(data.get("rationale", ""))[:500]
    except errors.ClientError as e:
        log.warning(f"Judge API error: {e}")
        # For judge, we can return neutral scores instead of failing the whole request
        rel = acc = coh = 0.5
        rationale = f"Judge call failed (API Error: {str(e)}). Default neutral scores applied."
    except Exception as e:
        log.warning(f"Judge parse failed, defaulting. Error: {e}")
        rel = acc = coh = 0.5
        rationale = "Judge output could not be parsed; default neutral scores."
    overall = round((rel + acc + coh) / 3.0, 4)
    return Scores(
        relevance=round(rel, 4),
        accuracy=round(acc, 4),
        coherence=round(coh, 4),
        overall=overall,
        rationale=rationale,
    )


async def update_prompt_performance(prompt_id: str):
    """Recompute average overall score and usage count for a prompt version."""
    pipeline = [
        {"$match": {"prompt_version_id": prompt_id}},
        {
            "$group": {
                "_id": "$prompt_version_id",
                "avg": {"$avg": "$scores.overall"},
                "count": {"$sum": 1},
            }
        },
    ]
    agg = await db.interactions.aggregate(pipeline).to_list(1)
    if agg:
        await db.prompts.update_one(
            {"id": prompt_id},
            {"$set": {"performance_score": round(agg[0]["avg"] or 0.0, 4), "usage_count": agg[0]["count"]}},
        )


# ------------------------------------------------------------
# Routes: Core
# ------------------------------------------------------------
@api.get("/")
async def root():
    return {"service": "AutoForge AI", "status": "online", "time": now_iso()}


@api.get("/health")
async def health():
    # quick ping to ensure mongo is reachable
    try:
        await db.command("ping")
        return {"status": "healthy", "db": "ok"}
    except Exception as e:
        return {"status": "degraded", "error": str(e)}


# ------------------------------------------------------------
# Routes: Generate & Feedback
# ------------------------------------------------------------
@api.post("/generate", response_model=Interaction)
async def generate(req: GenerateRequest):
    if not req.query or not req.query.strip():
        raise HTTPException(status_code=400, detail="query is required")

    if req.prompt_version_id:
        prompt = await db.prompts.find_one({"id": req.prompt_version_id}, {"_id": 0})
        if not prompt:
            raise HTTPException(status_code=404, detail="prompt_version_id not found")
    else:
        prompt = await get_active_prompt()

    t0 = time.time()
    # This might raise HTTPException
    response_text = await generate_response(req.query, prompt["content"])
    latency_ms = int((time.time() - t0) * 1000)

    # Evaluate the successful response
    scores = await evaluate_response(req.query, response_text)

    interaction = Interaction(
        query=req.query,
        response=response_text,
        prompt_version_id=prompt["id"],
        prompt_version_name=prompt["name"],
        scores=scores,
        latency_ms=latency_ms,
        response_chars=len(response_text),
    )
    doc = interaction.model_dump()
    await db.interactions.insert_one(doc.copy())
    await update_prompt_performance(prompt["id"])
    return interaction


@api.post("/regenerate/{interaction_id}", response_model=Interaction)
async def regenerate(interaction_id: str):
    prev = await db.interactions.find_one({"id": interaction_id}, {"_id": 0})
    if not prev:
        raise HTTPException(status_code=404, detail="interaction not found")
    new_req = GenerateRequest(query=prev["query"], prompt_version_id=prev["prompt_version_id"])
    new_inter = await generate(new_req)
    # increment regen count
    await db.interactions.update_one(
        {"id": new_inter.id},
        {"$set": {"regeneration_count": prev.get("regeneration_count", 0) + 1}},
    )
    new_inter.regeneration_count = prev.get("regeneration_count", 0) + 1
    return new_inter


@api.post("/feedback")
async def post_feedback(req: FeedbackRequest):
    res = await db.interactions.update_one(
        {"id": req.interaction_id}, {"$set": {"feedback": req.rating}}
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="interaction not found")
    return {"ok": True}


@api.get("/interactions", response_model=List[Interaction])
async def list_interactions(
    limit: int = Query(50, ge=1, le=200),
    min_score: Optional[float] = None,
    prompt_version_id: Optional[str] = None,
    feedback: Optional[Literal["up", "down"]] = None,
):
    q: dict = {}
    if min_score is not None:
        q["scores.overall"] = {"$gte": float(min_score)}
    if prompt_version_id:
        q["prompt_version_id"] = prompt_version_id
    if feedback:
        q["feedback"] = feedback
    cur = db.interactions.find(q, {"_id": 0}).sort("created_at", -1).limit(limit)
    items = await cur.to_list(limit)
    return items


@api.get("/interactions/{interaction_id}", response_model=Interaction)
async def get_interaction(interaction_id: str):
    item = await db.interactions.find_one({"id": interaction_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="interaction not found")
    return item


# ------------------------------------------------------------
# Routes: Prompts
# ------------------------------------------------------------
@api.get("/prompts", response_model=List[PromptVersion])
async def list_prompts():
    cur = db.prompts.find({}, {"_id": 0}).sort("created_at", 1)
    return await cur.to_list(500)


@api.post("/prompts", response_model=PromptVersion)
async def create_prompt(req: PromptCreate):
    if not req.name.strip() or not req.content.strip():
        raise HTTPException(status_code=400, detail="name and content required")
    existing = await db.prompts.find_one({"name": req.name}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="prompt name already exists")
    pv = PromptVersion(name=req.name.strip(), content=req.content, is_active=False).model_dump()
    await db.prompts.insert_one(pv.copy())
    if req.set_active:
        await _activate(pv["id"])
        pv["is_active"] = True
    return pv


async def _activate(prompt_id: str):
    exists = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    if not exists:
        raise HTTPException(status_code=404, detail="prompt not found")
    await db.prompts.update_many({}, {"$set": {"is_active": False}})
    await db.prompts.update_one({"id": prompt_id}, {"$set": {"is_active": True}})


@api.put("/prompts/{prompt_id}/activate")
async def activate_prompt(prompt_id: str):
    await _activate(prompt_id)
    return {"ok": True, "active_id": prompt_id}


@api.delete("/prompts/{prompt_id}")
async def delete_prompt(prompt_id: str):
    doc = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="prompt not found")
    if doc.get("is_active"):
        raise HTTPException(status_code=400, detail="cannot delete active prompt; activate another first")
    await db.prompts.delete_one({"id": prompt_id})
    return {"ok": True}


# ------------------------------------------------------------
# Routes: A/B Test
# ------------------------------------------------------------
@api.post("/ab-test/run")
async def ab_test_run(req: ABTestRequest):
    if req.prompt_a_id == req.prompt_b_id:
        raise HTTPException(status_code=400, detail="prompt_a_id and prompt_b_id must differ")
    if not req.queries:
        raise HTTPException(status_code=400, detail="queries list cannot be empty")
    if len(req.queries) > 10:
        raise HTTPException(status_code=400, detail="max 10 queries per A/B run")

    pa = await db.prompts.find_one({"id": req.prompt_a_id}, {"_id": 0})
    pb = await db.prompts.find_one({"id": req.prompt_b_id}, {"_id": 0})
    if not pa or not pb:
        raise HTTPException(status_code=404, detail="one or both prompts not found")

    rounds = []
    a_wins = 0
    b_wins = 0
    ties = 0
    for q in req.queries:
        q = q.strip()
        if not q:
            continue
        # generate both in parallel
        ra, rb = await asyncio.gather(
            _gen_and_score(q, pa),
            _gen_and_score(q, pb),
        )
        winner = "tie"
        if ra.scores.overall > rb.scores.overall + 0.001:
            winner = "A"
            a_wins += 1
        elif rb.scores.overall > ra.scores.overall + 0.001:
            winner = "B"
            b_wins += 1
        else:
            ties += 1
        rounds.append({
            "query": q,
            "a": ra.model_dump(),
            "b": rb.model_dump(),
            "winner": winner,
        })

    result = {
        "id": str(uuid.uuid4()),
        "prompt_a": pa,
        "prompt_b": pb,
        "rounds": rounds,
        "summary": {
            "total": len(rounds),
            "a_wins": a_wins,
            "b_wins": b_wins,
            "ties": ties,
            "a_win_rate": round(a_wins / len(rounds), 4) if rounds else 0.0,
            "b_win_rate": round(b_wins / len(rounds), 4) if rounds else 0.0,
        },
        "created_at": now_iso(),
    }
    await db.ab_tests.insert_one(result.copy())
    await update_prompt_performance(pa["id"])
    await update_prompt_performance(pb["id"])
    # strip mongo id safety
    result.pop("_id", None)
    return result


async def _gen_and_score(query: str, prompt: dict) -> Interaction:
    t0 = time.time()
    try:
        resp = await generate_response(query, prompt["content"])
        latency = int((time.time() - t0) * 1000)
        scores = await evaluate_response(query, resp)
    except HTTPException as e:
        # For A/B testing internal calls, we return a failed interaction instead of crashing the batch
        resp = f"ERROR: {e.detail}"
        latency = int((time.time() - t0) * 1000)
        scores = Scores(relevance=0, accuracy=0, coherence=0, overall=0, rationale=f"Failed: {e.detail}")

    interaction = Interaction(
        query=query,
        response=resp,
        prompt_version_id=prompt["id"],
        prompt_version_name=prompt["name"],
        scores=scores,
        latency_ms=latency,
        response_chars=len(resp),
    )
    await db.interactions.insert_one(interaction.model_dump().copy())
    return interaction


@api.get("/ab-test/history")
async def ab_history(limit: int = 20):
    cur = db.ab_tests.find({}, {"_id": 0, "rounds": 0}).sort("created_at", -1).limit(limit)
    return await cur.to_list(limit)


# ------------------------------------------------------------
# Routes: Dataset
# ------------------------------------------------------------
def _to_dataset_entry(inter: dict) -> dict:
    """Convert an interaction into instruction/input/output training sample."""
    return {
        "instruction": inter["query"],
        "input": "",
        "output": inter["response"],
        "quality_score": inter["scores"]["overall"],
        "prompt_version": inter["prompt_version_name"],
        "feedback": inter.get("feedback"),
        "source_id": inter["id"],
    }


def _dedupe(entries: List[dict]) -> List[dict]:
    seen = set()
    out = []
    for e in entries:
        key = e["instruction"].strip().lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(e)
    return out


async def _curated_entries(min_score: float = 0.75, limit: int = 500) -> List[dict]:
    q = {
        "$and": [
            {"$or": [{"scores.overall": {"$gte": min_score}}, {"feedback": "up"}]},
            {"$or": [{"feedback": {"$ne": "down"}}, {"feedback": {"$exists": False}}]},
        ]
    }
    cur = db.interactions.find(q, {"_id": 0}).sort("scores.overall", -1).limit(limit)
    items = await cur.to_list(limit)
    return _dedupe([_to_dataset_entry(i) for i in items])


@api.get("/datasets/preview")
async def dataset_preview(min_score: float = 0.75, limit: int = 50):
    entries = await _curated_entries(min_score=min_score, limit=limit)
    return {"count": len(entries), "min_score": min_score, "entries": entries}


@api.get("/datasets/export")
async def dataset_export(min_score: float = 0.75):
    entries = await _curated_entries(min_score=min_score, limit=5000)

    def stream():
        for e in entries:
            yield json.dumps(e, ensure_ascii=False) + "\n"

    filename = f"autoforge_dataset_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.jsonl"
    return StreamingResponse(
        stream(),
        media_type="application/x-ndjson",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ------------------------------------------------------------
# Routes: Metrics
# ------------------------------------------------------------
@api.get("/metrics")
async def metrics():
    total = await db.interactions.count_documents({})
    up = await db.interactions.count_documents({"feedback": "up"})
    down = await db.interactions.count_documents({"feedback": "down"})
    none_fb = total - up - down

    prompts_count = await db.prompts.count_documents({})
    ab_runs = await db.ab_tests.count_documents({})

    # average scores
    pipeline = [
        {
            "$group": {
                "_id": None,
                "avg_overall": {"$avg": "$scores.overall"},
                "avg_relevance": {"$avg": "$scores.relevance"},
                "avg_accuracy": {"$avg": "$scores.accuracy"},
                "avg_coherence": {"$avg": "$scores.coherence"},
                "avg_latency": {"$avg": "$latency_ms"},
            }
        }
    ]
    agg = await db.interactions.aggregate(pipeline).to_list(1)
    averages = agg[0] if agg else {}
    averages.pop("_id", None)

    # dataset size estimate
    ds_entries = await _curated_entries(limit=5000)

    # score distribution buckets 0-0.2, 0.2-0.4, 0.4-0.6, 0.6-0.8, 0.8-1.0
    bucket_pipeline = [
        {
            "$bucket": {
                "groupBy": "$scores.overall",
                "boundaries": [0, 0.2, 0.4, 0.6, 0.8, 1.0001],
                "default": "other",
                "output": {"count": {"$sum": 1}},
            }
        }
    ]
    buckets = await db.interactions.aggregate(bucket_pipeline).to_list(10)

    return {
        "total_interactions": total,
        "feedback": {"up": up, "down": down, "none": none_fb},
        "prompt_versions": prompts_count,
        "ab_test_runs": ab_runs,
        "dataset_size": len(ds_entries),
        "averages": {k: (round(v, 4) if isinstance(v, (int, float)) else v) for k, v in averages.items()},
        "score_distribution": buckets,
    }


@api.get("/metrics/trends")
async def metrics_trends(limit: int = 50):
    cur = (
        db.interactions.find({}, {"_id": 0, "created_at": 1, "scores.overall": 1, "prompt_version_name": 1})
        .sort("created_at", -1)
        .limit(limit)
    )
    items = await cur.to_list(limit)
    items.reverse()
    return [
        {
            "created_at": i["created_at"],
            "overall": i["scores"]["overall"],
            "prompt_version_name": i.get("prompt_version_name", ""),
        }
        for i in items
    ]


@api.get("/metrics/prompt-comparison")
async def prompt_comparison():
    pipeline = [
        {
            "$group": {
                "_id": "$prompt_version_name",
                "avg_overall": {"$avg": "$scores.overall"},
                "avg_relevance": {"$avg": "$scores.relevance"},
                "avg_accuracy": {"$avg": "$scores.accuracy"},
                "avg_coherence": {"$avg": "$scores.coherence"},
                "count": {"$sum": 1},
            }
        },
        {"$sort": {"avg_overall": -1}},
    ]
    agg = await db.interactions.aggregate(pipeline).to_list(50)
    return [
        {
            "name": a["_id"],
            "avg_overall": round(a["avg_overall"] or 0, 4),
            "avg_relevance": round(a["avg_relevance"] or 0, 4),
            "avg_accuracy": round(a["avg_accuracy"] or 0, 4),
            "avg_coherence": round(a["avg_coherence"] or 0, 4),
            "count": a["count"],
        }
        for a in agg
    ]


# ------------------------------------------------------------
# App wiring
# ------------------------------------------------------------
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_start():
    await seed_default_prompt()
    await seed_demo_prompts()
    log.info("AutoForge AI started. Active prompts seeded.")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=True)
