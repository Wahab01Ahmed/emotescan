from werkzeug.security import generate_password_hash
from app import create_app, db
from app.models import User, Questionnaire, Question

app = create_app()


def seed_database():
    with app.app_context():
        admin = User.query.filter_by(email="admin@emotescan.local").first()
        if not admin:
            admin = User(
                full_name="EmoteScan Admin",
                email="admin@emotescan.local",
                password_hash=generate_password_hash("Admin@1234"),
                role="admin",
            )
            db.session.add(admin)

        demo = User.query.filter_by(email="demo@emotescan.local").first()
        if not demo:
            demo = User(
                full_name="Demo User",
                email="demo@emotescan.local",
                password_hash=generate_password_hash("Demo@1234"),
                role="user",
            )
            db.session.add(demo)

        db.session.flush()

        templates = [
            {
                "title": "Daily Mood Check-in",
                "description": "Quick self-reflection on today's mood and energy.",
                "questions": [
                    {
                        "question_text": "Overall, how calm and balanced did you feel today?",
                        "question_type": "likert",
                        "options_json": {
                            "min": 1,
                            "max": 5,
                            "labels": ["Not at all", "Very much"],
                            "emotion_tag": "calm",
                        },
                    },
                    {
                        "question_text": "Which best describes your energy level right now?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Energized and optimistic", "emotion_tag": "happy"},
                                {"label": "Steady and relaxed", "emotion_tag": "calm"},
                                {"label": "Tense or overwhelmed", "emotion_tag": "stressed"},
                                {"label": "Low or drained", "emotion_tag": "sad"},
                            ]
                        },
                    },
                    {
                        "question_text": "In a sentence or two, what affected your mood most today?",
                        "question_type": "text",
                        "options_json": None,
                    },
                ],
            },
            {
                "title": "Academic Stress Evaluation",
                "description": "Assess workload pressure around classes, assignments, and exams.",
                "questions": [
                    {
                        "question_text": "How overwhelmed do you feel by your current deadlines?",
                        "question_type": "likert",
                        "options_json": {
                            "min": 1,
                            "max": 5,
                            "labels": ["Not at all", "Extremely"],
                            "emotion_tag": "stressed",
                        },
                    },
                    {
                        "question_text": "How confident do you feel about handling this week's workload?",
                        "question_type": "likert",
                        "options_json": {
                            "min": 1,
                            "max": 5,
                            "labels": ["Not confident", "Very confident"],
                            "emotion_tag": "calm",
                        },
                    },
                    {
                        "question_text": "What specific course or situation is weighing on you right now?",
                        "question_type": "text",
                        "options_json": None,
                    },
                ],
            },
        ]

        for tpl in templates:
            if Questionnaire.query.filter_by(title=tpl["title"], is_template=True).first():
                continue

            qnr = Questionnaire(
                user_id=admin.user_id,
                title=tpl["title"],
                description=tpl["description"],
                status="active",
                is_template=True,
            )
            db.session.add(qnr)
            db.session.flush()

            for idx, q in enumerate(tpl["questions"], start=1):
                db.session.add(
                    Question(
                        questionnaire_id=qnr.questionnaire_id,
                        question_text=q["question_text"],
                        question_type=q["question_type"],
                        options_json=q["options_json"],
                        is_required=True,
                        order_index=idx,
                    )
                )

        db.session.commit()
        print("Seed complete.")


if __name__ == "__main__":
    seed_database()
