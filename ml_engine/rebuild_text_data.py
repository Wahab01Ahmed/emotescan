import csv
import random
from pathlib import Path

from ml_engine.features import CORE_EMOTIONS

DATA_DIR = Path(__file__).resolve().parent / "data"

OPENERS = [
    "", "", "", "Today,", "Honestly,", "Lately,", "Right now,",
    "Since morning,", "All week,", "To be fair,", "Earlier,", "This evening,",
]
CONTEXTS = [
    "", "", "at university", "with my coursework", "with my team",
    "at home", "around friends", "with my schedule",
    "this week", "after class", "about tomorrow",
]
CLOSERS = [
    "", "", "", "more than usual.", "and I noticed it quickly.",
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
        "I got great feedback on my work and feel pumped", "I had fun laughing with people close to me",
        "I feel fulfilled seeing my hard work come together", "I woke up feeling upbeat and ready to go",
        "I feel uplifted after hearing good news from family", "my confidence is high and I feel ecstatic",
        "small wins kept lifting my spirits", "I feel stoked about the weekend plans",
        "I feel genuinely joyful and appreciate where I am", "everything went smoothly and I feel delighted",
        "I feel bright, energetic, and glad to be here", "today reminded me why I enjoy what I do",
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
        "everything feels soft, tranquil, and unhurried", "I feel mindful and steady now",
        "I finished cleanly and feel relaxed", "things feel easy and calm tonight",
        "I put my phone away and feel decompressed", "I feel unbothered and comfortable taking things slowly",
        "my shoulders dropped and I feel relieved", "I had a mellow evening with zero rush",
        "my thoughts feel quiet and organized", "I feel peaceful sitting with a warm drink",
        "no pressure right now, I feel steady and centered", "I feel rested after catching up on sleep",
        "taking a walk helped me feel grounded and serene", "I feel calm about how the week is shaping up",
        "everything is under control and feels gentle", "I feel quiet satisfaction and mental clarity",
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
        # Realistic zero-lexicon factual entries (fixes OOD happy bias)
        "I did laundry, answered a few emails, and charged my laptop",
        "I cooked dinner, washed the dishes, and watched a short episode",
        "I walked to the pharmacy, picked up toothpaste, and came straight back",
        "I took notes during the lecture, packed my bag, and rode the elevator down",
        "I checked my calendar, printed two handouts, and organized my desk folder",
        "I read chapter four, made a grocery list, and set an alarm for seven",
        "I took the train downtown, dropped off a parcel, and bought bread on the way",
        "I swept the kitchen floor, watered the plants, and put the clothes away",
        "I updated the spreadsheet rows, sent the file over, and logged off at six",
        "I grabbed lunch from the cafeteria, finished a quiz form, and headed home",
        "I sat in traffic for twenty minutes, parked outside, and picked up mail",
        "I cleaned my desk surface, refilled my water bottle, and checked the weather",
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
        "I felt isolated and did not want to open anyone's messages",
        "I kept lying in bed feeling lifeless and unmotivated",
        "I feel dejected after things fell apart again",
        "my heart aches and I feel completely drained",
        "I feel teary and miss having someone to talk to",
        "I feel fatigued in a way sleep does not fix",
        "I feel disappointed in myself and quietly hopeless",
        "I lost interest in hobbies I usually care about",
        "I feel emotionally empty and detached from everyone",
        "I feel heavy-hearted and tired of forcing a smile",
        "I feel discouraged watching everyone else move forward",
        "everything feels muted, lonely, and hard to carry",
    ],
    "anxious": [
        "I feel anxious and keep overthinking", "my chest feels tight and nervous",
        "I am worried something will go wrong", "I feel restless, jittery, and uneasy",
        "I am afraid of forgetting something", "I feel tense anticipating problems",
        "I feel uncertain and full of doubt", "I am not calm, I feel on edge",
        "my thoughts are racing and shaky", "I dread what might happen next",
        "I feel insecure and apprehensive", "I am scared of failing and panicky",
        "I am barely relaxed and second-guessing", "a lingering fear sits in my mind",
        "I feel shaky about upcoming outcomes", "uncertainty keeps making me nervous",
        "my heart feels tight with worry", "I feel paranoid and hesitant",
        "my mind jumps between anxious thoughts", "I am uneasy and restless tonight",
        "I have butterflies and feel antsy about the announcement",
        "my thoughts keep spiraling over worst-case scenarios",
        "I feel panicked whenever I check my notifications",
        "I am fixating on every small mistake I could make",
        "I feel a sense of foreboding I cannot explain",
        "my hands feel shaky and my breathing feels tight",
        "I keep double-checking everything out of nervous dread",
        "I feel uneasy because I cannot predict what happens next",
        "I feel tense and jittery ahead of tomorrow's meeting",
        "doubt keeps looping in my head nonstop",
        "I feel insecure and nervous about being judged",
        "I feel restless and unable to settle my mind",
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
        "I am completely frazzled trying to beat the clock",
        "I feel underwater with assignments piling up nonstop",
        "I am agitated and crunching hard to finish before midnight",
        "I feel slammed by back-to-back tasks and zero margin",
        "every minute feels rushed and chaotic right now",
        "I am stretched to the limit by constant pressure",
        "I got frustrated and snapped because nothing would go right",
        "this hectic schedule is wearing me down fast",
        "I feel pressured on all sides with no time to catch up",
        "the urgent backlog is making me irritable and tense",
        "I feel crushed by exams, labs, and group deliverables",
        "my workload exploded and I feel totally overwhelmed",
    ],
}


def build(seed=42, per_family=16):
    rng = random.Random(seed)
    rows = []
    for label in CORE_EMOTIONS:
        fams = list(PHRASE_FAMILIES[label])
        rng.shuffle(fams)
        # Keep factual zero-lexicon neutral lines distributed across train/val/test
        split_map = [
            *[(f, "train") for f in fams[:22]],
            *[(f, "val") for f in fams[22:27]],
            *[(f, "test") for f in fams[27:32]],
        ]
        seen = set()
        for core, split_name in split_map:
            made = 0
            attempts = 0
            while made < per_family and attempts < per_family * 25:
                attempts += 1
                opener = rng.choice(OPENERS)
                ctx = rng.choice(CONTEXTS)
                closer = rng.choice(CLOSERS)
                sent = " ".join(p for p in (opener, f"{core} {ctx}".strip(), closer) if p).strip()
                if not sent.endswith("."):
                    sent += "."
                key = sent.lower()
                if key in seen:
                    continue
                seen.add(key)
                if label != "neutral" and rng.random() < 0.16:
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
