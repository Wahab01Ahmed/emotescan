import csv
import json
import random
from pathlib import Path

import numpy as np

from ml_engine.features import CORE_EMOTIONS, FEATURE_NAMES, build_feature_vector

DATA_DIR = Path(__file__).resolve().parent / "data"

OPENERS = [
    "", "Today,", "Honestly,", "Lately,", "Right now,",
    "After this afternoon,", "Since this morning,", "All week,",
    "To be fair,", "Looking at my day,", "Since waking up,",
    "After talking with everyone,", "At this point,",
]

CONTEXTS = [
    "at university", "with my assignments", "with upcoming exams",
    "at home", "around friends", "with my schedule",
    "during my commute", "with my project team", "this semester",
    "with sleep and energy", "about my workload", "about the next few days",
    "while studying", "with my daily routine", "looking ahead to tomorrow",
]

CLOSERS = [
    "", "and I can feel it in my body.", "more than usual.",
    "which is hard to ignore.", "compared to last week.",
    "so I am taking it one hour at a time.", "and it has stayed with me.",
    "even though I tried to distract myself.", "and I noticed it early.",
    "pretty consistently.", "for most of the day.", "and it makes sense why.",
]

CORE_PHRASES = {
    "happy": [
        "I feel genuinely happy and upbeat",
        "things are clicking and I feel excited",
        "I am proud of how much I accomplished",
        "I feel grateful and optimistic about what is coming",
        "my energy is high and I enjoyed the day",
        "I feel motivated, cheerful, and lighthearted",
        "I got encouraging news and feel delighted",
        "I am no longer sad and actually feel joyful",
        "I feel energized and thrilled about my progress",
        "it was a wonderful day and I feel positive",
        "I am smiling more and feeling hopeful",
        "everything feels rewarding and full of momentum",
        "I feel glad I pushed through because it paid off",
        "I am not down at all, I feel really good",
    ],
    "calm": [
        "I feel calm, steady, and grounded",
        "my mind is clear and peaceful",
        "I am relaxed and everything feels manageable",
        "I feel balanced and composed",
        "I slept well and feel rested and refreshed",
        "I am comfortable with my pace and unhurried",
        "I feel settled and quietly confident",
        "I am no longer anxious, just serene and fine",
        "I feel chilled out and at ease",
        "there is no panic, I feel secure and steady",
        "I am not stressed and everything feels smooth",
        "my breathing is slow and I feel content",
        "I handled things gently and feel stable",
        "I feel alright, clear-headed, and patient",
    ],
    "neutral": [
        "things feel completely ordinary and routine",
        "I feel average, neither high nor low",
        "it has been a typical, standard day",
        "I do not feel strongly one way or the other",
        "everything is unchanged and pretty usual",
        "my mood is flat and neutral today",
        "nothing special happened, just the normal grind",
        "I feel indifferent and mostly on autopilot",
        "it was a regular day with moderate energy",
        "I am just coasting through usual tasks",
        "emotions feel muted, mixed, and unremarkable",
        "nothing stood out either good or bad",
        "just another predictable weekday",
        "I feel meh and matter-of-fact about everything",
    ],
    "sad": [
        "I feel really sad, heavy, and low",
        "my energy is drained and I feel empty inside",
        "I feel lonely even around other people",
        "I am disappointed and discouraged",
        "I feel down and a bit hopeless",
        "I feel exhausted, gloomy, and unmotivated",
        "I feel hurt and keep replaying mistakes",
        "I am not happy at all, everything feels dull",
        "I feel heartbroken and close to crying",
        "I feel numb and disconnected from things I enjoy",
        "I carry regret and guilt over how things went",
        "I am miserable and miss how things used to be",
        "I feel defeated and tired of pretending I am okay",
        "there is a quiet heaviness I cannot shake",
    ],
    "anxious": [
        "I feel anxious and keep overthinking everything",
        "my chest feels tight and I am nervous",
        "I am worried something will go wrong soon",
        "I feel restless, jittery, and uneasy",
        "I am afraid I am forgetting something important",
        "I feel tense and cannot stop anticipating problems",
        "I feel uncertain and full of self-doubt",
        "I am not calm at all, I feel on edge",
        "my thoughts are racing and I feel shaky",
        "I dread what might happen next",
        "I feel insecure and apprehensive about results",
        "I am scared of failing and feel panicky",
        "I am barely relaxed and keep second-guessing myself",
        "there is a lingering fear sitting in the back of my mind",
    ],
    "stressed": [
        "I feel overwhelmed by too many deadlines",
        "the pressure is piling up and I feel burnt out",
        "I am frustrated, rushed, and swamped",
        "my workload feels chaotic and unmanageable",
        "I am behind on everything and completely stressed",
        "I feel irritated and stretched too thin",
        "every task feels like an urgent burden",
        "I am struggling under nonstop expectations",
        "I feel overloaded and snapped at people around me",
        "there is no breathing room left and I feel intense stress",
        "I am not peaceful at all, just buried in assignments",
        "my schedule is hectic and driving me up the wall",
        "I feel angry about how much is being dumped on me",
        "constant exams and deadlines are pushing me to burnout",
    ],
}


