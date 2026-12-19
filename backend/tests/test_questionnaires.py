from conftest import sample_questions_payload


def _create_custom(client, title="My Custom Check-in", status="active", questions=None):
    return client.post(
        "/api/questionnaires",
        json={
            "title": title,
            "description": "Custom test description",
            "category": "custom",
            "status": status,
            "is_template": True,  # must be ignored server-side
            "questions": sample_questions_payload() if questions is None else questions,
        },
    )


def test_questionnaire_crud_and_validation(make_user, login_client):
    u = make_user()
    c = login_client(u["email"], u["password"])

    # Invalid payloads
    assert c.post("/api/questionnaires", json={"title": "", "questions": sample_questions_payload()}).status_code == 400
    assert c.post("/api/questionnaires", json={"title": "No Qs", "questions": []}).status_code == 400
    assert c.post("/api/questionnaires", json={"title": "Bad Status", "status": "published", "questions": sample_questions_payload()}).status_code == 400

    bad_mcq = [
        {
            "question_text": "Dup choices?",
            "question_type": "mcq",
            "options_json": {
                "choices": [
                    {"label": "Same", "emotion_tag": "calm"},
                    {"label": "same", "emotion_tag": "sad"},
                ]
            },
        }
    ]
    assert _create_custom(c, title="Dup MCQ", questions=bad_mcq).status_code == 400

    bad_likert = [
        {
            "question_text": "Invalid range?",
            "question_type": "likert",
            "options_json": {"min": 5, "max": 2, "emotion_tag": "calm"},
        }
    ]
    assert _create_custom(c, title="Bad Likert", questions=bad_likert).status_code == 400

    bad_tag = [
        {
            "question_text": "Invalid tag?",
            "question_type": "likert",
            "options_json": {"min": 1, "max": 5, "emotion_tag": "ecstatic"},
        }
    ]
    assert _create_custom(c, title="Bad Tag", questions=bad_tag).status_code == 400

    # Valid create (forces is_template=False)
    created = _create_custom(c, title="Weekly Study Stress")
    assert created.status_code == 201
    qnr = created.get_json()["questionnaire"]
    assert qnr["is_template"] is False
    assert qnr["can_edit"] is True
    assert len(qnr["questions"]) == 3
    qid = qnr["questionnaire_id"]

    # Read + list search filter
    fetched = c.get(f"/api/questionnaires/{qid}")
    assert fetched.status_code == 200
    assert fetched.get_json()["questionnaire"]["title"] == "Weekly Study Stress"

    listed = c.get("/api/questionnaires?scope=custom&q=study")
    assert listed.status_code == 200
    assert [q["questionnaire_id"] for q in listed.get_json()["questionnaires"]] == [qid]

    # Update title and status
    updated = c.put(f"/api/questionnaires/{qid}", json={"title": "Renamed Study Stress", "status": "archived"})
    assert updated.status_code == 200
    assert updated.get_json()["questionnaire"]["title"] == "Renamed Study Stress"
    assert updated.get_json()["questionnaire"]["status"] == "archived"

    # Delete
    deleted = c.delete(f"/api/questionnaires/{qid}")
    assert deleted.status_code == 200
    assert c.get(f"/api/questionnaires/{qid}").status_code == 404


