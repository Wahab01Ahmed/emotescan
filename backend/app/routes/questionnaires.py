from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request
from sqlalchemy import func, or_

from app import db
from app.models import Answer, Question, Questionnaire, Response
from app.routes.auth import login_required
from app.services.emotion_service import CORE_EMOTIONS

from app.models import utc_now

questionnaires_bp = Blueprint("questionnaires", __name__, url_prefix="/api/questionnaires")

VALID_STATUSES = {"draft", "active", "archived"}
VALID_TYPES = {"likert", "mcq", "text"}
VALID_CATEGORIES = {
    "general",
    "academic_stress",
    "daily_mood",
    "workplace",
    "wellbeing",
    "custom",
}
MAX_QUESTIONS = 50


def can_manage(user, questionnaire):
    return user.role == "admin" or (
        questionnaire.user_id == user.user_id and not questionnaire.is_template
    )


def can_view(user, questionnaire):
    if user.role == "admin":
        return True
    if questionnaire.is_template and questionnaire.status == "active":
        return True
    return questionnaire.user_id == user.user_id


def _clean_tag(tag):
    value = str(tag or "neutral").strip().lower()
    return value if value in CORE_EMOTIONS else None


def validate_question_payload(raw, index):
    if not isinstance(raw, dict):
        return None, f"Question {index} must be an object."

    text = str(raw.get("question_text", "")).strip()
    if not text:
        return None, f"Question {index} text is required."
    if len(text) > 500:
        return None, f"Question {index} text must be 500 characters or fewer."

    qtype = str(raw.get("question_type", "")).strip().lower()
    if qtype not in VALID_TYPES:
        return None, f"Question {index} type must be likert, mcq, or text."

    is_required = bool(raw.get("is_required", True))
    opts = raw.get("options_json")

    cleaned_opts = None
    if qtype == "likert":
        opts = opts if isinstance(opts, dict) else {}
        try:
            min_val = int(opts.get("min", 1))
            max_val = int(opts.get("max", 5))
        except (TypeError, ValueError):
            return None, f"Question {index} Likert min/max must be integers."
        if min_val < 0 or max_val <= min_val or (max_val - min_val) > 10:
            return None, f"Question {index} Likert range is invalid (e.g. 1 to 5)."

        labels = opts.get("labels", ["Low", "High"])
        if not isinstance(labels, list) or len(labels) != 2:
            labels = ["Low", "High"]
        labels = [str(labels[0]).strip() or "Low", str(labels[1]).strip() or "High"]

        tag = _clean_tag(opts.get("emotion_tag", "neutral"))
        if not tag:
            return None, f"Question {index} has an invalid emotion tag."

        try:
            weight = round(max(0.1, min(3.0, float(opts.get("weight", 1.0)))), 2)
        except (TypeError, ValueError):
            weight = 1.0

        cleaned_opts = {
            "min": min_val,
            "max": max_val,
            "labels": labels,
            "emotion_tag": tag,
            "reverse_scored": bool(opts.get("reverse_scored", False)),
            "weight": weight,
        }

    elif qtype == "mcq":
        opts = opts if isinstance(opts, dict) else {}
        raw_choices = opts.get("choices")
        if not isinstance(raw_choices, list) or len(raw_choices) < 2 or len(raw_choices) > 10:
            return None, f"Question {index} MCQ requires between 2 and 10 choices."

        cleaned_choices = []
        seen_labels = set()
        for c_idx, c in enumerate(raw_choices, start=1):
            if not isinstance(c, dict):
                return None, f"Question {index} choice {c_idx} must be an object."
            label = str(c.get("label", "")).strip()
            if not label:
                return None, f"Question {index} choice {c_idx} label is required."
            if label.lower() in seen_labels:
                return None, f"Question {index} contains duplicate choice '{label}'."
            seen_labels.add(label.lower())

            tag = _clean_tag(c.get("emotion_tag", "neutral"))
            if not tag:
                return None, f"Question {index} choice {c_idx} has an invalid emotion tag."

            try:
                weight = round(max(0.1, min(3.0, float(c.get("weight", 1.0)))), 2)
            except (TypeError, ValueError):
                weight = 1.0

            cleaned_choices.append({"label": label, "emotion_tag": tag, "weight": weight})

        cleaned_opts = {"choices": cleaned_choices}

    elif qtype == "text":
        opts = opts if isinstance(opts, dict) else {}
        placeholder = str(opts.get("placeholder", "")).strip()[:160]
        try:
            max_len = int(opts.get("max_length", 1000))
        except (TypeError, ValueError):
            max_len = 1000
        max_len = max(50, min(2000, max_len))
        cleaned_opts = {"placeholder": placeholder, "max_length": max_len}

    return {
        "question_id": raw.get("question_id"),
        "question_text": text,
        "question_type": qtype,
        "options_json": cleaned_opts,
        "is_required": is_required,
        "order_index": index,
    }, None


