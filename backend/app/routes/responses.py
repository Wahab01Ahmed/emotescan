from collections import Counter
from flask import Blueprint, g, jsonify, request
from sqlalchemy import func

from app import db
from app.models import Answer, EmotionResult, Question, Questionnaire, Response
from app.routes.auth import login_required
from app.routes.questionnaires import can_view
from app.services.emotion_service import CORE_EMOTIONS, analyze_submission

responses_bp = Blueprint("responses", __name__, url_prefix="/api")


def _serialize_response_summary(resp):
    dominant = next(
        (r for r in resp.emotion_results if r.is_dominant),
        resp.emotion_results[0] if resp.emotion_results else None,
    )
    scores = {
        r.emotion_label: round(float(r.confidence_score), 4)
        for r in resp.emotion_results
        if r.emotion_label in CORE_EMOTIONS
    }
    return {
        "response_id": resp.response_id,
        "questionnaire_id": resp.questionnaire_id,
        "questionnaire_title": resp.questionnaire.title,
        "category": resp.questionnaire.category or "general",
        "is_custom": bool(resp.is_custom_snapshot) if resp.is_custom_snapshot is not None else not resp.questionnaire.is_template,
        "submitted_at": resp.submitted_at.isoformat(),
        "date": resp.submitted_at.date().isoformat(),
        "dominant_emotion": dominant.emotion_label if dominant else "pending",
        "confidence": round(float(dominant.confidence_score) * 100, 1) if dominant else None,
        "confidence_raw": round(float(dominant.confidence_score), 4) if dominant else None,
        "model_version": dominant.model_version if dominant else None,
        "inference_ms": resp.inference_ms,
        "scores": scores,
        "is_near_tie": (
            len(scores) >= 2
            and (lambda vals: vals[0] > 0 and (vals[0] - vals[1]) <= 0.03)(
                sorted(scores.values(), reverse=True)
            )
        ),
    }


def _serialize_response_detail(resp):
    payload = _serialize_response_summary(resp)
    q_map = {q.question_id: q for q in resp.questionnaire.questions}
    answers_out = []
    for ans in sorted(resp.answers, key=lambda a: q_map[a.question_id].order_index if a.question_id in q_map else 999):
        q = q_map.get(ans.question_id)
        answers_out.append(
            {
                "question_id": ans.question_id,
                "question_text": q.question_text if q else "Deleted question",
                "question_type": q.question_type if q else "text",
                "numeric_value": ans.numeric_value,
                "answer_text": ans.answer_text,
            }
        )
    payload["answers"] = answers_out
    payload["analysis_meta"] = resp.analysis_meta_json or {}
    return payload


@responses_bp.post("/questionnaires/<int:questionnaire_id>/responses")
@login_required
def submit_response(questionnaire_id):
    user = g.current_user
    qnr = db.session.get(Questionnaire, questionnaire_id)
    if not qnr:
        return jsonify({"error": "Questionnaire not found."}), 404
    if not can_view(user, qnr):
        return jsonify({"error": "Access denied."}), 403
    if qnr.status != "active":
        return jsonify({"error": "Publish this questionnaire (set status to active) before submitting."}), 400
    if not qnr.questions:
        return jsonify({"error": "This questionnaire has no questions."}), 400

    data = request.get_json(silent=True) or {}
    raw_answers = data.get("answers")
    if not isinstance(raw_answers, list):
        return jsonify({"error": "answers must be a list."}), 400

    q_map = {q.question_id: q for q in qnr.questions}
    submitted_map = {}
    for entry in raw_answers:
        if not isinstance(entry, dict):
            continue
        qid = entry.get("question_id")
        if not isinstance(qid, int) or qid not in q_map:
            return jsonify({"error": f"Unknown question_id: {qid}"}), 400
        submitted_map[qid] = entry

    missing_required = []
    validated_answers = []

    for q in qnr.questions:
        entry = submitted_map.get(q.question_id)
        if q.question_type == "likert":
            raw_val = entry.get("numeric_value") if entry else None
            if raw_val is None or raw_val == "":
                if q.is_required:
                    missing_required.append(q.question_id)
                continue
            try:
                num = float(raw_val)
            except (TypeError, ValueError):
                return jsonify({"error": f"Invalid numeric answer for '{q.question_text}'."}), 400
            opts = q.options_json if isinstance(q.options_json, dict) else {}
            min_v = float(opts.get("min", 1))
            max_v = float(opts.get("max", 5))
            if num < min_v or num > max_v:
                return jsonify({"error": f"Answer for '{q.question_text}' must be between {min_v:g} and {max_v:g}."}), 400
            validated_answers.append({"question_id": q.question_id, "numeric_value": num, "answer_text": None})

        elif q.question_type == "mcq":
            val = str(entry.get("answer_text", "")).strip() if entry and entry.get("answer_text") is not None else ""
            if not val:
                if q.is_required:
                    missing_required.append(q.question_id)
                continue
            opts = q.options_json if isinstance(q.options_json, dict) else {}
            valid_labels = {str(c.get("label", "")).strip() for c in opts.get("choices", [])}
            if val not in valid_labels:
                return jsonify({"error": f"Invalid option selected for '{q.question_text}'."}), 400
            validated_answers.append({"question_id": q.question_id, "numeric_value": None, "answer_text": val})

        elif q.question_type == "text":
            val = str(entry.get("answer_text", "")).strip() if entry and entry.get("answer_text") is not None else ""
            if not val:
                if q.is_required:
                    missing_required.append(q.question_id)
                continue
            opts = q.options_json if isinstance(q.options_json, dict) else {}
            max_len = int(opts.get("max_length", 1000))
            if len(val) > max_len:
                return jsonify({"error": f"Text answer exceeds {max_len} characters for '{q.question_text}'."}), 400
            validated_answers.append({"question_id": q.question_id, "numeric_value": None, "answer_text": val})

    if missing_required:
        return jsonify(
            {
                "error": "Please answer all required questions before submitting.",
                "missing_question_ids": missing_required,
            }
        ), 400

    if not validated_answers:
        return jsonify({"error": "Provide at least one answer before submitting."}), 400

    try:
        resp = Response(
            questionnaire_id=qnr.questionnaire_id,
            user_id=user.user_id,
            is_custom_snapshot=not qnr.is_template,
        )
        db.session.add(resp)
        db.session.flush()

        for item in validated_answers:
            db.session.add(
                Answer(
                    response_id=resp.response_id,
                    question_id=item["question_id"],
                    numeric_value=item["numeric_value"],
                    answer_text=item["answer_text"],
                )
            )
        db.session.flush()

        analysis = analyze_submission(qnr.questions, validated_answers)
        resp.inference_ms = analysis["inference_ms"]
        resp.analysis_meta_json = analysis["meta"]

        dominant_label = analysis["dominant_label"]
        scores = analysis["scores"]
        model_version = analysis["model_version"]

        if dominant_label == "uncertain":
            db.session.add(
                EmotionResult(
                    response_id=resp.response_id,
                    emotion_label="uncertain",
                    confidence_score=analysis["dominant_confidence"],
                    is_dominant=True,
                    model_version=model_version,
                )
            )

        for emotion_label, score in scores.items():
            db.session.add(
                EmotionResult(
                    response_id=resp.response_id,
                    emotion_label=emotion_label,
                    confidence_score=score,
                    is_dominant=(emotion_label == dominant_label),
                    model_version=model_version,
                )
            )

        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Submission failed during analysis. No data was saved."}), 500

    db.session.refresh(resp)
    return jsonify(
        {
            "message": "Response analyzed successfully.",
            "result": _serialize_response_detail(resp),
        }
    ), 201


