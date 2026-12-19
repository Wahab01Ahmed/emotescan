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
                "category": "daily",
                "description": "Quick self-reflection on today's mood and energy.",
                "questions": [
                    {
                        "question_text": "Overall, how calm and balanced did you feel today?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Not at all", "Very much"], "emotion_tag": "calm"},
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
                "category": "academic",
                "description": "Assess workload pressure around classes, assignments, and exams.",
                "questions": [
                    {
                        "question_text": "How overwhelmed do you feel by your current deadlines?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Not at all", "Extremely"], "emotion_tag": "stressed"},
                    },
                    {
                        "question_text": "How confident do you feel about handling this week's workload?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Not confident", "Very confident"], "emotion_tag": "calm"},
                    },
                    {
                        "question_text": "What specific course or situation is weighing on you right now?",
                        "question_type": "text",
                        "options_json": None,
                    },
                ],
            },
            {
                "title": "Daily Deep Check-in",
                "category": "daily",
                "description": "Balanced 8-question daily scan capturing mood, tension, energy, and reflection.",
                "questions": [
                    {
                        "question_text": "How positive or upbeat did you feel across most of today?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Not at all", "Very upbeat"], "emotion_tag": "happy", "weight": 1.2},
                    },
                    {
                        "question_text": "How calm and mentally settled did you feel during routine moments?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Restless", "Very calm"], "emotion_tag": "calm", "weight": 1.1},
                    },
                    {
                        "question_text": "I found it easy to switch off worries and stay present today.",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Strongly disagree", "Strongly agree"], "emotion_tag": "anxious", "reverse_scored": True, "weight": 1.1},
                    },
                    {
                        "question_text": "How emotionally heavy or drained did your day feel?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Not at all", "Very heavy"], "emotion_tag": "sad", "weight": 1.2},
                    },
                    {
                        "question_text": "Which phrase fits your day overall?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Rewarding and full of momentum", "emotion_tag": "happy", "weight": 1.2},
                                {"label": "Smooth and manageable", "emotion_tag": "calm", "weight": 1.1},
                                {"label": "Ordinary, nothing stood out", "emotion_tag": "neutral", "weight": 1.2},
                                {"label": "Uneasy with lots of overthinking", "emotion_tag": "anxious", "weight": 1.2},
                                {"label": "Rushed and under heavy pressure", "emotion_tag": "stressed", "weight": 1.2},
                                {"label": "Empty or discouraged", "emotion_tag": "sad", "weight": 1.2},
                            ]
                        },
                    },
                    {
                        "question_text": "How was your physical energy by late afternoon?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "High and motivated", "emotion_tag": "happy"},
                                {"label": "Steady and comfortable", "emotion_tag": "calm"},
                                {"label": "Average, running on autopilot", "emotion_tag": "neutral"},
                                {"label": "Wired, jittery, or tense", "emotion_tag": "anxious"},
                                {"label": "Fatigued and wiped out", "emotion_tag": "sad"},
                            ]
                        },
                    },
                    {
                        "question_text": "What was the single biggest moment that shaped how you felt today?",
                        "question_type": "text",
                        "options_json": None,
                    },
                    {
                        "question_text": "Anything lingering on your mind heading into tomorrow?",
                        "question_type": "text",
                        "options_json": None,
                    },
                ],
            },
            {
                "title": "Stress & Burnout Assessment",
                "category": "burnout",
                "description": "10-question diagnostic covering overload, exhaustion, irritability, and recovery.",
                "questions": [
                    {
                        "question_text": "How often did deadlines or expectations feel unmanageable this week?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Never", "Constantly"], "emotion_tag": "stressed", "weight": 1.4},
                    },
                    {
                        "question_text": "How physically or mentally exhausted did you feel even after resting?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Fully rested", "Completely drained"], "emotion_tag": "sad", "weight": 1.2},
                    },
                    {
                        "question_text": "How easily did minor delays or interruptions irritate you?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Not at all", "Very easily"], "emotion_tag": "stressed", "weight": 1.1},
                    },
                    {
                        "question_text": "I still had enough breathing room to recover between tasks.",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Strongly disagree", "Strongly agree"], "emotion_tag": "stressed", "reverse_scored": True, "weight": 1.2},
                    },
                    {
                        "question_text": "How steady and in control did your schedule feel?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Out of control", "Very steady"], "emotion_tag": "calm", "weight": 1.1},
                    },
                    {
                        "question_text": "What best describes your current workload?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Light and energizing", "emotion_tag": "happy"},
                                {"label": "Balanced and sustainable", "emotion_tag": "calm"},
                                {"label": "Routine, neither light nor heavy", "emotion_tag": "neutral"},
                                {"label": "Tight with looming pressure", "emotion_tag": "stressed", "weight": 1.2},
                                {"label": "Piling up faster than I can finish", "emotion_tag": "stressed", "weight": 1.4},
                            ]
                        },
                    },
                    {
                        "question_text": "When you sit down to work, what usually happens first?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "I focus smoothly and make progress", "emotion_tag": "calm"},
                                {"label": "I feel excited to tackle goals", "emotion_tag": "happy"},
                                {"label": "I worry I will mess something up", "emotion_tag": "anxious"},
                                {"label": "I feel overwhelmed by the list", "emotion_tag": "stressed"},
                                {"label": "I feel too numb or tired to start", "emotion_tag": "sad"},
                            ]
                        },
                    },
                    {
                        "question_text": "How often did you take a genuine break without guilt?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Daily, felt refreshed afterward", "emotion_tag": "calm"},
                                {"label": "A few times, mostly ordinary", "emotion_tag": "neutral"},
                                {"label": "Rarely, felt tense even on breaks", "emotion_tag": "anxious"},
                                {"label": "Almost never, felt buried all week", "emotion_tag": "stressed"},
                            ]
                        },
                    },
                    {
                        "question_text": "Describe the task, habit, or environment draining you the most right now.",
                        "question_type": "text",
                        "options_json": None,
                    },
                    {
                        "question_text": "If you could drop or pause one obligation this week, what would it be and why?",
                        "question_type": "text",
                        "options_json": None,
                    },
                ],
            },
            {
                "title": "Anxiety & Overthinking Check",
                "category": "anxiety",
                "description": "9-question check-in focused on worry loops, uncertainty, tension, and grounding.",
                "questions": [
                    {
                        "question_text": "How often did your thoughts feel like they were racing today?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Never", "Constantly"], "emotion_tag": "anxious", "weight": 1.4},
                    },
                    {
                        "question_text": "How tense or restless did you feel in your body (chest, jaw, shoulders)?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Completely relaxed", "Very tense"], "emotion_tag": "anxious", "weight": 1.2},
                    },
                    {
                        "question_text": "How much self-doubt or fear of something going wrong showed up?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["None", "A great deal"], "emotion_tag": "anxious", "weight": 1.2},
                    },
                    {
                        "question_text": "I felt grounded and comfortable not knowing every outcome ahead of time.",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Strongly disagree", "Strongly agree"], "emotion_tag": "anxious", "reverse_scored": True, "weight": 1.2},
                    },
                    {
                        "question_text": "Which mental pattern feels closest to today?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Replaying worst-case scenarios", "emotion_tag": "anxious", "weight": 1.3},
                                {"label": "Worried about falling behind deadlines", "emotion_tag": "stressed", "weight": 1.2},
                                {"label": "Calm, taking things step by step", "emotion_tag": "calm", "weight": 1.2},
                                {"label": "Mostly blank or matter-of-fact", "emotion_tag": "neutral"},
                                {"label": "Feeling discouraged about myself", "emotion_tag": "sad"},
                            ]
                        },
                    },
                    {
                        "question_text": "How easy was it to make small everyday decisions?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Quick and confident", "emotion_tag": "happy"},
                                {"label": "Easy enough without stress", "emotion_tag": "calm"},
                                {"label": "Normal, automatic", "emotion_tag": "neutral"},
                                {"label": "Second-guessed almost every choice", "emotion_tag": "anxious", "weight": 1.2},
                            ]
                        },
                    },
                    {
                        "question_text": "What helped (or usually helps) settle your mind?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Music, rest, or stepping outside", "emotion_tag": "calm"},
                                {"label": "Talking to someone or small wins", "emotion_tag": "happy"},
                                {"label": "Nothing worked, stayed on edge", "emotion_tag": "anxious"},
                                {"label": "Felt too rushed to even try", "emotion_tag": "stressed"},
                            ]
                        },
                    },
                    {
                        "question_text": "What specific 'what if' thought kept repeating today?",
                        "question_type": "text",
                        "options_json": None,
                    },
                    {
                        "question_text": "How did that worry affect your sleep, focus, or conversations?",
                        "question_type": "text",
                        "options_json": None,
                    },
                ],
            },
            {
                "title": "Weekly Mood & Energy Review",
                "category": "weekly",
                "description": "10-question reflection tracking wins, social connection, balance, and low points.",
                "questions": [
                    {
                        "question_text": "How proud or satisfied are you with your progress this week?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Not at all", "Very proud"], "emotion_tag": "happy", "weight": 1.3},
                    },
                    {
                        "question_text": "How connected did you feel to friends, family, or peers?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Very isolated", "Very connected"], "emotion_tag": "sad", "reverse_scored": True, "weight": 1.1},
                    },
                    {
                        "question_text": "How consistent was your baseline routine (sleep, meals, movement)?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["All over the place", "Rock solid"], "emotion_tag": "calm", "weight": 1.1},
                    },
                    {
                        "question_text": "How intense was the overall emotional weight of this week?",
                        "question_type": "likert",
                        "options_json": {"min": 1, "max": 5, "labels": ["Light & neutral", "Very heavy"], "emotion_tag": "sad", "weight": 1.0},
                    },
                    {
                        "question_text": "Which summary fits your week best?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Energizing — genuine wins and excitement", "emotion_tag": "happy", "weight": 1.3},
                                {"label": "Peaceful — steady pace and clear head", "emotion_tag": "calm", "weight": 1.2},
                                {"label": "Uneventful — typical week on autopilot", "emotion_tag": "neutral", "weight": 1.2},
                                {"label": "Heavy — low motivation or loneliness", "emotion_tag": "sad", "weight": 1.2},
                                {"label": "Uncertain — restless and overthinking", "emotion_tag": "anxious", "weight": 1.2},
                                {"label": "Hectic — constant rush and pressure", "emotion_tag": "stressed", "weight": 1.2},
                            ]
                        },
                    },
                    {
                        "question_text": "How did social interactions leave you feeling?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Lifted and glad I showed up", "emotion_tag": "happy"},
                                {"label": "Comfortable and supported", "emotion_tag": "calm"},
                                {"label": "Neither better nor worse", "emotion_tag": "neutral"},
                                {"label": "Drained or disconnected", "emotion_tag": "sad"},
                                {"label": "Self-conscious or on edge", "emotion_tag": "anxious"},
                            ]
                        },
                    },
                    {
                        "question_text": "How did you handle unexpected changes this week?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Adapted easily and stayed positive", "emotion_tag": "happy"},
                                {"label": "Handled them calmly", "emotion_tag": "calm"},
                                {"label": "Felt stressed and rushed to catch up", "emotion_tag": "stressed"},
                                {"label": "Overthought what could go wrong", "emotion_tag": "anxious"},
                            ]
                        },
                    },
                    {
                        "question_text": "How hopeful do you feel looking toward next week?",
                        "question_type": "mcq",
                        "options_json": {
                            "choices": [
                                {"label": "Excited and motivated", "emotion_tag": "happy"},
                                {"label": "Steady and ready", "emotion_tag": "calm"},
                                {"label": "Neutral, just another week", "emotion_tag": "neutral"},
                                {"label": "Dreading what is coming", "emotion_tag": "anxious"},
                                {"label": "Discouraged and tired already", "emotion_tag": "sad"},
                            ]
                        },
                    },
                    {
                        "question_text": "Write down one highlight or win from this week, big or small.",
                        "question_type": "text",
                        "options_json": None,
                    },
                    {
                        "question_text": "What weighed on you most this week, and what do you need next week?",
                        "question_type": "text",
                        "options_json": None,
                    },
                ],
            },
        ]

        has_category = hasattr(Questionnaire, "category")

        for tpl in templates:
            if Questionnaire.query.filter_by(title=tpl["title"], is_template=True).first():
                continue

            qnr_kwargs = {
                "user_id": admin.user_id,
                "title": tpl["title"],
                "description": tpl["description"],
                "status": "active",
                "is_template": True,
            }
            if has_category:
                qnr_kwargs["category"] = tpl["category"]

            qnr = Questionnaire(**qnr_kwargs)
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
        print(f"Seed complete. Templates in DB: {Questionnaire.query.filter_by(is_template=True).count()}")


if __name__ == "__main__":
    seed_database()
