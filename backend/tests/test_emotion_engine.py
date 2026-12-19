from types import SimpleNamespace

from app.services.emotion_service import (
    CORE_EMOTIONS,
    HybridMLAnalyzer,
    StructuredWeightedAnalyzer,
)


def _q(qid, qtype, opts=None, text="Prompt"):
    return SimpleNamespace(
        question_id=qid,
        question_text=text,
        question_type=qtype,
        options_json=opts or {},
    )


def test_structured_analyzer_no_signal_returns_uncertain():
    analyzer = StructuredWeightedAnalyzer()
    res = analyzer.analyze(
        [_q(1, "text")],
        [{"question_id": 1, "numeric_value": None, "answer_text": "Attended two lectures and bought bread."}],
    )
    assert res["dominant_label"] == "uncertain"
    assert res["meta"]["low_confidence_reason"] == "no_strong_signal"


def test_structured_analyzer_below_cutoff_and_ambiguous_margin():
    analyzer = StructuredWeightedAnalyzer(confidence_cutoff=0.35, margin_cutoff=0.05)

    # Equal 3-way split -> 0.3333 < 0.35 cutoff
    low_res = analyzer.analyze(
        [
            _q(1, "likert", {"min": 1, "max": 5, "emotion_tag": "happy", "weight": 1.0}),
            _q(2, "likert", {"min": 1, "max": 5, "emotion_tag": "sad", "weight": 1.0}),
            _q(3, "likert", {"min": 1, "max": 5, "emotion_tag": "anxious", "weight": 1.0}),
        ],
        [
            {"question_id": 1, "numeric_value": 5, "answer_text": None},
            {"question_id": 2, "numeric_value": 5, "answer_text": None},
            {"question_id": 3, "numeric_value": 5, "answer_text": None},
        ],
    )
    assert low_res["dominant_label"] == "uncertain"
    assert low_res["meta"]["low_confidence_reason"] == "below_confidence_cutoff"

    # Tied top-2 below 0.50 (1.0 / 2.6 = 0.3846) -> ambiguous_mixed_signals
    amb_res = analyzer.analyze(
        [
            _q(1, "likert", {"min": 1, "max": 5, "emotion_tag": "happy", "weight": 1.0}),
            _q(2, "likert", {"min": 1, "max": 5, "emotion_tag": "sad", "weight": 1.0}),
            _q(3, "likert", {"min": 1, "max": 5, "emotion_tag": "calm", "weight": 0.6}),
        ],
        [
            {"question_id": 1, "numeric_value": 5, "answer_text": None},
            {"question_id": 2, "numeric_value": 5, "answer_text": None},
            {"question_id": 3, "numeric_value": 5, "answer_text": None},
        ],
    )
    assert amb_res["dominant_label"] == "uncertain"
    assert amb_res["meta"]["low_confidence_reason"] == "ambiguous_mixed_signals"


def test_reverse_scored_likert_and_negation_parity():
    analyzer = StructuredWeightedAnalyzer()

    # Reverse-scored calm at max (5/5) should score opposite emotion (stressed)
    rev = analyzer.analyze(
        [_q(1, "likert", {"min": 1, "max": 5, "emotion_tag": "calm", "reverse_scored": True, "weight": 1.5})],
        [{"question_id": 1, "numeric_value": 5, "answer_text": None}],
    )
    assert rev["dominant_label"] == "stressed"

    # Negation contractions & neutral ("okay") flip parity with ml_engine/features.py
    cases = [
        ("I am not okay today.", "sad"),
        ("I didn't feel happy at all.", "sad"),
        ("I wasn't stressed tonight.", "calm"),
        ("I can't feel relaxed lately.", "stressed"),
    ]
    for text, expected in cases:
        out = analyzer.analyze(
            [_q(2, "text")],
            [{"question_id": 2, "numeric_value": None, "answer_text": text}],
        )
        assert out["dominant_label"] == expected, f"{text!r} -> {out['dominant_label']}"


def test_hybrid_ml_fusion_modes_and_missing_artifacts_fallback(tmp_path):
    analyzer = HybridMLAnalyzer()
    assert analyzer.ml_ready is True

    # Text-only mode -> structured weight 0.0, text weight 1.0
    txt_only = analyzer.analyze(
        [_q(1, "text")],
        [{"question_id": 1, "numeric_value": None, "answer_text": "I am completely overwhelmed by deadlines."}],
    )
    assert txt_only["meta"]["fusion_weights"] == {"structured": 0.0, "text": 1.0}
    assert txt_only["dominant_label"] == "stressed"

    # Structured-only mode -> structured weight 1.0, text weight 0.0
    struct_only = analyzer.analyze(
        [_q(2, "likert", {"min": 1, "max": 5, "emotion_tag": "calm", "weight": 1.5})],
        [{"question_id": 2, "numeric_value": 5, "answer_text": None}],
    )
    assert struct_only["meta"]["fusion_weights"] == {"structured": 1.0, "text": 0.0}
    assert set(struct_only["scores"].keys()) == set(CORE_EMOTIONS)

    # Missing artifacts gracefully falls back to StructuredWeightedAnalyzer
    fallback = HybridMLAnalyzer(artifacts_dir=tmp_path / "missing_artifacts")
    assert fallback.ml_ready is False
    fb_out = fallback.analyze(
        [_q(3, "likert", {"min": 1, "max": 5, "emotion_tag": "happy", "weight": 1.5})],
        [{"question_id": 3, "numeric_value": 5, "answer_text": None}],
    )
    assert fb_out["dominant_label"] == "happy"
    assert fb_out["model_version"] == fallback.model_version