def test_rbac_user_isolation_and_template_protection(make_user, login_client, make_template):
    admin = make_user(full_name="Admin", email="admin@example.com", role="admin")
    alice = make_user(full_name="Alice", email="alice@example.com", role="user")
    bob = make_user(full_name="Bob", email="bob@example.com", role="user")

    admin_c = login_client(admin["email"], admin["password"])
    alice_c = login_client(alice["email"], alice["password"])
    bob_c = login_client(bob["email"], bob["password"])

    active_tpl_id = make_template(admin["user_id"], title="Active Template", status="active")
    draft_tpl_id = make_template(admin["user_id"], title="Hidden Draft Template", status="draft")

    alice_q_id = _create_custom(alice_c, title="Alice Private Form").get_json()["questionnaire"]["questionnaire_id"]

    # Bob cannot see Alice's private form or draft template, only active template
    bob_list = bob_c.get("/api/questionnaires").get_json()["questionnaires"]
    bob_ids = {q["questionnaire_id"] for q in bob_list}
    assert active_tpl_id in bob_ids
    assert draft_tpl_id not in bob_ids
    assert alice_q_id not in bob_ids

    # Bob blocked from viewing, editing, deleting, cloning Alice's form
    assert bob_c.get(f"/api/questionnaires/{alice_q_id}").status_code == 403
    assert bob_c.put(f"/api/questionnaires/{alice_q_id}", json={"title": "Hacked"}).status_code == 403
    assert bob_c.delete(f"/api/questionnaires/{alice_q_id}").status_code == 403
    assert bob_c.post(f"/api/questionnaires/{alice_q_id}/clone").status_code == 403

    # Alice can view and clone active template, but cannot edit or delete it
    assert alice_c.get(f"/api/questionnaires/{active_tpl_id}").status_code == 200
    assert alice_c.put(f"/api/questionnaires/{active_tpl_id}", json={"title": "Tamper"}).status_code == 403
    assert alice_c.delete(f"/api/questionnaires/{active_tpl_id}").status_code == 403

    cloned = alice_c.post(f"/api/questionnaires/{active_tpl_id}/clone")
    assert cloned.status_code == 201
    clone_q = cloned.get_json()["questionnaire"]
    assert clone_q["is_template"] is False
    assert clone_q["status"] == "draft"
    assert clone_q["title"] == "Active Template (Custom Copy)"

    # Admin with scope=admin_all sees everything and can edit Alice's questionnaire
    admin_ids = {
        q["questionnaire_id"]
        for q in admin_c.get("/api/questionnaires?scope=admin_all").get_json()["questionnaires"]
    }
    assert {active_tpl_id, draft_tpl_id, alice_q_id}.issubset(admin_ids)
    assert admin_c.put(f"/api/questionnaires/{alice_q_id}", json={"title": "Admin Updated"}).status_code == 200


def test_locked_questions_cannot_be_deleted_after_responses(make_user, login_client):
    u = make_user()
    c = login_client(u["email"], u["password"])

    qnr = _create_custom(c, title="Locked Form").get_json()["questionnaire"]
    qid = qnr["questionnaire_id"]
    q_lik, q_mcq, q_txt = qnr["questions"]

    # Submit response covering the two required questions (q_lik, q_mcq)
    sub = c.post(
        f"/api/questionnaires/{qid}/responses",
        json={
            "answers": [
                {"question_id": q_lik["question_id"], "numeric_value": 4},
                {"question_id": q_mcq["question_id"], "answer_text": "Overloaded"},
            ]
        },
    )
    assert sub.status_code == 201

    # Verify answered flags
    fetched = c.get(f"/api/questionnaires/{qid}").get_json()["questionnaire"]["questions"]
    flag_map = {q["question_id"]: q["has_answers"] for q in fetched}
    assert flag_map[q_lik["question_id"]] is True
    assert flag_map[q_mcq["question_id"]] is True
    assert flag_map[q_txt["question_id"]] is False

    # Deleting an answered question is blocked (409)
    blocked = c.put(f"/api/questionnaires/{qid}", json={"questions": [q_lik, q_txt]})
    assert blocked.status_code == 409
    assert "Cannot delete questions" in blocked.get_json()["error"]

    # Keeping answered questions while deleting unanswered q_txt succeeds (200)
    ok_remove_unanswered = c.put(f"/api/questionnaires/{qid}", json={"questions": [q_lik, q_mcq]})
    assert ok_remove_unanswered.status_code == 200
    assert len(ok_remove_unanswered.get_json()["questionnaire"]["questions"]) == 2

    # Adding a new question alongside answered ones succeeds (200)
    new_q = {
        "question_text": "Extra note?",
        "question_type": "text",
        "is_required": False,
        "options_json": {"max_length": 150},
    }
    ok_add = c.put(f"/api/questionnaires/{qid}", json={"questions": [q_lik, q_mcq, new_q]})
    assert ok_add.status_code == 200
    assert len(ok_add.get_json()["questionnaire"]["questions"]) == 3