def serialize_question(q, locked=False):
    return {
        "question_id": q.question_id,
        "question_text": q.question_text,
        "question_type": q.question_type,
        "options_json": q.options_json,
        "is_required": q.is_required,
        "order_index": q.order_index,
        "has_answers": locked,
    }


def serialize_questionnaire(q, user, q_count=None, r_count=None, include_questions=False, answered_qids=None):
    data = {
        "questionnaire_id": q.questionnaire_id,
        "user_id": q.user_id,
        "title": q.title,
        "description": q.description or "",
        "category": q.category or "general",
        "status": q.status,
        "is_template": q.is_template,
        "can_edit": can_manage(user, q),
        "question_count": q_count if q_count is not None else len(q.questions),
        "response_count": r_count if r_count is not None else len(q.responses),
        "created_at": q.created_at.isoformat(),
        "updated_at": (q.updated_at or q.created_at).isoformat(),
    }
    if include_questions:
        answered_set = answered_qids or set()
        data["questions"] = [
            serialize_question(item, locked=(item.question_id in answered_set))
            for item in q.questions
        ]
    return data


@questionnaires_bp.get("")
@login_required
def list_questionnaires():
    user = g.current_user
    scope = request.args.get("scope", "all").strip().lower()
    status_filter = request.args.get("status", "").strip().lower()
    search = request.args.get("q", "").strip().lower()

    query = Questionnaire.query
    if user.role == "admin" and scope == "admin_all":
        pass
    elif scope == "custom":
        query = query.filter(Questionnaire.user_id == user.user_id, Questionnaire.is_template.is_(False))
    elif scope == "templates":
        query = query.filter(Questionnaire.is_template.is_(True), Questionnaire.status == "active")
    else:
        query = query.filter(
            or_(
                Questionnaire.user_id == user.user_id,
                db.and_(Questionnaire.is_template.is_(True), Questionnaire.status == "active"),
            )
        )

    if status_filter in VALID_STATUSES:
        query = query.filter(Questionnaire.status == status_filter)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            or_(
                func.lower(Questionnaire.title).like(pattern),
                func.lower(func.coalesce(Questionnaire.description, "")).like(pattern),
            )
        )

    items = query.order_by(Questionnaire.is_template.desc(), Questionnaire.updated_at.desc().nullslast(), Questionnaire.created_at.desc()).all()
    ids = [q.questionnaire_id for q in items]

    q_counts = {}
    r_counts = {}
    if ids:
        q_counts = dict(
            db.session.query(Question.questionnaire_id, func.count(Question.question_id))
            .filter(Question.questionnaire_id.in_(ids))
            .group_by(Question.questionnaire_id)
            .all()
        )
        r_query = db.session.query(Response.questionnaire_id, func.count(Response.response_id)).filter(
            Response.questionnaire_id.in_(ids)
        )
        if user.role != "admin":
            r_query = r_query.filter(Response.user_id == user.user_id)
        r_counts = dict(r_query.group_by(Response.questionnaire_id).all())

    return jsonify(
        {
            "questionnaires": [
                serialize_questionnaire(
                    q,
                    user,
                    q_count=q_counts.get(q.questionnaire_id, 0),
                    r_count=r_counts.get(q.questionnaire_id, 0),
                )
                for q in items
            ]
        }
    ), 200


