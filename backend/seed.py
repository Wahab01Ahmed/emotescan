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
            {'title': 'Deep Emotional Profile (30-Question)', 'category': 'wellbeing', 'description': 'Comprehensive 6-part self-reflection covering mood baseline, energy, stress & recovery, overthinking, connection & self-talk, and open-ended triggers (~6-8 min).', 'questions': [{'question_text': 'Over the past two weeks, how often have you felt genuinely glad or lifted by everyday moments?', 'question_type': 'likert', 'options_json': {'section': 'Part 1 of 6 · Mood Baseline', 'min': 1, 'max': 5, 'labels': ['Rarely', 'Almost daily'], 'emotion_tag': 'happy', 'weight': 1.1}}, {'question_text': 'When you wake up in the morning, how grounded and emotionally steady do you generally feel?', 'question_type': 'likert', 'options_json': {'section': 'Part 1 of 6 · Mood Baseline', 'min': 1, 'max': 5, 'labels': ['Unsettled', 'Very grounded'], 'emotion_tag': 'calm', 'weight': 1.0}}, {'question_text': 'How much of your recent week felt purely routine—neither noticeably good nor noticeably difficult?', 'question_type': 'likert', 'options_json': {'section': 'Part 1 of 6 · Mood Baseline', 'min': 1, 'max': 5, 'labels': ['Not at all', 'Almost all of it'], 'emotion_tag': 'neutral', 'weight': 1.0}}, {'question_text': 'How often have you felt an underlying heaviness or emptiness, even when nothing specific went wrong?', 'question_type': 'likert', 'options_json': {'section': 'Part 1 of 6 · Mood Baseline', 'min': 1, 'max': 5, 'labels': ['Never', 'Very often'], 'emotion_tag': 'sad', 'weight': 1.1}}, {'question_text': 'If you described your default emotional weather lately in one line, which fits closest?', 'question_type': 'mcq', 'options_json': {'section': 'Part 1 of 6 · Mood Baseline', 'choices': [{'label': 'Bright — genuine moments of joy or momentum', 'emotion_tag': 'happy', 'weight': 1.1}, {'label': 'Clear — calm, balanced, and unhurried', 'emotion_tag': 'calm', 'weight': 1.1}, {'label': 'Flat — ordinary, steady, nothing stands out', 'emotion_tag': 'neutral', 'weight': 1.1}, {'label': 'Heavy — quiet sadness, fatigue, or low spark', 'emotion_tag': 'sad', 'weight': 1.1}, {'label': 'Restless — uneasy anticipation and mental loops', 'emotion_tag': 'anxious', 'weight': 1.1}, {'label': 'Stormy — tense pressure and constant urgency', 'emotion_tag': 'stressed', 'weight': 1.1}]}}, {'question_text': 'I struggle to feel excited about things I normally look forward to.', 'question_type': 'likert', 'options_json': {'section': 'Part 2 of 6 · Energy & Vitality', 'min': 1, 'max': 5, 'labels': ['Strongly disagree', 'Strongly agree'], 'emotion_tag': 'happy', 'reverse_scored': True, 'weight': 1.1}}, {'question_text': 'How mentally exhausted or stretched thin do you feel by the end of a typical day?', 'question_type': 'likert', 'options_json': {'section': 'Part 2 of 6 · Energy & Vitality', 'min': 1, 'max': 5, 'labels': ['Fresh', 'Completely depleted'], 'emotion_tag': 'stressed', 'weight': 1.1}}, {'question_text': "After a decent night's sleep or break, I bounce back with enough energy to enjoy my day.", 'question_type': 'likert', 'options_json': {'section': 'Part 2 of 6 · Energy & Vitality', 'min': 1, 'max': 5, 'labels': ['Strongly disagree', 'Strongly agree'], 'emotion_tag': 'sad', 'reverse_scored': True, 'weight': 1.0}}, {'question_text': 'How often have you felt like you are moving through your daily schedule on autopilot?', 'question_type': 'likert', 'options_json': {'section': 'Part 2 of 6 · Energy & Vitality', 'min': 1, 'max': 5, 'labels': ['Rarely', 'Constantly'], 'emotion_tag': 'neutral', 'weight': 0.9}}, {'question_text': 'When you sit down to focus on something important, what usually happens inside your head?', 'question_type': 'mcq', 'options_json': {'section': 'Part 2 of 6 · Energy & Vitality', 'choices': [{'label': 'Engaged, curious, and energized by progress', 'emotion_tag': 'happy', 'weight': 1.0}, {'label': 'Steady, quiet focus one step at a time', 'emotion_tag': 'calm', 'weight': 1.0}, {'label': 'Mechanical—I get through it without feeling much', 'emotion_tag': 'neutral', 'weight': 1.0}, {'label': 'Too foggy, tired, or unmotivated to begin', 'emotion_tag': 'sad', 'weight': 1.0}, {'label': "Pulled away by doubts and 'what if' thoughts", 'emotion_tag': 'anxious', 'weight': 1.0}, {'label': 'Pressured by the clock and irritated by interruptions', 'emotion_tag': 'stressed', 'weight': 1.0}]}}, {'question_text': 'How much pressure do you feel from responsibilities, expectations, or deadlines right now?', 'question_type': 'likert', 'options_json': {'section': 'Part 3 of 6 · Stress & Recovery', 'min': 1, 'max': 5, 'labels': ['Very light', 'Crushing'], 'emotion_tag': 'stressed', 'weight': 1.2}}, {'question_text': 'My current pace feels sustainable, and I have enough room to breathe between tasks.', 'question_type': 'likert', 'options_json': {'section': 'Part 3 of 6 · Stress & Recovery', 'min': 1, 'max': 5, 'labels': ['Strongly disagree', 'Strongly agree'], 'emotion_tag': 'stressed', 'reverse_scored': True, 'weight': 1.1}}, {'question_text': 'When unexpected delays or minor setbacks happen, how easily do you regain your composure?', 'question_type': 'likert', 'options_json': {'section': 'Part 3 of 6 · Stress & Recovery', 'min': 1, 'max': 5, 'labels': ['With great difficulty', 'Very easily'], 'emotion_tag': 'calm', 'weight': 1.0}}, {'question_text': 'How often do you feel physically tense—tight shoulders, clenched jaw, shallow breathing, or restlessness?', 'question_type': 'likert', 'options_json': {'section': 'Part 3 of 6 · Stress & Recovery', 'min': 1, 'max': 5, 'labels': ['Never', 'Almost constantly'], 'emotion_tag': 'anxious', 'weight': 1.0}}, {'question_text': 'When too many things pile up at once, what is your most common first reaction?', 'question_type': 'mcq', 'options_json': {'section': 'Part 3 of 6 · Stress & Recovery', 'choices': [{'label': 'I treat it like an exciting challenge and dive in', 'emotion_tag': 'happy', 'weight': 1.0}, {'label': 'I pause, prioritize calmly, and tackle one item', 'emotion_tag': 'calm', 'weight': 1.0}, {'label': 'I just keep moving through the list without reacting', 'emotion_tag': 'neutral', 'weight': 1.0}, {'label': 'I shut down mentally and want to withdraw', 'emotion_tag': 'sad', 'weight': 1.0}, {'label': "I freeze and worry I'll miss something critical", 'emotion_tag': 'anxious', 'weight': 1.0}, {'label': 'I feel overwhelmed, rushed, and easily frustrated', 'emotion_tag': 'stressed', 'weight': 1.0}]}}, {'question_text': 'How often does your mind replay past conversations or jump straight to worst-case scenarios?', 'question_type': 'likert', 'options_json': {'section': 'Part 4 of 6 · Worry & Overthinking', 'min': 1, 'max': 5, 'labels': ['Never', 'Constantly'], 'emotion_tag': 'anxious', 'weight': 1.2}}, {'question_text': 'I feel comfortable leaving uncertain situations unresolved without ruminating on them.', 'question_type': 'likert', 'options_json': {'section': 'Part 4 of 6 · Worry & Overthinking', 'min': 1, 'max': 5, 'labels': ['Strongly disagree', 'Strongly agree'], 'emotion_tag': 'anxious', 'reverse_scored': True, 'weight': 1.1}}, {'question_text': 'It takes me a long time to quiet my thoughts when trying to unwind at night.', 'question_type': 'likert', 'options_json': {'section': 'Part 4 of 6 · Worry & Overthinking', 'min': 1, 'max': 5, 'labels': ['Strongly disagree', 'Strongly agree'], 'emotion_tag': 'calm', 'reverse_scored': True, 'weight': 1.0}}, {'question_text': 'When you think about the next few months, how hopeful and optimistic do you genuinely feel?', 'question_type': 'likert', 'options_json': {'section': 'Part 4 of 6 · Worry & Overthinking', 'min': 1, 'max': 5, 'labels': ['Not hopeful', 'Very hopeful'], 'emotion_tag': 'happy', 'weight': 1.0}}, {'question_text': 'When you face a decision with no obviously right answer, what happens?', 'question_type': 'mcq', 'options_json': {'section': 'Part 4 of 6 · Worry & Overthinking', 'choices': [{'label': 'I trust myself and feel optimistic about trying', 'emotion_tag': 'happy', 'weight': 1.0}, {'label': 'I weigh the trade-offs calmly and decide', 'emotion_tag': 'calm', 'weight': 1.0}, {'label': 'I pick whatever is simplest and move on', 'emotion_tag': 'neutral', 'weight': 1.0}, {'label': 'I feel deflated, like nothing will matter much', 'emotion_tag': 'sad', 'weight': 1.0}, {'label': 'I second-guess every option before and after', 'emotion_tag': 'anxious', 'weight': 1.0}, {'label': 'I feel annoyed and pressured to decide too fast', 'emotion_tag': 'stressed', 'weight': 1.0}]}}, {'question_text': 'How disconnected, misunderstood, or emotionally alone have you felt around others lately?', 'question_type': 'likert', 'options_json': {'section': 'Part 5 of 6 · Connection & Self-Talk', 'min': 1, 'max': 5, 'labels': ['Not at all', 'Deeply'], 'emotion_tag': 'sad', 'weight': 1.1}}, {'question_text': 'Compared to a typical month for you, how muted or emotionally flat do your highs and lows feel?', 'question_type': 'likert', 'options_json': {'section': 'Part 5 of 6 · Connection & Self-Talk', 'min': 1, 'max': 5, 'labels': ['Very vivid', 'Completely flat'], 'emotion_tag': 'neutral', 'weight': 0.9}}, {'question_text': 'After spending extended time around people, how do you usually feel?', 'question_type': 'mcq', 'options_json': {'section': 'Part 5 of 6 · Connection & Self-Talk', 'choices': [{'label': 'Lifted, energized, and glad I showed up', 'emotion_tag': 'happy', 'weight': 1.0}, {'label': 'Comfortable, grounded, and supported', 'emotion_tag': 'calm', 'weight': 1.0}, {'label': 'Pretty much the same as before', 'emotion_tag': 'neutral', 'weight': 1.0}, {'label': 'Oddly lonelier or emotionally empty afterward', 'emotion_tag': 'sad', 'weight': 1.0}, {'label': 'Replaying what I said or worrying how I came across', 'emotion_tag': 'anxious', 'weight': 1.0}, {'label': 'Socially tapped out and eager to escape', 'emotion_tag': 'stressed', 'weight': 1.0}]}}, {'question_text': 'Which statement sounds closest to your inner voice when you fall short of a goal?', 'question_type': 'mcq', 'options_json': {'section': 'Part 5 of 6 · Connection & Self-Talk', 'choices': [{'label': 'Glad I pushed myself—excited to try again', 'emotion_tag': 'happy', 'weight': 1.0}, {'label': 'Setbacks happen; I can adjust steadily', 'emotion_tag': 'calm', 'weight': 1.0}, {'label': 'It is what it is; just log it and continue', 'emotion_tag': 'neutral', 'weight': 1.0}, {'label': 'Heavy disappointment and self-doubt take over', 'emotion_tag': 'sad', 'weight': 1.0}, {'label': 'I spiral over what this could ruin next', 'emotion_tag': 'anxious', 'weight': 1.0}, {'label': 'Frustrated and impatient with myself for slipping', 'emotion_tag': 'stressed', 'weight': 1.0}]}}, {'question_text': 'During a free hour with zero obligations, what happens emotionally?', 'question_type': 'mcq', 'options_json': {'section': 'Part 5 of 6 · Connection & Self-Talk', 'choices': [{'label': 'I genuinely enjoy it and feel refreshed', 'emotion_tag': 'happy', 'weight': 1.0}, {'label': 'I settle down peacefully without rushing', 'emotion_tag': 'calm', 'weight': 1.0}, {'label': 'I pass the time blankly without strong feelings', 'emotion_tag': 'neutral', 'weight': 1.0}, {'label': 'I feel too flat or drained to enjoy anything', 'emotion_tag': 'sad', 'weight': 1.0}, {'label': 'Restless guilt keeps nudging me to do something', 'emotion_tag': 'anxious', 'weight': 1.0}, {'label': "My brain keeps running through tomorrow's to-do list", 'emotion_tag': 'stressed', 'weight': 1.0}]}}, {'question_text': 'Over the past month, when something emotionally difficult happened, how did it usually resolve?', 'question_type': 'mcq', 'options_json': {'section': 'Part 6 of 6 · Triggers & Deep Reflection', 'choices': [{'label': 'It sparked growth or ended on a positive note', 'emotion_tag': 'happy', 'weight': 1.0}, {'label': 'I talked it out or rested until I felt steady again', 'emotion_tag': 'calm', 'weight': 1.0}, {'label': 'It faded naturally into ordinary routine', 'emotion_tag': 'neutral', 'weight': 1.0}, {'label': 'It lingered heavily in the background for days', 'emotion_tag': 'sad', 'weight': 1.0}, {'label': "It kept looping in my head with 'what if' scenarios", 'emotion_tag': 'anxious', 'weight': 1.0}, {'label': 'It spilled into irritability, tension, or poor sleep', 'emotion_tag': 'stressed', 'weight': 1.0}]}}, {'question_text': 'What single situation, conversation, or thought has been taking up the most space in your head lately?', 'question_type': 'text', 'is_required': True, 'options_json': {'section': 'Part 6 of 6 · Triggers & Deep Reflection', 'placeholder': 'Describe the situation and how it actually makes you feel...', 'max_length': 600}}, {'question_text': 'Check in with your body and mood right this moment. Describe what you feel honestly—no need to soften it.', 'question_type': 'text', 'is_required': True, 'options_json': {'section': 'Part 6 of 6 · Triggers & Deep Reflection', 'placeholder': 'e.g., tired behind the eyes, relieved, restless, oddly blank...', 'max_length': 600}}, {'question_text': "Is there anything you have been carrying quietly or haven't felt comfortable saying out loud recently?", 'question_type': 'text', 'is_required': False, 'options_json': {'section': 'Part 6 of 6 · Triggers & Deep Reflection', 'placeholder': 'Optional — saved locally only...', 'max_length': 600}}, {'question_text': 'Looking ahead to next week, what do you most hope shifts—or stays steady—for you?', 'question_type': 'text', 'is_required': False, 'options_json': {'section': 'Part 6 of 6 · Triggers & Deep Reflection', 'placeholder': 'Optional — write one honest intention or worry...', 'max_length': 600}}]},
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
                        is_required=q.get("is_required", True),
                        order_index=idx,
                    )
                )

        db.session.commit()
        print(f"Seed complete. Templates in DB: {Questionnaire.query.filter_by(is_template=True).count()}")


if __name__ == "__main__":
    seed_database()