def generate_structured_dataset(n_samples=3600, seed=42):
    rng = np.random.default_rng(seed)
    rows = []

    neighbors = {
        "happy": ["calm", "neutral"],
        "calm": ["happy", "neutral"],
        "neutral": ["calm", "sad"],
        "sad": ["neutral", "anxious"],
        "anxious": ["stressed", "sad"],
        "stressed": ["anxious", "sad"],
    }

    per_class = n_samples // len(CORE_EMOTIONS)
    for label in CORE_EMOTIONS:
        for _ in range(per_class):
            is_custom = bool(rng.random() < 0.52)
            n_questions = int(rng.integers(4, 12))
            text_count = int(rng.integers(0, min(4, n_questions)))
            total_scale = float(rng.uniform(3.0, 9.0)) * (n_questions / 6.0)

            raw = {em: float(rng.gamma(shape=0.75, scale=0.35)) for em in CORE_EMOTIONS}
            primary_share = float(rng.uniform(0.32, 0.78))
            secondary_em = neighbors[label][int(rng.integers(0, len(neighbors[label])))]
            secondary_share = float(rng.uniform(0.08, 0.30))

            # Realistic cross-emotion overlap / borderline ambiguity
            if rng.random() < 0.14:
                secondary_share = float(rng.uniform(0.24, 0.38))

            raw[label] += total_scale * primary_share
            raw[secondary_em] += total_scale * secondary_share

            # Add slight measurement noise (e.g. mixed Likert / reverse-scoring error)
            for em in CORE_EMOTIONS:
                raw[em] = max(0.0, raw[em] + float(rng.normal(0.0, 0.18)))

            feats = build_feature_vector(raw, text_count=text_count, total_answers=n_questions)

            # ~4% realistic label noise so models can't memorize a trivial boundary
            final_label = label
            if rng.random() < 0.04:
                final_label = secondary_em

            rows.append([*feats, int(is_custom), final_label])

    rng.shuffle(rows)
    out_path = DATA_DIR / "structured_responses.csv"
    with out_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow([*FEATURE_NAMES, "is_custom", "label"])
        writer.writerows(rows)
    return out_path, len(rows)


def generate_text_dataset(per_class=420, seed=42):
    rng = random.Random(seed)
    seen = set()
    rows = []

    for label in CORE_EMOTIONS:
        phrases = CORE_PHRASES[label]
        count = 0
        attempts = 0
        while count < per_class and attempts < per_class * 20:
            attempts += 1
            opener = rng.choice(OPENERS)
            core = rng.choice(phrases)
            ctx = rng.choice(CONTEXTS)
            closer = rng.choice(CLOSERS)

            parts = [p for p in (opener, f"{core} {ctx}", closer) if p]
            sentence = " ".join(parts).replace("  ", " ").strip()
            if not sentence.endswith("."):
                sentence += "."

            key = sentence.lower()
            if key in seen:
                continue
            seen.add(key)

            # Small realistic ambiguity via mixed secondary-clause injection
            if rng.random() < 0.10:
                alt = rng.choice([e for e in CORE_EMOTIONS if e != label])
                hedge = rng.choice([
                    f"Sometimes there is a hint of {alt} underneath too.",
                    f"Part of me also feels slightly {alt}.",
                ])
                sentence = f"{sentence} {hedge}"

            rows.append([sentence, label])
            count += 1

    rng.shuffle(rows)
    out_path = DATA_DIR / "text_reflections.csv"
    with out_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["text", "label"])
        writer.writerows(rows)
    return out_path, len(rows)


def write_eval_scenarios():
    scenarios = [
        {"name": "negation_stress", "text": "I am not calm at all today, very overwhelmed by deadlines.", "expected_any": ["stressed", "anxious"]},
        {"name": "negation_recovery", "text": "I am no longer anxious, finally peaceful and steady.", "expected_any": ["calm", "happy"]},
        {"name": "sad_fatigue", "text": "I feel empty, lonely, exhausted, and discouraged lately.", "expected_any": ["sad"]},
        {"name": "happy_win", "text": "I feel genuinely proud, excited, and grateful about my project.", "expected_any": ["happy"]},
        {"name": "neutral_routine", "text": "Nothing special happened today, just a typical ordinary routine.", "expected_any": ["neutral"]},
        {"name": "anxious_uncertainty", "text": "My thoughts are racing and I feel nervous and uneasy about the exam.", "expected_any": ["anxious", "stressed"]},
    ]
    out_path = DATA_DIR / "eval_scenarios.json"
    out_path.write_text(json.dumps(scenarios, indent=2), encoding="utf-8")
    return out_path


if __name__ == "__main__":
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    sp, sn = generate_structured_dataset()
    tp, tn = generate_text_dataset()
    ep = write_eval_scenarios()
    print(f"Generated structured dataset: {sp} ({sn} rows)")
    print(f"Generated text dataset:       {tp} ({tn} rows)")
    print(f"Generated regression suite:   {ep}")
