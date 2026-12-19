import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  History,
  Printer,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { EmotionBadge, ScoreBar } from "../components/EmotionBadge";
import ConfirmModal from "../components/ConfirmModal";
import { apiRequest } from "../api";
import { getEmotionMeta } from "../lib/emotions";

const EMOTION_ORDER = ["joy", "calm", "stress", "anxiety", "sadness", "anger", "neutral"];

export default function ResultPage() {
  const { responseId } = useParams();
  const navigate = useNavigate();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showExplain, setShowExplain] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest(`/api/responses/${responseId}`);
        if (active) setResult(res.result || res);
      } catch (err) {
        if (active) setError(err.message || "Could not load result.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [responseId]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiRequest(`/api/responses/${responseId}`, { method: "DELETE" });
      navigate("/history", { replace: true });
    } catch (err) {
      setError(err.message || "Could not delete submission.");
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const rawConfidence = result?.confidence_raw ?? result?.confidence;
  const confidencePct =
    rawConfidence != null
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              Number(rawConfidence) <= 1
                ? Number(rawConfidence) * 100
                : Number(rawConfidence)
            )
          )
        )
      : null;

  const dominant = String(
    result?.dominant_emotion || result?.emotion_label || "neutral"
  ).toLowerCase();
  const meta = getEmotionMeta(dominant);

  const scoreCandidates = [
    result?.emotion_scores,
    result?.scores_json,
    result?.scores,
    result?.probabilities,
    result?.breakdown,
    result?.results,
  ];
  const rawScores =
    scoreCandidates.find(
      (obj) => obj && typeof obj === "object" && !Array.isArray(obj) && Object.keys(obj).length > 0
    ) || {};

  const ALIASES = {
    joy: "joy",
    happy: "joy",
    happiness: "joy",
    calm: "calm",
    relaxed: "calm",
    stress: "stress",
    stressed: "stress",
    burnout: "stress",
    anxiety: "anxiety",
    anxious: "anxiety",
    worry: "anxiety",
    sadness: "sadness",
    sad: "sadness",
    anger: "anger",
    angry: "anger",
    neutral: "neutral",
  };

  const normalized = {};
  for (const [k, v] of Object.entries(rawScores)) {
    const key = ALIASES[String(k).trim().toLowerCase()] || String(k).trim().toLowerCase();
    const num = Number(v);
    if (!Number.isNaN(num)) {
      const unitScore = num > 1 ? num / 100 : num;
      normalized[key] = Math.max(normalized[key] || 0, Math.max(0, Math.min(1, unitScore)));
    }
  }

  const orderIndex = (label) => {
    const idx = EMOTION_ORDER.indexOf(label);
    return idx === -1 ? EMOTION_ORDER.length : idx;
  };

  const hasScores = Object.values(normalized).some((v) => v > 0);
  const sortedScores = hasScores
    ? Object.entries(normalized).sort((a, b) => {
        const diff = b[1] - a[1];
        if (Math.abs(diff) > 1e-6) return diff;
        return orderIndex(a[0]) - orderIndex(b[0]);
      })
    : EMOTION_ORDER.map((label) => [
        label,
        label === dominant && confidencePct != null ? confidencePct / 100 : 0,
      ]);

  const [topLabel, topScore = 0] = sortedScores[0] || [dominant, 0];
  const [runnerUpLabel, runnerUpScore = 0] = sortedScores[1] || [null, 0];
  const scoreGap = Math.max(0, topScore - runnerUpScore);
  const isNearTie = hasScores && runnerUpLabel != null && scoreGap <= 0.03;

  const explanations = result?.explanations || result?.signals || [];

  return (
    <AppShell
      title="Check-in result"
      subtitle={result?.questionnaire_title || "Local ML breakdown"}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-surface py-2 px-3.5 text-xs"
          >
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Print</span>
          </button>
          {result && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="btn-surface py-2 px-3 text-xs text-coral hover:border-coral"
              aria-label="Delete submission"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="card-tactile h-44 animate-pulse bg-sand/70" />
          <div className="card-tactile h-64 animate-pulse bg-sand/70" />
        </div>
      ) : error && !result ? (
        <div className="mx-auto max-w-3xl card-tactile border-coral/50 bg-coral-soft p-6 text-sm font-bold text-[#A62E14]">
          {error}
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Hero Reveal Card */}
          <section className="card-tactile p-6 sm:p-8 shadow-card">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-coral-soft px-3 py-1 font-display text-xs font-semibold text-coral">
                  <Sparkles className="h-3.5 w-3.5" />
                  +25 XP logged
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-3xl font-bold text-ink">{meta.label}</h2>
                  <EmotionBadge label={dominant} size="md" />
                  {isNearTie && (
                    <span className="rounded-full border border-amberbrand/50 bg-amberbrand-soft px-2.5 py-0.5 text-[11px] font-bold text-[#7c4a00] dark:text-[#ffd985]">
                      Split signal ({(scoreGap * 100).toFixed(1)}% gap)
                    </span>
                  )}
                </div>
                {isNearTie && runnerUpLabel && (
                  <p className="text-xs font-semibold text-[#7A6F64] dark:text-[#c5b9ac]">
                    Close tie between {getEmotionMeta(topLabel).label} and {getEmotionMeta(runnerUpLabel).label} — treat {meta.label} as a slight lean rather than a hard lock.
                  </p>
                )}
                <p className="text-xs font-bold text-[#7A6F64]">
                  {result?.created_at || result?.date || "Saved locally"}
                  {result?.questionnaire_id ? ` · Deck #${result.questionnaire_id}` : ""}
                </p>
              </div>

              {confidencePct != null && (
                <div className="rounded-2xl border-2 border-line bg-sand px-5 py-3.5 text-left sm:text-right shrink-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#7A6F64]">
                    Signal clarity
                  </p>
                  <p className="font-display text-3xl font-bold text-ink">{confidencePct}%</p>
                </div>
              )}
            </div>

            {result?.summary && (
              <p className="mt-5 rounded-2xl border-2 border-line bg-cream px-4 py-3.5 text-sm font-semibold text-ink leading-relaxed">
                {result.summary}
              </p>
            )}
          </section>

          {/* Probability Bars */}
          <section className="card-tactile p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-ink">Emotion distribution</h3>
              <span className="text-xs font-bold text-[#7A6F64]">hybrid-ml-v2</span>
            </div>
            <div className="space-y-3.5">
              {sortedScores.map(([label, score]) => (
                <ScoreBar
                  key={label}
                  label={label}
                  score={score}
                  isDominant={label === dominant}
                />
              ))}
            </div>
          </section>

          {/* Collapsible Explainability */}
          <section className="card-tactile overflow-hidden">
            <button
              type="button"
              onClick={() => setShowExplain((v) => !v)}
              className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-sand/60 transition-colors"
            >
              <span className="font-display text-base font-bold text-ink">
                Why I guessed this
              </span>
              {showExplain ? (
                <ChevronUp className="h-5 w-5 text-[#7A6F64]" />
              ) : (
                <ChevronDown className="h-5 w-5 text-[#7A6F64]" />
              )}
            </button>
            {showExplain && (
              <div className="border-t-2 border-line px-6 py-4 space-y-2.5 bg-cream/60">
                {Array.isArray(explanations) && explanations.length > 0 ? (
                  explanations.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs font-semibold text-ink"
                    >
                      {typeof item === "string"
                        ? item
                        : item.reason || item.text || JSON.stringify(item)}
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-semibold text-[#7A6F64]">
                    Computed from your Likert scales, multiple-choice picks, and text cues without leaving your machine.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Non-Clinical Disclaimer + Actions */}
          <div className="rounded-2xl border-2 border-amberbrand/40 bg-amberbrand-soft px-4 py-3 flex items-start gap-2.5 text-xs font-bold text-[#6E5624]">
            <ShieldAlert className="h-4 w-4 text-amberbrand-dark shrink-0 mt-0.5" />
            <span>
              Self-reflection tool only — not a medical or clinical diagnosis. If you&apos;re feeling overwhelmed, talk with someone you trust.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/dashboard" className="btn-surface py-2.5 px-4 text-xs sm:text-sm">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link to="/history" className="btn-sky py-2.5 px-4 text-xs sm:text-sm">
                <History className="h-4 w-4" />
                View Trends
              </Link>
              <Link to="/questionnaires" className="btn-coral py-2.5 px-4 text-xs sm:text-sm">
                <ClipboardList className="h-4 w-4" />
                Another check-in
              </Link>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteOpen}
        title="Delete submission?"
        message="This permanently removes this check-in analysis from your local history."
        confirmLabel="Delete"
        loading={deleting}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}
