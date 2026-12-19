from app import db
from app.models import Answer, EmotionResult, Response
from app.routes import responses as responses_route
from app.services.emotion_service import CORE_EMOTIONS
from conftest import sample_questions_payload


def _create_active_custom(client, title="Stress Check"):
    res = client.post(
        "/api/questionnaires",
        json={
            "title": title,
            "category": "academic_stress",
            "status": "active",
            "questions": sample_questions_payload(),
        },
    )
    assert res.status_code == 201
    return res.get_json()["questionnaire"]


def test_submit_response_validation_and_draft_blocking(make_user, login_client):
    u = make_user()
    c = login_client(u["email"], u["password"])

    draft = c.post(
        "/api/questionnaires",
        json={"title": "Draft Form", "status": "draft", "questions": sample_questions_payload()},
    ).get_json()["questionnaire"]
    q_lik, q_mcq, q_txt = draft["questions"]

    # Draft cannot accept submissions
    assert (
        c.post(
            f"/api/questionnaires/{draft['questionnaire_id']}/responses",
            json={"answers": [{"question_id": q_lik["question_id"], "numeric_value": 3}]},
        ).status_code
        == 400
    )

    qnr = _create_active_custom(c)
    qid = qnr["questionnaire_id"]
    q_lik, q_mcq, q_txt = qnr["questions"]

    # Non-list answers
    assert c.post(f"/api/questionnaires/{qid}/responses", json={"answers": "bad"}).status_code == 400

    # Unknown question_id
    assert (
        c.post(
            f"/api/questionnaires/{qid}/responses",
            json={"answers": [{"question_id": 999999, "numeric_value": 3}]},
        ).status_code
        == 400
    )

    # Likert out of range & non-numeric
    assert (
        c.post(
            f"/api/questionnaires/{qid}/responses",
            json={
                "answers": [
                    {"question_id": q_lik["question_id"], "numeric_value": 9},
                    {"question_id": q_mcq["question_id"], "answer_text": "Peaceful"},
                ]
            },
        ).status_code
        == 400
    )
    assert (
        c.post(
            f"/api/questionnaires/{qid}/responses",
            json={
                "answers": [
                    {"question_id": q_lik["question_id"], "numeric_value": "abc"},
                    {"question_id": q_mcq["question_id"], "answer_text": "Peaceful"},
                ]
            },
        ).status_code
        == 400
    )

    # Invalid MCQ option
    assert (
        c.post(
            f"/api/questionnaires/{qid}/responses",
            json={
                "answers": [
                    {"question_id": q_lik["question_id"], "numeric_value": 3},
                    {"question_id": q_mcq["question_id"], "answer_text": "Made Up"},
                ]
            },
        ).status_code
        == 400
    )

    # Text exceeds max_length (300)
    assert (
        c.post(
            f"/api/questionnaires/{qid}/responses",
            json={
                "answers": [
                    {"question_id": q_lik["question_id"], "numeric_value": 3},
                    {"question_id": q_mcq["question_id"], "answer_text": "Peaceful"},
                    {"question_id": q_txt["question_id"], "answer_text": "x" * 301},
                ]
            },
        ).status_code
        == 400
    )

    # Missing required MCQ reports missing_question_ids
    missing = c.post(
        f"/api/questionnaires/{qid}/responses",
        json={"answers": [{"question_id": q_lik["question_id"], "numeric_value": 3}]},
    )
    assert missing.status_code == 400
    assert q_mcq["question_id"] in missing.get_json()["missing_question_ids"]


def test_atomic_rollback_on_analysis_failure(app, make_user, login_client, monkeypatch):
    u = make_user()
    c = login_client(u["email"], u["password"])
    qnr = _create_active_custom(c)
    q_lik, q_mcq, q_txt = qnr["questions"]

    def _boom(questions, validated_answers):
        raise RuntimeError("simulated ML crash")

    monkeypatch.setattr(responses_route, "analyze_submission", _boom)

    res = c.post(
        f"/api/questionnaires/{qnr['questionnaire_id']}/responses",
        json={
            "answers": [
                {"question_id": q_lik["question_id"], "numeric_value": 5},
                {"question_id": q_mcq["question_id"], "answer_text": "Overloaded"},
                {"question_id": q_txt["question_id"], "answer_text": "Drowning in deadlines."},
            ]
        },
    )
    assert res.status_code == 500
    assert "No data was saved" in res.get_json()["error"]

    with app.app_context():
        assert Response.query.count() == 0
        assert Answer.query.count() == 0
        assert EmotionResult.query.count() == 0


