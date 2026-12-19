import math
import re

CORE_EMOTIONS = ("happy", "calm", "neutral", "sad", "anxious", "stressed")

FEATURE_NAMES = [
    "raw_happy",
    "raw_calm",
    "raw_neutral",
    "raw_sad",
    "raw_anxious",
    "raw_stressed",
    "share_happy",
    "share_calm",
    "share_neutral",
    "share_sad",
    "share_anxious",
    "share_stressed",
    "signal_total",
    "top_margin",
    "entropy",
    "valence",
    "arousal",
    "modality_ratio_text",
]

NEGATION_WORDS = {
    "not", "no", "never", "hardly", "barely", "neither", "nor",
    "dont", "don't", "isnt", "isn't", "wasnt", "wasn't",
    "werent", "weren't", "cant", "can't", "won't", "wont", "without",
    "didnt", "didn't", "doesnt", "doesn't", "havent", "haven't",
    "hadnt", "hadn't", "couldnt", "couldn't", "shouldnt", "shouldn't",
    "wouldnt", "wouldn't", "aint", "ain't",
}

TOKEN_PATTERN = re.compile(r"[a-z']+")


def negation_preprocess(text: str) -> str:
    """Marks tokens inside a 2-word negation window as `not_<token>` so
    TF-IDF distinguishes 'calm' from 'not_calm' cleanly.
    """
    tokens = TOKEN_PATTERN.findall(str(text or "").lower())
    out = []
    neg_countdown = 0
    for tok in tokens:
        clean = tok.replace("'", "")
        if not clean:
            continue
        if tok in NEGATION_WORDS or clean in NEGATION_WORDS:
            out.append(clean)
            neg_countdown = 2
        elif neg_countdown > 0:
            out.append(f"not_{clean}")
            neg_countdown -= 1
        else:
            out.append(clean)
    return " ".join(out)


def build_feature_vector(raw_scores: dict, text_count: int = 0, total_answers: int = 1) -> list:
    """Builds the exact 18-feature ordered vector consumed by the structured ML model.
    Normalizes raw scores by answered question count so 3-question and 15-question
    surveys stay on the same feature scale.
    """
    scale = float(max(1, int(total_answers)))
    raws = [max(0.0, float(raw_scores.get(em, 0.0))) / scale for em in CORE_EMOTIONS]
    total = sum(raws)
    if total > 1e-9:
        shares = [v / total for v in raws]
    else:
        shares = [1.0 / len(CORE_EMOTIONS)] * len(CORE_EMOTIONS)

    sorted_shares = sorted(shares, reverse=True)
    top_margin = sorted_shares[0] - (sorted_shares[1] if len(sorted_shares) > 1 else 0.0)

    max_entropy = math.log(len(CORE_EMOTIONS))
    entropy = -sum(p * math.log(p) for p in shares if p > 1e-12) / max_entropy

    s = dict(zip(CORE_EMOTIONS, shares))
    valence = (s["happy"] + s["calm"]) - (s["sad"] + s["anxious"] + s["stressed"])
    arousal = (s["happy"] + s["anxious"] + s["stressed"]) - (s["calm"] + s["sad"])
    modality_ratio_text = float(text_count) / scale

    return [
        *[round(v, 5) for v in raws],
        *[round(v, 5) for v in shares],
        round(total, 5),
        round(top_margin, 5),
        round(entropy, 5),
        round(valence, 5),
        round(arousal, 5),
        round(modality_ratio_text, 5),
    ]