def test_optimistic_locking_title_questions_force_and_header(app, make_user, login_client):
    from datetime import datetime, timedelta
    from app import db
    from app.models import Questionnaire

    alice = make_user(full_name="Alice Lock", email="alice.lock@example.com")
    c = login_client(alice["email"], alice["password"])

    create_res = c.post(
        "/api/questionnaires",
        json={
            "title": "Lock Test Deck",
            "description": "Testing optimistic locking",
            "category": "custom",
            "status": "active",
            "questions": [
                {
                    "question_text": "Initial prompt?",
                    "question_type": "likert",
                    "is_required": True,
                    "options_json": {
                        "min": 1,
                        "max": 5,
                        "labels": ["Low", "High"],
                        "emotion_tag": "calm",
                        "reverse_scored": False,
                        "weight": 1.0,
                    },
                }
            ],
        },
    )
    assert create_res.status_code == 201
    qnr = create_res.get_json()["questionnaire"]
    qid = qnr["questionnaire_id"]
    q0 = qnr["questions"][0]
    t0 = qnr["updated_at"]

    bad_ts = c.put(
        f"/api/questionnaires/{qid}",
        json={"title": "Should Fail", "expected_updated_at": "not-a-timestamp"},
    )
    assert bad_ts.status_code == 400

    stale_iso = (datetime.fromisoformat(t0) - timedelta(minutes=10)).isoformat()
    stale_res = c.put(
        f"/api/questionnaires/{qid}",
        json={"title": "Stale Save", "expected_updated_at": stale_iso},
    )
    assert stale_res.status_code == 409
    stale_body = stale_res.get_json()
    assert stale_body["error"] == "conflict"
    assert stale_body.get("current_updated_at")
    assert "modified elsewhere" in stale_body.get("message", "").lower()

    hdr_res = c.put(
        f"/api/questionnaires/{qid}",
        headers={"If-Unmodified-Since": stale_iso},
        json={"title": "Header Stale Save"},
    )
    assert hdr_res.status_code == 409
    assert hdr_res.get_json()["error"] == "conflict"

    fresh_res = c.put(
        f"/api/questionnaires/{qid}",
        json={"title": "Fresh Title", "expected_updated_at": t0},
    )
    assert fresh_res.status_code == 200
    t1 = fresh_res.get_json()["questionnaire"]["updated_at"]

    with app.app_context():
        row = db.session.get(Questionnaire, qid)
        row.updated_at = datetime.fromisoformat(t1) - timedelta(seconds=10)
        db.session.commit()
        old_t = row.updated_at.isoformat()

    q_only_res = c.put(
        f"/api/questionnaires/{qid}",
        json={
            "expected_updated_at": old_t,
            "questions": [
                {
                    **q0,
                    "question_text": "Edited prompt only?",
                    "order_index": 1,
                }
            ],
        },
    )
    assert q_only_res.status_code == 200
    t2 = q_only_res.get_json()["questionnaire"]["updated_at"]
    assert abs((datetime.fromisoformat(t2) - datetime.fromisoformat(old_t)).total_seconds()) > 1

    stale_q_res = c.put(
        f"/api/questionnaires/{qid}",
        json={
            "expected_updated_at": old_t,
            "questions": [
                {
                    **q0,
                    "question_text": "Stale question overwrite?",
                    "order_index": 1,
                }
            ],
        },
    )
    assert stale_q_res.status_code == 409
    assert stale_q_res.get_json()["error"] == "conflict"

    force_res = c.put(
        f"/api/questionnaires/{qid}",
        json={
            "title": "Forced Title",
            "expected_updated_at": stale_iso,
            "force": True,
        },
    )
    assert force_res.status_code == 200
    assert force_res.get_json()["questionnaire"]["title"] == "Forced Title"


def test_optimistic_lock_normalizes_timezone_offsets(make_user, login_client):
    from datetime import datetime, timedelta, timezone

    alice = make_user(full_name="Alice TZ", email="alice.tz@example.com")
    c = login_client(alice["email"], alice["password"])

    created = c.post(
        "/api/questionnaires",
        json={
            "title": "TZ Lock Deck",
            "category": "custom",
            "status": "draft",
            "questions": [
                {
                    "question_text": "Feeling steady?",
                    "question_type": "likert",
                    "is_required": True,
                    "options_json": {
                        "min": 1,
                        "max": 5,
                        "labels": ["Low", "High"],
                        "emotion_tag": "calm",
                        "reverse_scored": False,
                        "weight": 1.0,
                    },
                }
            ],
        },
    )
    assert created.status_code == 201
    qnr = created.get_json()["questionnaire"]
    qid = qnr["questionnaire_id"]
    t0_utc = datetime.fromisoformat(qnr["updated_at"]).replace(tzinfo=timezone.utc)
    t0_plus5 = t0_utc.astimezone(timezone(timedelta(hours=5))).isoformat()

    same_instant = c.put(
        f"/api/questionnaires/{qid}",
        json={"title": "TZ Lock Deck", "expected_updated_at": t0_plus5},
    )
    assert same_instant.status_code == 200

    t0_z = t0_utc.isoformat().replace("+00:00", "Z")
    same_z = c.put(
        f"/api/questionnaires/{qid}",
        json={"title": "TZ Lock Deck Updated", "expected_updated_at": t0_z},
    )
    assert same_z.status_code == 200

    wrong_offset_dt = (t0_utc + timedelta(hours=5)).isoformat().replace("+00:00", "Z")
    mismatch = c.put(
        f"/api/questionnaires/{qid}",
        json={"title": "Should Conflict", "expected_updated_at": wrong_offset_dt},
    )
    assert mismatch.status_code == 409