def test_uncertain_persistence_and_filters(app, make_user, login_client, monkeypatch):
    u = make_user()
    c = login_client(u["email"], u["password"])
    qnr = _create_active_custom(c, title="Ambiguous Check")
    q_lik, q_mcq, _ = qnr["questions"]

    def _fake_uncertain(questions, validated_answers):
        return {
            "dominant_label": "uncertain",
            "dominant_confidence": 0.31,
            "scores": {em: round(1.0 / len(CORE_EMOTIONS), 4) for em in CORE_EMOTIONS},
            "model_version": "hybrid-ml-v2",
            "inference_ms": 12.5,
            "meta": {"low_confidence_reason": "below_confidence_cutoff"},
        }

    monkeypatch.setattr(responses_route, "analyze_submission", _fake_uncertain)

    res = c.post(
        f"/api/questionnaires/{qnr['questionnaire_id']}/responses",
        json={
            "answers": [
                {"question_id": q_lik["question_id"], "numeric_value": 3},
                {"question_id": q_mcq["question_id"], "answer_text": "Peaceful"},
            ]
        },
    )
    assert res.status_code == 201
    result = res.get_json()["result"]
    assert result["dominant_emotion"] == "uncertain"
    assert result["confidence"] == 31.0

    # 1 dominant "uncertain" row + 6 core emotion rows
    with app.app_context():
        rows = EmotionResult.query.filter_by(response_id=result["response_id"]).all()
        assert len(rows) == 7
        dominant_rows = [r for r in rows if r.is_dominant]
        assert len(dominant_rows) == 1
        assert dominant_rows[0].emotion_label == "uncertain"

    filtered = c.get("/api/responses?emotion=uncertain&scope=custom").get_json()
    assert filtered["total"] == 1
    assert filtered["responses"][0]["response_id"] == result["response_id"]


def test_response_isolation_stats_dashboard_and_delete(app, make_user, login_client, make_template):
    admin = make_user(full_name="Admin", email="admin@example.com", role="admin")
    alice = make_user(full_name="Alice", email="alice@example.com")
    bob = make_user(full_name="Bob", email="bob@example.com")

    admin_c = login_client(admin["email"], admin["password"])
    alice_c = login_client(alice["email"], alice["password"])
    bob_c = login_client(bob["email"], bob["password"])

    tpl_id = make_template(admin["user_id"], title="Calm Template", status="active")
    tpl_qs = alice_c.get(f"/api/questionnaires/{tpl_id}").get_json()["questionnaire"]["questions"]

    custom = _create_active_custom(alice_c, title="Alice Custom Stress")
    c_lik, c_mcq, c_txt = custom["questions"]

    # Alice submits 1 template + 1 custom
    r_tpl = alice_c.post(
        f"/api/questionnaires/{tpl_id}/responses",
        json={
            "answers": [
                {"question_id": tpl_qs[0]["question_id"], "numeric_value": 5},
                {"question_id": tpl_qs[1]["question_id"], "answer_text": "Attended two lectures and bought lunch."},
            ]
        },
    )
    assert r_tpl.status_code == 201
    tpl_resp = r_tpl.get_json()["result"]
    assert tpl_resp["is_custom"] is False
    assert tpl_resp["analysis_meta"]["fusion_weights"]["text"] <= 0.10

    r_cust = alice_c.post(
        f"/api/questionnaires/{custom['questionnaire_id']}/responses",
        json={
            "answers": [
                {"question_id": c_lik["question_id"], "numeric_value": 5},
                {"question_id": c_mcq["question_id"], "answer_text": "Overloaded"},
                {"question_id": c_txt["question_id"], "answer_text": "Very overwhelmed by deadlines and exams."},
            ]
        },
    )
    assert r_cust.status_code == 201
    cust_resp = r_cust.get_json()["result"]
    assert cust_resp["is_custom"] is True

    # Bob cannot read, delete, or submit to Alice's custom form
    assert bob_c.get("/api/responses").get_json()["total"] == 0
    assert bob_c.get(f"/api/responses/{cust_resp['response_id']}").status_code == 403
    assert bob_c.delete(f"/api/responses/{cust_resp['response_id']}").status_code == 403
    assert (
        bob_c.post(
            f"/api/questionnaires/{custom['questionnaire_id']}/responses",
            json={
                "answers": [
                    {"question_id": c_lik["question_id"], "numeric_value": 2},
                    {"question_id": c_mcq["question_id"], "answer_text": "Peaceful"},
                ]
            },
        ).status_code
        == 403
    )

    # Admin sees all with ?all=1, only own without it
    assert admin_c.get("/api/responses").get_json()["total"] == 0
    assert admin_c.get("/api/responses?all=1").get_json()["total"] == 2

    # Stats and dashboard summary match Alice's 2 responses
    stats = alice_c.get("/api/responses/stats").get_json()
    assert stats["total_responses"] == 2
    assert stats["comparison"]["custom_count"] == 1
    assert stats["comparison"]["template_count"] == 1
    assert len(stats["timeline"]) == 2
    assert stats["avg_inference_ms"] is not None

    dash = alice_c.get("/api/dashboard/summary").get_json()
    assert dash["stats"]["total_questionnaires"] == 1
    assert dash["stats"]["template_count"] == 1
    assert dash["stats"]["responses_collected"] == 2
    assert len(dash["recent_feedback"]) == 2

    # Delete cascades Answers and EmotionResults
    del_res = alice_c.delete(f"/api/responses/{cust_resp['response_id']}")
    assert del_res.status_code == 200
    with app.app_context():
        assert Answer.query.filter_by(response_id=cust_resp["response_id"]).count() == 0
        assert EmotionResult.query.filter_by(response_id=cust_resp["response_id"]).count() == 0