AFFECT_LEXICON = {
    "happy": {
        "happy", "joy", "joyful", "excited", "proud", "grateful", "thankful",
        "optimistic", "cheerful", "delighted", "thrilled", "glad", "wonderful",
        "positive", "hopeful", "smiling", "smile", "energetic", "energized",
        "motivated", "rewarding", "accomplished", "celebrate", "cheering",
        "nailed", "won", "great", "awesome", "fantastic", "bright", "upbeat",
        "elated", "pleased", "boosted", "thriving", "fulfilled", "uplifted",
        "celebrating", "pumped", "stoked", "ecstatic",
    },
    "calm": {
        "calm", "peaceful", "relaxed", "relax", "steady", "grounded", "clear",
        "balanced", "composed", "rested", "refreshed", "comfortable", "serene",
        "chill", "chilled", "secure", "stable", "patient", "gentle", "quiet",
        "easy", "smooth", "alright", "fine", "settled", "unhurried", "centered",
        "soft", "relief", "relieved", "mindful", "content", "peace",
        "tranquil", "decompressed", "mellow", "unbothered",
    },
    "neutral": {
        "ordinary", "routine", "average", "typical", "standard", "normal",
        "usual", "flat", "neutral", "indifferent", "autopilot", "regular",
        "moderate", "predictable", "unchanged", "meh", "unremarkable",
        "nothing", "okay", "ok", "basic", "same", "casual", "plain", "coasting",
        "uneventful", "mundane", "baseline",
    },
    "sad": {
        "sad", "heavy", "low", "drained", "empty", "lonely", "alone",
        "disappointed", "discouraged", "down", "hopeless", "exhausted",
        "gloomy", "unmotivated", "hurt", "heartbroken", "crying", "cry",
        "tears", "numb", "disconnected", "regret", "guilt", "miserable",
        "miss", "defeated", "tired", "silent", "withdrawn", "grief",
        "blue", "dull", "broken", "hollow", "unhappy", "teary", "dejected",
        "isolated", "fatigued", "exhaustion", "lifeless", "heartache",
    },
    "anxious": {
        "anxious", "anxiety", "overthinking", "overthink", "nervous", "worried",
        "worry", "restless", "jittery", "uneasy", "afraid", "fear", "tense",
        "uncertain", "uncertainty", "doubt", "shaky", "dread", "insecure",
        "apprehensive", "scared", "panic", "panicky", "panicked", "racing",
        "edge", "sweaty", "tight", "paranoid", "hesitant", "stomach", "shaken",
        "spiraling", "antsy", "butterflies", "fixating", "foreboding",
    },
    "stressed": {
        "stressed", "stress", "overwhelmed", "overwhelming", "deadline",
        "deadlines", "pressure", "pressured", "burnt", "burnout", "frustrated",
        "rushed", "swamped", "chaotic", "unmanageable", "behind", "irritated",
        "angry", "burden", "overloaded", "overload", "snapped", "snapping",
        "buried", "hectic", "crashed", "crash", "urgent", "exams", "workload",
        "assignments", "reports", "piling", "crushed", "stretched", "mad",
        "frazzled", "agitated", "crunched", "slammed", "exhausting", "underwater",
    },
}

NEGATION_FLIP = {
    "happy": "sad",
    "calm": "anxious",
    "neutral": "sad",
    "sad": "calm",
    "anxious": "calm",
    "stressed": "calm",
}


class LexiconVectorizer:
    """Compact scikit-learn compatible transformer yielding 8 non-negative,
    negation-aware affect features so OOD sentences without emotion cues
    do not collapse into overconfident false positives.
    """

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        import numpy as np

        rows = []
        for text in X:
            tokens = TOKEN_PATTERN.findall(str(text or "").lower())
            counts = {em: 0.0 for em in CORE_EMOTIONS}
            neg_countdown = 0
            total_hits = 0.0

            for tok in tokens:
                clean = tok.replace("'", "")
                if not clean:
                    continue
                if tok in NEGATION_WORDS or clean in NEGATION_WORDS:
                    neg_countdown = 2
                    continue

                matched = [em for em, vocab in AFFECT_LEXICON.items() if clean in vocab]
                if matched:
                    if neg_countdown > 0:
                        for em in matched:
                            counts[NEGATION_FLIP[em]] += 0.7
                        total_hits += 0.7
                    else:
                        for em in matched:
                            counts[em] += 1.0
                        total_hits += 1.0
                if neg_countdown > 0:
                    neg_countdown -= 1

            scaled = [min(1.0, counts[em] / 2.0) for em in CORE_EMOTIONS]
            density = min(1.0, total_hits / max(1, len(tokens)))
            no_signal = 1.0 if total_hits == 0 else 0.0
            rows.append([*scaled, density, no_signal])

        return np.asarray(rows, dtype=np.float32)
