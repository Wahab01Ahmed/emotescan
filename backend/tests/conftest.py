import sys
from pathlib import Path

import pytest
from werkzeug.security import generate_password_hash

ROOT = Path(__file__).resolve().parents[2]
BACKEND = Path(__file__).resolve().parents[1]
for p in (str(ROOT), str(BACKEND)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app import create_app, db
from app.models import Question, Questionnaire, User
from config import Config


@pytest.fixture()
def app(tmp_path):
    db_file = tmp_path / "test_emotescan.sqlite"

    class TestConfig(Config):
        TESTING = True
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{db_file}"
        SQLALCHEMY_ENGINE_OPTIONS = {}
        SECRET_KEY = "test-secret-key"
        SESSION_COOKIE_SECURE = False
        CORS_ORIGINS = ["http://localhost:5173"]

    application = create_app(TestConfig)
    with application.app_context():
        db.create_all()
    yield application
    with application.app_context():
        db.session.remove()
        db.drop_all()
        db.engine.dispose()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def make_user(app):
    def _make(
        full_name="Alice Tester",
        email="alice@example.com",
        password="password123",
        role="user",
    ):
        with app.app_context():
            user = User(
                full_name=full_name,
                email=email.lower(),
                password_hash=generate_password_hash(password),
                role=role,
            )
            db.session.add(user)
            db.session.commit()
            return {
                "user_id": user.user_id,
                "email": user.email,
                "password": password,
                "role": user.role,
                "full_name": user.full_name,
            }

    return _make


@pytest.fixture()
def login_client(app):
    def _login(email, password):
        c = app.test_client()
        res = c.post("/api/auth/login", json={"email": email, "password": password})
        assert res.status_code == 200, res.get_json()
        return c

    return _login


@pytest.fixture()
def make_template(app):
    def _make(owner_id, title="Daily Mood Template", status="active"):
        with app.app_context():
            qnr = Questionnaire(
                user_id=owner_id,
                title=title,
                description="Standard check-in",
                category="daily_mood",
                status=status,
                is_template=True,
            )
            db.session.add(qnr)
            db.session.flush()
            db.session.add_all(
                [
                    Question(
                        questionnaire_id=qnr.questionnaire_id,
                        question_text="How calm do you feel right now?",
                        question_type="likert",
                        options_json={
                            "min": 1,
                            "max": 5,
                            "labels": ["Low", "High"],
                            "emotion_tag": "calm",
                            "reverse_scored": False,
                            "weight": 1.2,
                        },
                        is_required=True,
                        order_index=1,
                    ),
                    Question(
                        questionnaire_id=qnr.questionnaire_id,
                        question_text="Describe your day briefly.",
                        question_type="text",
                        options_json={"placeholder": "Notes...", "max_length": 200},
                        is_required=False,
                        order_index=2,
                    ),
                ]
            )
            db.session.commit()
            return qnr.questionnaire_id

    return _make


def sample_questions_payload():
    return [
        {
            "question_text": "How stressed are you today?",
            "question_type": "likert",
            "is_required": True,
            "options_json": {
                "min": 1,
                "max": 5,
                "labels": ["Low", "High"],
                "emotion_tag": "stressed",
                "reverse_scored": False,
                "weight": 1.2,
            },
        },
        {
            "question_text": "What best matches your energy?",
            "question_type": "mcq",
            "is_required": True,
            "options_json": {
                "choices": [
                    {"label": "Peaceful", "emotion_tag": "calm", "weight": 1.0},
                    {"label": "Overloaded", "emotion_tag": "stressed", "weight": 1.3},
                ]
            },
        },
        {
            "question_text": "Anything else on your mind?",
            "question_type": "text",
            "is_required": False,
            "options_json": {"placeholder": "Optional reflection", "max_length": 300},
        },
    ]