@questionnaires_bp.post("")
@login_required
def create_questionnaire():
    user = g.current_user
    data = request.get_json(silent=True) or {}

    title = str(data.get("title", "")).strip()
    description = str(data.get("description", "")).strip()
    category = str(data.get("category", "custom")).strip().lower()
    status = str(data.get("status", "active")).strip().lower()
    raw_questions = data.get("questions")

    if not title:
        return jsonify({"error": "Questionnaire title is required."}), 400
    if len(title) > 200:
        return jsonify({"error": "Title must be 200 characters or fewer."}), 400
    if category not in VALID_CATEGORIES:
        category = "custom"
    if status not in VALID_STATUSES:
        return jsonify({"error": "Status must be draft, active, or archived."}), 400
    if not isinstance(raw_questions, list) or len(raw_questions) == 0:
        return jsonify({"error": "Add at least one question before saving."}), 400
    if len(raw_questions) > MAX_QUESTIONS:
        return jsonify({"error": f"Maximum {MAX_QUESTIONS} questions allowed per questionnaire."}), 400

    cleaned_questions = []
    for idx, raw_q in enumerate(raw_questions, start=1):
        cleaned, err = validate_question_payload(raw_q, idx)
        if err:
            return jsonify({"error": err}), 400
        cleaned_questions.append(cleaned)

    try:
        qnr = Questionnaire(
            user_id=user.user_id,
            title=title,
            description=description or None,
            category=category,
            status=status,
            is_template=False,
        )
        db.session.add(qnr)
        db.session.flush()

        for q in cleaned_questions:
            db.session.add(
                Question(
                    questionnaire_id=qnr.questionnaire_id,
                    question_text=q["question_text"],
                    question_type=q["question_type"],
                    options_json=q["options_json"],
                    is_required=q["is_required"],
                    order_index=q["order_index"],
                )
            )
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to save questionnaire."}), 500

    return jsonify(
        {
            "message": "Questionnaire created successfully.",
            "questionnaire": serialize_questionnaire(qnr, user, include_questions=True),
        }
    ), 201


@questionnaires_bp.get("/<int:questionnaire_id>")
@login_required
def get_questionnaire(questionnaire_id):
    user = g.current_user
    qnr = db.session.get(Questionnaire, questionnaire_id)
    if not qnr:
        return jsonify({"error": "Questionnaire not found."}), 404
    if not can_view(user, qnr):
        return jsonify({"error": "Access denied."}), 403

    answered_qids = set(
        row[0]
        for row in db.session.query(Answer.question_id)
        .join(Question, Answer.question_id == Question.question_id)
        .filter(Question.questionnaire_id == qnr.questionnaire_id)
        .distinct()
        .all()
    )
    return jsonify(
        {
            "questionnaire": serialize_questionnaire(
                qnr, user, include_questions=True, answered_qids=answered_qids
            )
        }
    ), 200


def _parse_iso_dt(value):
    if not value:
        return None
    try:
        raw = str(value).strip()
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        dt = datetime.fromisoformat(raw)
        if dt.tzinfo is not None:
            return dt.astimezone(timezone.utc).replace(tzinfo=None)
        return dt
    except ValueError:
        return None


