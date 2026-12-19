import os
import re
import time
from abc import ABC, abstractmethod

CORE_EMOTIONS = ("happy", "calm", "neutral", "sad", "anxious", "stressed")

OPPOSITE_MAP = {
    "stressed": "calm",
    "anxious": "calm",
    "sad": "calm",
    "happy": "sad",
    "calm": "stressed",
    "neutral": "neutral",
}

NEGATIONS = {
    "not", "no", "never", "dont", "don't", "isnt", "isn't",
    "wasnt", "wasn't", "cant", "can't", "hardly", "barely",
    "without", "less",
}

INTENSIFIERS = {
    "very", "extremely", "really", "super", "deeply", "totally",
    "completely", "so", "too", "incredibly", "terribly",
}

LEXICON = {
    "happy": {
        "happy", "joy", "joyful", "excited", "great", "good", "grateful",
        "thankful", "hopeful", "optimistic", "proud", "energized", "motivated",
        "cheerful", "amazing", "awesome", "wonderful", "glad", "delighted",
        "accomplished", "positive", "enjoyed", "fun", "love", "loved",
    },
    "calm": {
        "calm", "relaxed", "peaceful", "balanced", "steady", "composed",
        "comfortable", "content", "serene", "grounded", "rested", "refreshed",
        "chill", "settled", "confident", "secure", "fine", "okay", "alright",
        "manageable", "smooth", "clear", "stable",
    },
    "neutral": {
        "normal", "average", "usual", "routine", "ordinary", "meh",
        "indifferent", "nothing", "unchanged", "standard", "typical",
        "moderate", "mixed",
    },
    "sad": {
        "sad", "down", "low", "empty", "lonely", "hopeless", "drained",
        "exhausted", "tired", "depressed", "disappointed", "hurt", "grief",
        "cry", "crying", "miserable", "unhappy", "broken", "heartbroken",
        "numb", "gloomy", "loss", "miss", "missing", "regret", "guilty",
    },
    "anxious": {
        "anxious", "anxiety", "nervous", "worried", "worry", "fear", "scared",
        "afraid", "uneasy", "restless", "panic", "panicking", "uncertain",
        "dread", "tense", "jittery", "insecure", "overthinking", "paranoid",
        "apprehensive", "shaky", "doubt", "doubtful",
    },
    "stressed": {
        "stressed", "stress", "overwhelmed", "pressure", "pressured", "deadline",
        "deadlines", "burnout", "burnt", "overload", "overloaded", "hectic",
        "frustrated", "irritated", "angry", "annoyed", "swamped", "rushed",
        "behind", "workload", "exam", "exams", "assignment", "assignments",
        "struggling", "intense", "burden", "chaos", "chaotic",
    },
}

TOKEN_RE = re.compile(r"[a-z']+")

INSIGHT_MESSAGES = {
    "happy": "Your responses reflect positive momentum, optimism, and elevated energy.",
    "calm": "Your responses suggest emotional balance, steadiness, and manageable pressure.",
    "neutral": "Your responses indicate a steady baseline without strong emotional highs or lows.",
    "sad": "Your responses point toward low energy, heaviness, or emotional fatigue.",
    "anxious": "Your responses signal heightened anticipation, worry, or mental restlessness.",
    "stressed": "Your responses highlight sustained pressure, overload, or tension.",
    "uncertain": "Your responses show mixed or subtle signals below the confidence threshold.",
}


class BaseEmotionAnalyzer(ABC):
    model_version: str = "base"

    @abstractmethod
    def analyze(self, questions, validated_answers):
        raise NotImplementedError


