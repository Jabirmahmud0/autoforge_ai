"""
AutoForge AI - backend API regression tests.
Covers: health, prompts CRUD, generate+evaluate, feedback, regenerate,
interactions filters, A/B test, datasets, metrics.
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://complete-build-21.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

# Try to read from frontend/.env if not in env
if "REACT_APP_BACKEND_URL" not in os.environ:
    try:
        with open("/app/frontend/.env") as f:
            for line in f:
                if line.startswith("REACT_APP_BACKEND_URL="):
                    BASE_URL = line.split("=", 1)[1].strip().strip('"').rstrip("/")
                    API = f"{BASE_URL}/api"
                    break
    except Exception:
        pass


@pytest.fixture(scope="session")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ----- Health -----
class TestHealth:
    def test_root(self, s):
        r = s.get(f"{API}/")
        assert r.status_code == 200
        d = r.json()
        assert d.get("service") == "AutoForge AI"
        assert d.get("status") == "online"

    def test_health(self, s):
        r = s.get(f"{API}/health")
        assert r.status_code == 200
        d = r.json()
        assert d["status"] == "healthy"
        assert d["db"] == "ok"


# ----- Prompts -----
class TestPrompts:
    def test_list_prompts_seeded(self, s):
        r = s.get(f"{API}/prompts")
        assert r.status_code == 200
        prompts = r.json()
        names = [p["name"] for p in prompts]
        assert "v1-baseline" in names
        assert "v2-structured" in names
        assert "v3-step-by-step" in names
        active = [p for p in prompts if p["is_active"]]
        assert len(active) >= 1

    def test_create_activate_delete(self, s):
        name = f"TEST_pv_{uuid.uuid4().hex[:6]}"
        r = s.post(f"{API}/prompts", json={
            "name": name,
            "content": "You are a helpful test assistant. Be very brief.",
            "set_active": False,
        })
        assert r.status_code == 200, r.text
        created = r.json()
        assert created["name"] == name
        assert created["is_active"] is False
        pid = created["id"]

        # Activate it
        ra = s.put(f"{API}/prompts/{pid}/activate")
        assert ra.status_code == 200
        assert ra.json()["active_id"] == pid

        # Verify it's active and others are not
        plist = s.get(f"{API}/prompts").json()
        active = [p for p in plist if p["is_active"]]
        assert len(active) == 1 and active[0]["id"] == pid

        # Cannot delete active prompt
        rd_fail = s.delete(f"{API}/prompts/{pid}")
        assert rd_fail.status_code == 400

        # Re-activate v1-baseline to free this one for delete
        baseline = next(p for p in plist if p["name"] == "v1-baseline")
        s.put(f"{API}/prompts/{baseline['id']}/activate")

        # Now delete
        rd = s.delete(f"{API}/prompts/{pid}")
        assert rd.status_code == 200

        # Confirm gone
        plist2 = s.get(f"{API}/prompts").json()
        assert not any(p["id"] == pid for p in plist2)

    def test_duplicate_name_rejected(self, s):
        r = s.post(f"{API}/prompts", json={
            "name": "v1-baseline",
            "content": "dup",
        })
        assert r.status_code == 400


# ----- Generate, Evaluate, Feedback, Regenerate -----
class TestGenerateFlow:
    interaction_id = None
    prompt_version_id = None

    def test_generate_uses_active_prompt(self, s):
        r = s.post(f"{API}/generate", json={"query": "What is 2+2? Answer in one word."}, timeout=60)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["query"].startswith("What is 2+2")
        assert isinstance(d["response"], str) and len(d["response"]) > 0
        assert d["prompt_version_name"] == "v1-baseline"
        for k in ["relevance", "accuracy", "coherence", "overall"]:
            v = d["scores"][k]
            assert 0.0 <= v <= 1.0
        assert d["latency_ms"] > 0
        assert d["response_chars"] == len(d["response"])
        TestGenerateFlow.interaction_id = d["id"]
        TestGenerateFlow.prompt_version_id = d["prompt_version_id"]

    def test_generate_empty_query_rejected(self, s):
        r = s.post(f"{API}/generate", json={"query": "   "})
        assert r.status_code == 400

    def test_generate_with_specific_prompt(self, s):
        prompts = s.get(f"{API}/prompts").json()
        v2 = next(p for p in prompts if p["name"] == "v2-structured")
        r = s.post(f"{API}/generate", json={
            "query": "Name the capital of France.",
            "prompt_version_id": v2["id"],
        }, timeout=60)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["prompt_version_id"] == v2["id"]
        assert d["prompt_version_name"] == "v2-structured"

    def test_generate_invalid_prompt_id(self, s):
        r = s.post(f"{API}/generate", json={
            "query": "Hello", "prompt_version_id": "does-not-exist",
        })
        assert r.status_code == 404

    def test_feedback_up(self, s):
        assert TestGenerateFlow.interaction_id
        r = s.post(f"{API}/feedback", json={
            "interaction_id": TestGenerateFlow.interaction_id,
            "rating": "up",
        })
        assert r.status_code == 200
        # Verify persisted
        g = s.get(f"{API}/interactions/{TestGenerateFlow.interaction_id}")
        assert g.status_code == 200
        assert g.json()["feedback"] == "up"

    def test_feedback_invalid_id(self, s):
        r = s.post(f"{API}/feedback", json={
            "interaction_id": "nope-" + uuid.uuid4().hex,
            "rating": "down",
        })
        assert r.status_code == 404

    def test_regenerate(self, s):
        assert TestGenerateFlow.interaction_id
        r = s.post(f"{API}/regenerate/{TestGenerateFlow.interaction_id}", timeout=60)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["id"] != TestGenerateFlow.interaction_id
        assert d["regeneration_count"] == 1

    def test_interactions_filters(self, s):
        # min_score
        r = s.get(f"{API}/interactions", params={"min_score": 0, "limit": 10})
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        assert all(i["scores"]["overall"] >= 0 for i in items)
        # filter by prompt_version_id
        if TestGenerateFlow.prompt_version_id:
            r2 = s.get(f"{API}/interactions", params={
                "prompt_version_id": TestGenerateFlow.prompt_version_id, "limit": 20,
            })
            assert r2.status_code == 200
            for i in r2.json():
                assert i["prompt_version_id"] == TestGenerateFlow.prompt_version_id
        # filter by feedback
        r3 = s.get(f"{API}/interactions", params={"feedback": "up", "limit": 10})
        assert r3.status_code == 200
        for i in r3.json():
            assert i["feedback"] == "up"


# ----- A/B Test -----
class TestABTest:
    def test_ab_run(self, s):
        prompts = s.get(f"{API}/prompts").json()
        pa = next(p for p in prompts if p["name"] == "v1-baseline")
        pb = next(p for p in prompts if p["name"] == "v2-structured")
        r = s.post(f"{API}/ab-test/run", json={
            "prompt_a_id": pa["id"],
            "prompt_b_id": pb["id"],
            "queries": ["What is Python?", "Define recursion in one sentence."],
        }, timeout=180)
        assert r.status_code == 200, r.text
        d = r.json()
        assert len(d["rounds"]) == 2
        for rd in d["rounds"]:
            assert rd["winner"] in ("A", "B", "tie")
            assert 0 <= rd["a"]["scores"]["overall"] <= 1
            assert 0 <= rd["b"]["scores"]["overall"] <= 1
        summ = d["summary"]
        assert summ["a_wins"] + summ["b_wins"] + summ["ties"] == 2
        assert "a_win_rate" in summ and "b_win_rate" in summ

    def test_ab_same_prompt_rejected(self, s):
        prompts = s.get(f"{API}/prompts").json()
        pa = prompts[0]
        r = s.post(f"{API}/ab-test/run", json={
            "prompt_a_id": pa["id"], "prompt_b_id": pa["id"], "queries": ["hi"],
        })
        assert r.status_code == 400


# ----- Datasets -----
class TestDatasets:
    def test_dataset_preview(self, s):
        r = s.get(f"{API}/datasets/preview", params={"min_score": 0.0, "limit": 50})
        assert r.status_code == 200
        d = r.json()
        assert "entries" in d and "count" in d
        assert d["count"] == len(d["entries"])
        if d["entries"]:
            e = d["entries"][0]
            assert "instruction" in e and "output" in e and "input" in e

    def test_dataset_export(self, s):
        r = s.get(f"{API}/datasets/export", params={"min_score": 0.0}, stream=True)
        assert r.status_code == 200
        cd = r.headers.get("Content-Disposition", "")
        assert "attachment" in cd and ".jsonl" in cd
        assert "application/x-ndjson" in r.headers.get("Content-Type", "")


# ----- Metrics -----
class TestMetrics:
    def test_metrics(self, s):
        r = s.get(f"{API}/metrics")
        assert r.status_code == 200
        d = r.json()
        for k in ["total_interactions", "feedback", "prompt_versions",
                  "ab_test_runs", "dataset_size", "averages", "score_distribution"]:
            assert k in d
        assert d["total_interactions"] > 0
        assert set(d["feedback"].keys()) == {"up", "down", "none"}

    def test_trends(self, s):
        r = s.get(f"{API}/metrics/trends", params={"limit": 20})
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        if data:
            assert "overall" in data[0] and "created_at" in data[0]

    def test_prompt_comparison(self, s):
        r = s.get(f"{API}/metrics/prompt-comparison")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        if data:
            row = data[0]
            for k in ["name", "avg_overall", "avg_relevance", "avg_accuracy", "avg_coherence", "count"]:
                assert k in row