@questionnaires_bp.put("/<int:questionnaire_id>")
@login_required
def update_questionnaire(questionnaire_id):
    user = g.current_user
    qnr = db.session.get(Questionnaire, questionnaire_id)
    if not qnr:
        return jsonify({"error": "Questionnaire not found."}), 404
    if not can_manage(user, qnr):
        return jsonify({"error": "You do not have permission to edit this questionnaire."}), 403

    data = request.get_json(silent=True) or {}

    expected_raw = (
        data.get("expected_updated_at")
        or data.get("updated_at")
        or request.headers.get("If-Unmodified-Since")
    )
    force_overwrite = bool(data.get("force", False))
    current_dt = qnr.updated_at or qnr.created_at
    if expected_raw and not force_overwrite and current_dt is not None:
        expected_dt = _parse_iso_dt(expected_raw)
        if expected_dt is None:
            return jsonify({"error": "Invalid expected_updated_at timestamp."}), 400
        if abs((current_dt - expected_dt).total_seconds()) > 1:
            return jsonify(
                {
                    "error": "conflict",
                    "message": "This questionnaire was modified elsewhere. Reload before saving.",
                    "current_updated_at": current_dt.isoformat(),
                }
            ), 409

    if "title" in data:
        title = str(data.get("title", "")).strip()
        if not title or len(title) > 200:
            return jsonify({"error": "Title is required and must be 200 characters or fewer."}), 400
        qnr.title = title

    if "description" in data:
        qnr.description = str(data.get("description", "")).strip() or None

    if "category" in data:
        category = str(data.get("category", "custom")).strip().lower()
        if category in VALID_CATEGORIES:
            qnr.category = category

    if "status" in data:
        status = str(data.get("status", "")).strip().lower()
        if status not in VALID_STATUSES:
            return jsonify({"error": "Status must be draft, active, or archived."}), 400
        qnr.status = status

    if "questions" in data:
        raw_questions = data.get("questions")
        if not isinstance(raw_questions, list) or len(raw_questions) == 0:
            return jsonify({"error": "At least one question is required."}), 400
        if len(raw_questions) > MAX_QUESTIONS:
            return jsonify({"error": f"Maximum {MAX_QUESTIONS} questions allowed."}), 400

        cleaned_questions = []
        for idx, raw_q in enumerate(raw_questions, start=1):
            cleaned, err = validate_question_payload(raw_q, idx)
            if err:
                return jsonify({"error": err}), 400
            cleaned_questions.append(cleaned)

        existing_map = {q.question_id: q for q in qnr.questions}
        answered_qids = set(
            row[0]
            for row in db.session.query(Answer.question_id)
            .join(Question, Answer.question_id == Question.question_id)
            .filter(Question.questionnaire_id == qnr.questionnaire_id)
            .distinct()
            .all()
        )

        incoming_ids = set()
        for cq in cleaned_questions:
            qid = cq.get("question_id")
            if isinstance(qid, int) and qid in existing_map:
                incoming_ids.add(qid)

        removed_answered = answered_qids - incoming_ids
        if removed_answered:
            return jsonify(
                {
                    "error": (
                        "Cannot delete questions that already have saved responses. "
                        "Archive or clone this questionnaire instead to preserve history."
                    )
                }
            ), 409

        try:
            for qid, existing_q in list(existing_map.items()):
                if qid not in incoming_ids:
                    db.session.delete(existing_q)

            for cq in cleaned_questions:
                qid = cq.get("question_id")
                if isinstance(qid, int) and qid in existing_map:
                    target = existing_map[qid]
                    target.question_text = cq["question_text"]
                    target.question_type = cq["question_type"]
                    target.options_json = cq["options_json"]
                    target.is_required = cq["is_required"]
                    target.order_index = cq["order_index"]
                else:
                    db.session.add(
                        Question(
                            questionnaire_id=qnr.questionnaire_id,
                            question_text=cq["question_text"],
                            question_type=cq["question_type"],
                            options_json=cq["options_json"],
                            is_required=cq["is_required"],
                            order_index=cq["order_index"],
                        )
                    )
            qnr.updated_at = utc_now()
            db.session.commit()
        except Exception:
            db.session.rollback()
            return jsonify({"error": "Failed to update questionnaire."}), 500
    else:
        try:
            db.session.commit()
        except Exception:
            db.session.rollback()
            return jsonify({"error": "Failed to update questionnaire."}), 500

    db.session.refresh(qnr)
    return jsonify(
        {
            "message": "Questionnaire updated.",
            "questionnaire": serialize_questionnaire(qnr, user, include_questions=True),
        }
    ), 200


@questionnaires_bp.delete("/<int:questionnaire_id>")
@login_required
def delete_questionnaire(questionnaire_id):
    user = g.current_user
    qnr = db.session.get(Questionnaire, questionnaire_id)
    if not qnr:
        return jsonify({"error": "Questionnaire not found."}), 404
    if not can_manage(user, qnr):
        return jsonify({"error": "You do not have permission to delete this questionnaire."}), 403

    try:
        db.session.delete(qnr)
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to delete questionnaire."}), 500

    return jsonify({"message": "Questionnaire deleted."}), 200


@questionnaires_bp.post("/<int:questionnaire_id>/clone")
@login_required
def clone_questionnaire(questionnaire_id):
    user = g.current_user
    source = db.session.get(Questionnaire, questionnaire_id)
    if not source:
        return jsonify({"error": "Questionnaire not found."}), 404
    if not can_view(user, source):
        return jsonify({"error": "Access denied."}), 403

    try:
        copy = Questionnaire(
            user_id=user.user_id,
            title=f"{source.title} (Custom Copy)",
            description=source.description,
            category=source.category or "custom",
            status="draft",
            is_template=False,
        )
        db.session.add(copy)
        db.session.flush()

        for q in source.questions:
            db.session.add(
                Question(
                    questionnaire_id=copy.questionnaire_id,
                    question_text=q.question_text,
                    question_type=q.question_type,
                    options_json=q.options_json,
                    is_required=q.is_required,
                    order_index=q.order_index,
                )
            )
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to clone questionnaire."}), 500

    return jsonify(
        {
            "message": "Questionnaire cloned into your drafts.",
            "questionnaire": serialize_questionnaire(copy, user, include_questions=True),
        }
    ), 201