def test_answers_must_be_list_and_is_near_tie_flag(app, make_user, login_client, make_template):
    from app import db
    from app.models import EmotionResult, Response
    from app.services.emotion_service import CORE_EMOTIONS

    alice = make_user(full_name="Alice Tie", email="alice.tie@example.com")
    tpl_id = make_template(alice["user_id"])
    c = login_client(alice["email"], alice["password"])

    for bad_payload in ({"answers": {"question_id": 1}}, {"answers": "oops"}, {}):
        res = c.post(f"/api/questionnaires/{tpl_id}/responses", json=bad_payload)
        assert res.status_code == 400

    e1, e2 = CORE_EMOTIONS[0], CORE_EMOTIONS[1]

    def create_scored_response(score_pairs):
        with app.app_context():
            resp = Response(
                questionnaire_id=tpl_id,
                user_id=alice["user_id"],
                is_custom_snapshot=False,
            )
            db.session.add(resp)
            db.session.flush()
            for idx, (label, score) in enumerate(score_pairs):
                db.session.add(
                    EmotionResult(
                        response_id=resp.response_id,
                        emotion_label=label,
                        confidence_score=score,
                        is_dominant=(idx == 0),
                        model_version="test-v1",
                    )
                )
            db.session.commit()
            return resp.response_id

    def get_tie_flag(rid):
        data = c.get(f"/api/responses/{rid}").get_json()
        item = data.get("response") or data.get("result") or data
        assert "is_near_tie" in item, f"Unexpected payload: {data}"
        return item["is_near_tie"]

    near_tie_id = create_scored_response([(e1, 0.42), (e2, 0.40)])
    exact_tie_id = create_scored_response([(e1, 0.50), (e2, 0.50)])
    clear_win_id = create_scored_response([(e1, 0.65), (e2, 0.20)])
    all_zero_id = create_scored_response([(e1, 0.0), (e2, 0.0)])

    assert get_tie_flag(near_tie_id) is True
    assert get_tie_flag(exact_tie_id) is True
    assert get_tie_flag(clear_win_id) is False
    assert get_tie_flag(all_zero_id) is False


def test_responses_list_includes_is_near_tie(app, make_user, login_client, make_template):
    from app import db
    from app.models import EmotionResult, Response
    from app.services.emotion_service import CORE_EMOTIONS

    alice = make_user(full_name="Alice List", email="alice.list@example.com")
    tpl_id = make_template(alice["user_id"])
    c = login_client(alice["email"], alice["password"])
    e1, e2 = CORE_EMOTIONS[0], CORE_EMOTIONS[1]

    with app.app_context():
        r = Response(
            questionnaire_id=tpl_id,
            user_id=alice["user_id"],
            is_custom_snapshot=False,
        )
        db.session.add(r)
        db.session.flush()
        db.session.add_all(
            [
                EmotionResult(
                    response_id=r.response_id,
                    emotion_label=e1,
                    confidence_score=0.45,
                    is_dominant=True,
                    model_version="test-v1",
                ),
                EmotionResult(
                    response_id=r.response_id,
                    emotion_label=e2,
                    confidence_score=0.43,
                    is_dominant=False,
                    model_version="test-v1",
                ),
            ]
        )
        db.session.commit()
        rid = r.response_id

    data = c.get("/api/responses").get_json()
    rows = data.get("responses") or data.get("history") or data.get("items") or []
    match = next((row for row in rows if row.get("response_id") == rid), None)
    assert match is not None
    assert match.get("is_near_tie") is True
