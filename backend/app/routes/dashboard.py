from flask import Blueprint, g, jsonify
from sqlalchemy import func

from app import db
from app.models import EmotionResult, Question, Questionnaire, Response
from app.routes.auth import login_required

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


def _question_counts(questionnaire_ids):
    if not questionnaire_ids:
        return {}
    rows = (
        db.session.query(Question.questionnaire_id, func.count(Question.question_id))
        .filter(Question.questionnaire_id.in_(questionnaire_ids))
        .group_by(Question.questionnaire_id)
        .all()
    )
    return {qid: count for qid, count in rows}


@dashboard_bp.get("/summary")
@login_required
def summary():
    user = g.current_user

    owned_questionnaires = (
        Questionnaire.query.filter_by(user_id=user.user_id, is_template=False)
        .order_by(Questionnaire.created_at.desc())
        .all()
    )
    templates = (
        Questionnaire.query.filter_by(is_template=True, status="active")
        .order_by(Questionnaire.created_at.asc())
        .all()
    )

    all_ids = [q.questionnaire_id for q in owned_questionnaires + templates]
    counts = _question_counts(all_ids)

    responses_collected = Response.query.filter_by(user_id=user.user_id).count()

    avg_score = (
        db.session.query(func.avg(EmotionResult.confidence_score))
        .join(Response, EmotionResult.response_id == Response.response_id)
        .filter(
            Response.user_id == user.user_id,
            EmotionResult.is_dominant.is_(True),
        )
        .scalar()
    )
    avg_confidence = round(float(avg_score) * 100) if avg_score is not None else None

    recent_responses = (
        Response.query.filter_by(user_id=user.user_id)
        .order_by(Response.submitted_at.desc())
        .limit(5)
        .all()
    )
    recent_feedback = []
    for resp in recent_responses:
        dominant = next(
            (r for r in resp.emotion_results if r.is_dominant),
            resp.emotion_results[0] if resp.emotion_results else None,
        )
        recent_feedback.append(
            {
                "response_id": resp.response_id,
                "date": resp.submitted_at.date().isoformat(),
                "questionnaire_title": resp.questionnaire.title,
                "emotion_label": dominant.emotion_label if dominant else "Pending",
                "confidence": (
                    round(dominant.confidence_score * 100) if dominant else None
                ),
            }
        )

    return (
        jsonify(
            {
                "stats": {
                    "total_questionnaires": len(owned_questionnaires),
                    "template_count": len(templates),
                    "responses_collected": responses_collected,
                    "avg_confidence": avg_confidence,
                },
                "recent_feedback": recent_feedback,
                "my_questionnaires": [
                    {
                        "questionnaire_id": q.questionnaire_id,
                        "title": q.title,
                        "status": q.status,
                        "question_count": counts.get(q.questionnaire_id, 0),
                        "created_at": q.created_at.date().isoformat(),
                    }
                    for q in owned_questionnaires
                ],
                "templates": [
                    {
                        "questionnaire_id": t.questionnaire_id,
                        "title": t.title,
                        "description": t.description,
                        "question_count": counts.get(t.questionnaire_id, 0),
                        "created_at": t.created_at.date().isoformat(),
                    }
                    for t in templates
                ],
            }
        ),
        200,
    )
