import csv
import random
from pathlib import Path

from ml_engine.features import CORE_EMOTIONS

DATA_DIR = Path(__file__).resolve().parent / "data"

OPENERS = [
    "", "Today,", "Honestly,", "Lately,", "Right now,",
    "Since morning,", "All week,", "To be fair,", "Earlier,",
]
CONTEXTS = [
    "at university", "with my coursework", "with my team",
    "at home", "around friends", "with my schedule",
    "this week", "after class", "about tomorrow",
]
CLOSERS = [
    "", "more than usual.", "and I noticed it quickly.",
    "compared to last week.", "for most of the day.",
    "which stood out to me.", "and it stayed with me.",
]

PHRASE_FAMILIES = {
    "happy": [
        "I feel genuinely happy and upbeat", "things are clicking and I feel excited",
        "I am proud of how much I accomplished", "I feel grateful and optimistic",
        "my energy is high and I enjoyed the day", "I feel cheerful and lighthearted",
        "I got encouraging news and feel delighted", "I am no longer sad and feel joyful",
        "I feel energized and thrilled", "it was a wonderful positive day",
        "I am smiling more and feeling hopeful", "everything feels rewarding today",
        "I am glad my effort paid off", "I feel awesome and motivated",
        "everyone cheered after we nailed it", "I feel pleased and bright inside",
        "my mood got boosted and I feel great", "we celebrated a fantastic win",
        "I feel elated about my progress", "I feel thankful and thriving",
    ],
    "calm": [
        "I feel calm, steady, and grounded", "my mind is clear and peaceful",
        "I am relaxed and feel balanced", "I feel composed and centered",
        "I slept well and feel rested and refreshed", "I am comfortable with my pace",
        "I feel settled and quietly confident", "I am no longer anxious, just serene",
        "I feel chilled out and fine", "there is no panic, I feel secure",
        "I am not stressed, everything feels smooth", "I feel patient and content",
        "I handled things gently and feel stable", "I feel alright and clear-headed",
        "I spent a quiet hour feeling at ease", "I took a slow breath and felt relief",
        "everything feels soft, still, and unhurried", "I feel mindful and steady now",
        "I finished cleanly and feel relaxed", "things feel easy and calm tonight",
    ],
    "neutral": [
        "things feel completely ordinary and routine", "I feel average, neither high nor low",
        "it has been a typical standard day", "I do not feel strongly either way",
        "everything is unchanged and usual", "my mood is flat and neutral",
        "nothing special happened today", "I feel indifferent on autopilot",
        "it was a regular day with moderate energy", "I am coasting through usual tasks",
        "things feel muted and unremarkable", "nothing stood out good or bad",
        "just another predictable weekday", "I feel meh and matter-of-fact",
        "it was a plain basic schedule", "I did the usual errands and stayed okay",
        "everything felt the same as yesterday", "just a casual uneventful afternoon",
        "I ran through normal steps and wrapped up", "my day stayed completely plain",
    ],
    "sad": [
        "I feel really sad, heavy, and low", "my energy is drained and I feel empty",
        "I feel lonely even around people", "I am disappointed and discouraged",
        "I feel down and hopeless", "I feel exhausted, gloomy, and unmotivated",
        "I feel hurt replaying mistakes", "I am not happy, everything feels dull",
        "I feel heartbroken and close to tears", "I feel numb and disconnected",
        "I carry regret and guilt right now", "I am miserable and miss better days",
        "I feel defeated and tired", "there is a hollow heaviness inside",
        "I stayed quiet and felt withdrawn alone", "I barely had energy to talk tonight",
        "a quiet grief sat with me all day", "I feel blue and broken inside",
        "I feel unhappy and left out", "I feel low and tearful this evening",
    ],
    "anxious": [
        "I feel anxious and keep overthinking", "my chest feels tight and nervous",
        "I am worried something will go wrong", "I feel restless, jittery, and uneasy",
        "I am afraid of forgetting something", "I feel tense anticipating problems",
        "I feel uncertain and full of doubt", "I am not calm, I feel on edge",
        "my thoughts are racing and shaky", "I dread what might happen next",
        "I feel insecure and apprehensive", "I am scared of failing and panicky",
        "I am barely relaxed and second-guessing", "a lingering fear sits in my mind",
        "I feel shaky waiting for outcomes", "uncertainty keeps making me nervous",
        "my heart feels tight with worry", "I feel paranoid and hesitant",
        "my mind jumps between anxious thoughts", "I am uneasy and restless tonight",
    ],
    "stressed": [
        "I feel overwhelmed by too many deadlines", "the pressure feels like burnout",
        "I am frustrated, rushed, and swamped", "my workload feels chaotic and unmanageable",
        "I am behind on everything and stressed", "I feel irritated and stretched thin",
        "every task feels like an urgent burden", "I am overloaded by expectations",
        "I snapped at people around me", "there is intense nonstop stress",
        "I am not peaceful, buried in assignments", "my schedule is hectic and crazy",
        "I feel angry about the workload", "exams and deadlines are crushing me",
        "everything crashed under sudden pressure", "reports kept piling up at once",
        "I feel mad and swamped with urgent tasks", "constant overload is draining me",
        "too many obligations hit all at once", "I feel burnt out and pressured",
    ],
}


def build(seed=42, per_family=18):
    rng = random.Random(seed)
    rows = []
    for label in CORE_EMOTIONS:
        fams = list(PHRASE_FAMILIES[label])
        rng.shuffle(fams)
        split_map = [
            *[(f, "train") for f in fams[:14]],
            *[(f, "val") for f in fams[14:17]],
            *[(f, "test") for f in fams[17:20]],
        ]
        seen = set()
        for core, split_name in split_map:
            made = 0
            attempts = 0
            while made < per_family and attempts < per_family * 20:
                attempts += 1
                opener = rng.choice(OPENERS)
                ctx = rng.choice(CONTEXTS)
                closer = rng.choice(CLOSERS)
                sent = " ".join(p for p in (opener, f"{core} {ctx}", closer) if p).strip()
                if not sent.endswith("."):
                    sent += "."
                key = sent.lower()
                if key in seen:
                    continue
                seen.add(key)
                if rng.random() < 0.14:
                    alt = rng.choice([e for e in CORE_EMOTIONS if e != label])
                    sent = f"{sent} A slight hint of {alt} showed up too."
                rows.append([sent, label, split_name])
                made += 1

    rng.shuffle(rows)
    out = DATA_DIR / "text_reflections.csv"
    with out.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["text", "label", "split"])
        w.writerows(rows)
    counts = {s: sum(1 for r in rows if r[2] == s) for s in ("train", "val", "test")}
    print(f"Wrote {out} ({len(rows)} rows): {counts}")


if __name__ == "__main__":
    build()