class StructuredWeightedAnalyzer(BaseEmotionAnalyzer):
    """Transparent Phase 3 baseline implementing the NFR-11 pluggable contract.
    Phase 4 drops in HybridMLAnalyzer behind the same interface without API changes.
    """

    model_version = "weighted-lexicon-v1"

    def __init__(self, confidence_cutoff=None, margin_cutoff=0.05):
        env_cutoff = os.getenv("EMOTION_CONFIDENCE_CUTOFF", "0.35")
        try:
            self.confidence_cutoff = (
                float(confidence_cutoff) if confidence_cutoff is not None else float(env_cutoff)
            )
        except ValueError:
            self.confidence_cutoff = 0.35
        self.margin_cutoff = margin_cutoff

    def analyze(self, questions, validated_answers):
        started = time.perf_counter()
        raw_scores = {emotion: 0.0 for emotion in CORE_EMOTIONS}
        source_breakdown = {"likert": 0, "mcq": 0, "text": 0}
        contributions = []

        question_map = {q.question_id: q for q in questions}

        for item in validated_answers:
            q = question_map.get(item["question_id"])
            if not q:
                continue

            opts = q.options_json if isinstance(q.options_json, dict) else {}

            if q.question_type == "likert" and item.get("numeric_value") is not None:
                source_breakdown["likert"] += 1
                contrib = self._score_likert(q, opts, float(item["numeric_value"]), raw_scores)
                contributions.append(contrib)

            elif q.question_type == "mcq" and item.get("answer_text"):
                source_breakdown["mcq"] += 1
                contrib = self._score_mcq(q, opts, str(item["answer_text"]), raw_scores)
                contributions.append(contrib)

            elif q.question_type == "text" and item.get("answer_text"):
                source_breakdown["text"] += 1
                contrib = self._score_text(q, str(item["answer_text"]), raw_scores)
                contributions.append(contrib)

        total_signal = sum(raw_scores.values())
        if total_signal <= 1e-9:
            scores = {
                emotion: round(0.25 if emotion == "neutral" else 0.15, 4)
                for emotion in CORE_EMOTIONS
            }
            dominant_label = "uncertain"
            dominant_confidence = 0.25
            secondary_emotions = []
            low_reason = "no_strong_signal"
        else:
            scores = {
                emotion: round(raw_scores[emotion] / total_signal, 4)
                for emotion in CORE_EMOTIONS
            }
            ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
            top_label, top_score = ranked[0]
            second_score = ranked[1][1] if len(ranked) > 1 else 0.0

            if top_score < self.confidence_cutoff:
                dominant_label = "uncertain"
                dominant_confidence = top_score
                low_reason = "below_confidence_cutoff"
            elif (top_score - second_score) < self.margin_cutoff and top_score < 0.50:
                dominant_label = "uncertain"
                dominant_confidence = top_score
                low_reason = "ambiguous_mixed_signals"
            else:
                dominant_label = top_label
                dominant_confidence = top_score
                low_reason = None

            secondary_emotions = [
                {"label": label, "score": score}
                for label, score in ranked
                if score >= 0.18 and label != dominant_label
            ][:2]

        elapsed_ms = round((time.perf_counter() - started) * 1000, 3)

        return {
            "dominant_label": dominant_label,
            "dominant_confidence": round(float(dominant_confidence), 4),
            "scores": scores,
            "model_version": self.model_version,
            "inference_ms": elapsed_ms,
            "meta": {
                "model_version": self.model_version,
                "dominant_label": dominant_label,
                "confidence_cutoff": self.confidence_cutoff,
                "margin_cutoff": self.margin_cutoff,
                "low_confidence_reason": low_reason,
                "secondary_emotions": secondary_emotions,
                "source_breakdown": source_breakdown,
                "insight": INSIGHT_MESSAGES.get(dominant_label, INSIGHT_MESSAGES["uncertain"]),
                "disclaimer": (
                    "EmoteScan provides self-reflection feedback only and is not a clinical "
                    "or medical diagnostic tool."
                ),
                "contributions": contributions,
            },
        }

    def _score_likert(self, q, opts, value, raw_scores):
        min_val = float(opts.get("min", 1))
        max_val = float(opts.get("max", 5))
        span = max(max_val - min_val, 1.0)
        norm = max(0.0, min(1.0, (value - min_val) / span))
        if opts.get("reverse_scored"):
            norm = 1.0 - norm

        tag = str(opts.get("emotion_tag", "neutral")).lower()
        if tag not in CORE_EMOTIONS:
            tag = "neutral"

        try:
            weight = max(0.1, min(3.0, float(opts.get("weight", 1.0))))
        except (TypeError, ValueError):
            weight = 1.0

        applied = {}
        if tag == "neutral":
            amount = round(norm * weight, 4)
            raw_scores["neutral"] += amount
            applied["neutral"] = amount
        else:
            primary = round(norm * weight, 4)
            raw_scores[tag] += primary
            applied[tag] = primary
            opposite = OPPOSITE_MAP.get(tag, "neutral")
            counter = round((1.0 - norm) * 0.30 * weight, 4)
            if counter > 0:
                raw_scores[opposite] += counter
                applied[opposite] = round(applied.get(opposite, 0.0) + counter, 4)

        return {
            "question_id": q.question_id,
            "question_text": q.question_text,
            "question_type": "likert",
            "answer_display": f"{value:g} / {max_val:g}",
            "signals": applied,
        }

    def _score_mcq(self, q, opts, answer_text, raw_scores):
        choices = opts.get("choices", []) if isinstance(opts.get("choices"), list) else []
        matched = next(
            (c for c in choices if str(c.get("label", "")).strip() == answer_text.strip()),
            None,
        )
        applied = {}
        if matched:
            tag = str(matched.get("emotion_tag", "neutral")).lower()
            if tag not in CORE_EMOTIONS:
                tag = "neutral"
            try:
                weight = max(0.1, min(3.0, float(matched.get("weight", 1.0))))
            except (TypeError, ValueError):
                weight = 1.0
            amount = round(1.2 * weight, 4)
            raw_scores[tag] += amount
            applied[tag] = amount

        return {
            "question_id": q.question_id,
            "question_text": q.question_text,
            "question_type": "mcq",
            "answer_display": answer_text,
            "signals": applied,
        }

    def _score_text(self, q, text, raw_scores):
        tokens = TOKEN_RE.findall(text.lower())
        applied = {}
        matched_terms = []

        for idx, token in enumerate(tokens):
            window = tokens[max(0, idx - 2):idx]
            negated = any(w in NEGATIONS for w in window)
            intensified = any(w in INTENSIFIERS for w in window)
            multiplier = 1.4 if intensified else 1.0

            for emotion, words in LEXICON.items():
                if token in words:
                    target = OPPOSITE_MAP[emotion] if negated else emotion
                    applied[target] = round(applied.get(target, 0.0) + 0.55 * multiplier, 4)
                    term_note = f"{'not ' if negated else ''}{token} -> {target}"
                    if len(matched_terms) < 6:
                        matched_terms.append(term_note)
                    break

        total_text = sum(applied.values())
        cap = 1.8
        if total_text > cap:
            scale = cap / total_text
            applied = {k: round(v * scale, 4) for k, v in applied.items()}

        for emotion, amount in applied.items():
            raw_scores[emotion] += amount

        return {
            "question_id": q.question_id,
            "question_text": q.question_text,
            "question_type": "text",
            "answer_display": text[:160] + ("..." if len(text) > 160 else ""),
            "matched_terms": matched_terms,
            "signals": applied,
        }


_analyzer = StructuredWeightedAnalyzer()


def get_analyzer() -> BaseEmotionAnalyzer:
    return _analyzer


def set_analyzer(analyzer: BaseEmotionAnalyzer):
    global _analyzer
    _analyzer = analyzer


def analyze_submission(questions, validated_answers):
    return get_analyzer().analyze(questions, validated_answers)