def test_deep_30q_template_balance_and_submission(app, make_user, login_client):
    import ast
    from collections import Counter
    from pathlib import Path
    from app import db
    from app.models import Questionnaire
    from app.services.emotion_service import CORE_EMOTIONS, analyze_submission

    seed_file = Path(__file__).resolve().parents[1] / "seed.py"
    tree = ast.parse(seed_file.read_text(encoding="utf-8"))
    templates = None
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == "templates":
                    templates = ast.literal_eval(node.value)
                    break
        if templates is not None:
            break

    assert templates is not None, "Could not locate templates literal in seed.py"
    tpl = next(
        (t for t in templates if t["title"] == "Deep Emotional Profile (30-Question)"),
        None,
    )
    assert tpl is not None
    assert tpl["category"] == "wellbeing"
    qs = tpl["questions"]
    assert len(qs) == 30

    types = Counter(q["question_type"] for q in qs)
    assert dict(types) == {"likert": 18, "mcq": 8, "text": 4}

    likert_tags = Counter(
        q["options_json"]["emotion_tag"] for q in qs if q["question_type"] == "likert"
    )
    assert all(likert_tags[em] == 3 for em in CORE_EMOTIONS)

    for q in qs:
        assert q["options_json"].get("section")
        if q["question_type"] == "mcq":
            choice_tags = {c["emotion_tag"] for c in q["options_json"]["choices"]}
            assert choice_tags == set(CORE_EMOTIONS)

    text_qs = [q for q in qs if q["question_type"] == "text"]
    assert sum(1 for q in text_qs if q.get("is_required", True)) == 2
    assert sum(1 for q in text_qs if not q.get("is_required", True)) == 2

    admin = make_user(full_name="Seed Admin", email="seed.admin@example.com", role="admin")
    c = login_client(admin["email"], admin["password"])
    created = c.post(
        "/api/questionnaires",
        json={
            "title": tpl["title"],
            "description": tpl["description"],
            "category": tpl["category"],
            "status": "active",
            "questions": [
                {
                    "question_text": q["question_text"],
                    "question_type": q["question_type"],
                    "is_required": q.get("is_required", True),
                    "options_json": q["options_json"],
                }
                for q in qs
            ],
        },
    )
    assert created.status_code == 201, created.get_json()
    qnr_data = created.get_json()["questionnaire"]
    qid = qnr_data["questionnaire_id"]
    api_qs = qnr_data["questions"]

    # Skipping required text prompts is rejected (400)
    missing_req = [
        {"question_id": q["question_id"], "numeric_value": 3}
        if q["question_type"] == "likert"
        else {"question_id": q["question_id"], "answer_text": q["options_json"]["choices"][0]["label"]}
        for q in api_qs
        if q["question_type"] != "text"
    ]
    assert c.post(f"/api/questionnaires/{qid}/responses", json={"answers": missing_req}).status_code == 400

    # Answering all 28 required items while skipping the 2 optional text prompts succeeds (201)
    req_only = list(missing_req) + [
        {"question_id": q["question_id"], "answer_text": "Feeling steady and grounded today."}
        for q in api_qs
        if q["question_type"] == "text" and q["is_required"]
    ]
    ok_res = c.post(f"/api/questionnaires/{qid}/responses", json={"answers": req_only})
    assert ok_res.status_code == 201, ok_res.get_json()

    # Pure profiles across all 6 core emotions resolve to the expected dominant label
    with app.app_context():
        orm_qnr = db.session.get(Questionnaire, qid)
        for target in CORE_EMOTIONS:
            ans = []
            for q in orm_qnr.questions:
                opts = q.options_json or {}
                if q.question_type == "likert":
                    val = (
                        (1 if opts.get("reverse_scored") else 5)
                        if opts.get("emotion_tag") == target
                        else (5 if opts.get("reverse_scored") else 1)
                    )
                    ans.append({"question_id": q.question_id, "numeric_value": val})
                elif q.question_type == "mcq":
                    label = next(ch["label"] for ch in opts["choices"] if ch["emotion_tag"] == target)
                    ans.append({"question_id": q.question_id, "answer_text": label})
            result = analyze_submission(orm_qnr.questions, ans)
            assert result["dominant_label"] == target