@responses_bp.get("/responses")
@login_required
def list_responses():
    user = g.current_user
    emotion_filter = request.args.get("emotion", "").strip().lower()
    scope = request.args.get("scope", "").strip().lower()
    search = request.args.get("q", "").strip().lower()
    qnr_id = request.args.get("questionnaire_id", type=int)

    query = Response.query.join(Questionnaire, Response.questionnaire_id == Questionnaire.questionnaire_id)
    if user.role != "admin" or request.args.get("all") != "1":
        query = query.filter(Response.user_id == user.user_id)
    if qnr_id:
        query = query.filter(Response.questionnaire_id == qnr_id)
    if scope == "custom":
        query = query.filter(Response.is_custom_snapshot.is_(True))
    elif scope == "template":
        query = query.filter(Response.is_custom_snapshot.is_(False))
    if search:
        query = query.filter(func.lower(Questionnaire.title).like(f"%{search}%"))

    rows = query.order_by(Response.submitted_at.desc()).limit(200).all()
    items = [_serialize_response_summary(r) for r in rows]

    if emotion_filter:
        items = [i for i in items if i["dominant_emotion"].lower() == emotion_filter]

    return jsonify({"responses": items, "total": len(items)}), 200


@responses_bp.get("/responses/stats")
@login_required
def response_stats():
    user = g.current_user
    rows = (
        Response.query.filter_by(user_id=user.user_id)
        .order_by(Response.submitted_at.asc())
        .all()
    )
    summaries = [_serialize_response_summary(r) for r in rows]
    emotion_counts = Counter(s["dominant_emotion"] for s in summaries)

    custom_conf = [s["confidence"] for s in summaries if s["is_custom"] and s["confidence"] is not None]
    tpl_conf = [s["confidence"] for s in summaries if not s["is_custom"] and s["confidence"] is not None]
    latencies = [s["inference_ms"] for s in summaries if s["inference_ms"] is not None]

    return jsonify(
        {
            "total_responses": len(summaries),
            "emotion_distribution": [
                {"emotion": k, "count": v}
                for k, v in emotion_counts.most_common()
            ],
            "timeline": [
                {
                    "response_id": s["response_id"],
                    "date": s["date"],
                    "questionnaire_title": s["questionnaire_title"],
                    "dominant_emotion": s["dominant_emotion"],
                    "confidence": s["confidence"],
                    "scores": s["scores"],
                }
                for s in summaries[-30:]
            ],
            "comparison": {
                "custom_count": len(custom_conf),
                "custom_avg_confidence": round(sum(custom_conf) / len(custom_conf), 1) if custom_conf else None,
                "template_count": len(tpl_conf),
                "template_avg_confidence": round(sum(tpl_conf) / len(tpl_conf), 1) if tpl_conf else None,
            },
            "avg_inference_ms": round(sum(latencies) / len(latencies), 2) if latencies else None,
        }
    ), 200


@responses_bp.get("/responses/<int:response_id>")
@login_required
def get_response_detail(response_id):
    user = g.current_user
    resp = db.session.get(Response, response_id)
    if not resp:
        return jsonify({"error": "Response not found."}), 404
    if user.role != "admin" and resp.user_id != user.user_id:
        return jsonify({"error": "Access denied."}), 403
    return jsonify({"result": _serialize_response_detail(resp)}), 200


@responses_bp.delete("/responses/<int:response_id>")
@login_required
def delete_response(response_id):
    user = g.current_user
    resp = db.session.get(Response, response_id)
    if not resp:
        return jsonify({"error": "Response not found."}), 404
    if user.role != "admin" and resp.user_id != user.user_id:
        return jsonify({"error": "Access denied."}), 403

    try:
        db.session.delete(resp)
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to delete response."}), 500

    return jsonify({"message": "Response deleted."}), 200
