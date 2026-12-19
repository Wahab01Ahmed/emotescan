import os
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[2]
BACKEND = Path(__file__).resolve().parents[1]
for p in (str(ROOT), str(BACKEND)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app import create_app
from app.services.emotion_service import CORE_EMOTIONS, HybridMLAnalyzer


def test_health_endpoint():
    app = create_app()
    client = app.test_client()
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json()["status"] == "ok"


def test_model_info_requires_auth():
    app = create_app()
    client = app.test_client()
    res = client.get("/api/model/info")
    assert res.status_code == 401


def test_hybrid_ml_analyzer_loads_and_scores():
    analyzer = HybridMLAnalyzer()
    assert analyzer.ml_ready is True
    assert analyzer.model_version == "hybrid-ml-v2"

    q1 = SimpleNamespace(
        question_id=1,
        question_text="How overwhelmed do you feel?",
        question_type="likert",
        options_json={"min": 1, "max": 5, "emotion_tag": "stressed", "weight": 1.5},
    )
    q2 = SimpleNamespace(
        question_id=2,
        question_text="Anything on your mind?",
        question_type="text",
        options_json={},
    )
    answers = [
        {"question_id": 1, "numeric_value": 5, "answer_text": None},
        {"question_id": 2, "numeric_value": None, "answer_text": "Too many deadlines and pressure tonight."},
    ]
    result = analyzer.analyze([q1, q2], answers)
    assert result["dominant_label"] in (*CORE_EMOTIONS, "uncertain")
    assert set(result["scores"].keys()) == set(CORE_EMOTIONS)
    assert abs(sum(result["scores"].values()) - 1.0) < 0.02
    assert result["inference_ms"] < 3000


def test_hybrid_ml_analyzer_no_signal_dampening():
    analyzer = HybridMLAnalyzer()
    q_txt = SimpleNamespace(
        question_id=10,
        question_text="Note",
        question_type="text",
        options_json={},
    )
    q_lik = SimpleNamespace(
        question_id=11,
        question_text="Calm?",
        question_type="likert",
        options_json={"min": 1, "max": 5, "emotion_tag": "calm", "weight": 1.2},
    )
    res = analyzer.analyze(
        [q_lik, q_txt],
        [
            {"question_id": 11, "numeric_value": 5, "answer_text": None},
            {"question_id": 10, "numeric_value": None, "answer_text": "Attended two lectures and had lunch."},
        ],
    )
    assert res["meta"]["fusion_weights"]["text"] <= 0.10
