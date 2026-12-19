import json
from pathlib import Path

from flask import Blueprint, jsonify

from app.routes.auth import login_required
from app.services.emotion_service import get_analyzer

model_info_bp = Blueprint("model_info", __name__, url_prefix="/api/model")

REPORT_PATH = Path(__file__).resolve().parents[3] / "ml_engine" / "artifacts" / "benchmark_report.json"


@model_info_bp.get("/info")
@login_required
def get_model_info():
    analyzer = get_analyzer()
    payload = {
        "active_model_version": analyzer.model_version,
        "ml_ready": getattr(analyzer, "ml_ready", False),
        "confidence_cutoff": getattr(analyzer, "confidence_cutoff", 0.35),
        "report": None,
    }
    if REPORT_PATH.exists():
        try:
            payload["report"] = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
        except Exception:
            payload["report"] = None
    return jsonify(payload), 200
