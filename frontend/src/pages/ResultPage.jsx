import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Brain,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Info,
  ListChecks,
  MessageSquareText,
  Printer,
  RotateCcw,
  Sliders,
  Trash2,
} from "lucide-react";
import AppShell from "../components/AppShell";
import ConfirmModal from "../components/ConfirmModal";
import { EmotionBadge, RadialConfidence, ScoreBar } from "../components/EmotionBadge";
import { useToast } from "../components/ToastContext";
import { apiRequest } from "../api";
import { CORE_EMOTIONS, formatDateTime, getEmotionMeta } from "../lib/emotions";

const LOW_CONF_TEXT = {
  below_confidence_cutoff:
    "The strongest emotion score fell below the 35% confidence cutoff, so EmoteScan marked this check-in Uncertain rather than over-claiming.",
  ambiguous_mixed_signals:
    "Two or more emotions scored very close together (within the margin cutoff), indicating a mixed emotional state.",
  no_strong_signal:
    "None of the answers carried enough weighted emotional signal to assign a reliable primary label.",
};

export default function ResultPage() {
  const { responseId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAnswers, setShowAnswers] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest(`/api/responses/${responseId}`)
      .then((data) => {
        if (active) setResult(data.result);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [responseId]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiRequest(`/api/responses/${responseId}`, { method: "DELETE" });
      showToast("Response deleted.", "success");
      navigate("/history", { replace: true });
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setDeleting(false);
      setConfirmOpen(false);
    }
  };

  const dominantMeta = getEmotionMeta(result?.dominant_emotion);
  const meta = result?.analysis_meta || {};
  const contributions = meta.contributions || [];
  const secondary = meta.secondary_emotions || [];
  const breakdown = meta.source_breakdown || {};
  const likertCount = Number(breakdown.likert || 0);
  const mcqCount = Number(breakdown.mcq || 0);
  const textCount = Number(breakdown.text || 0);
  const totalSources = Math.max(1, likertCount + mcqCount + textCount);

  const fusionWeights = meta.fusion_weights || null;
  const structPct =
    fusionWeights?.structured != null ? Math.round(Number(fusionWeights.structured) * 100) : null;
  const textPct =
    fusionWeights?.text != null ? Math.round(Number(fusionWeights.text) * 100) : null;

  const rankedScores = CORE_EMOTIONS.map((label) => ({
    label,
    score: Number(result?.scores?.[label] || 0),
  })).sort((a, b) => b.score - a.score);

  return (
    <AppShell
      title="Analysis Report"
      subtitle={
        result
          ? `${result.questionnaire_title} · ${formatDateTime(result.submitted_at)}`
          : "Loading report..."
      }
      actions={
        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Print</span>
          </button>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            History
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-4">
          <div className="h-52 rounded-2xl bg-slate-200/70 animate-pulse" />
          <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />
        </div>
      ) : error || !result ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 flex items-center gap-3 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error || "Report not found."}</span>
        </div>
      ) : (
        <div className="space-y-6 pb-12">
          {/* Hero Summary */}
          <section
            className={`rounded-2xl border bg-gradient-to-br p-6 sm:p-8 shadow-card print:shadow-none flex flex-col md:flex-row items-center md:items-start justify-between gap-8 ${dominantMeta.surface}`}
          >
            <div className="space-y-4 text-center md:text-left max-w-2xl">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-mono font-semibold text-slate-700 ring-1 ring-slate-200/90 shadow-sm">
                  <Cpu className="h-3 w-3 text-indigo-600" />
                  {result.model_version || "hybrid-ml-v2"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200/90 shadow-sm tabular-nums">
                  <Clock className="h-3 w-3 text-teal-600" />
                  {result.inference_ms != null ? `${result.inference_ms} ms` : "—"}
                </span>
                <span className="inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/90">
                  {result.is_custom ? "Custom Questionnaire" : "System Template"}
                </span>
                {structPct != null && textPct != null && (
                  <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80">
                    Fusion: {structPct}% Struct · {textPct}% Text
                  </span>
                )}
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                  Detected Primary State
                </p>
                <div className="mt-1.5 flex items-center justify-center md:justify-start gap-3 flex-wrap">
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                    {dominantMeta.label}
                  </h2>
                  <EmotionBadge label={result.dominant_emotion} size="md" />
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {meta.insight || dominantMeta.description}
              </p>

              {result.dominant_emotion === "uncertain" && meta.low_confidence_reason && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/90 px-3.5 py-2.5 text-xs text-violet-800">
                  {LOW_CONF_TEXT[meta.low_confidence_reason] || meta.low_confidence_reason}
                </div>
              )}

              {secondary.length > 0 && (
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-slate-600">
                  <span className="font-semibold">Secondary signals:</span>
                  {secondary.map((s) => (
                    <span
                      key={s.label}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-semibold ring-1 ring-slate-200"
                    >
                      {getEmotionMeta(s.label).label} ({Math.round(s.score * 100)}%)
                    </span>
                  ))}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-2.5 print:hidden">
                <Link
                  to={`/questionnaires/${result.questionnaire_id}/take`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Take again
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete result
                </button>
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-center">
              <RadialConfidence
                percentage={result.confidence || 0}
                label={result.dominant_emotion}
                size={168}
              />
            </div>
          </section>

          {/* Scores & Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft print:shadow-none space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-base font-bold text-slate-900">Full Emotion Distribution</h3>
                </div>
                <span className="text-[11px] font-medium text-slate-400">Ranked probability</span>
              </div>
              <div className="space-y-4 pt-1">
                {rankedScores.map((item) => (
                  <ScoreBar
                    key={item.label}
                    label={item.label}
                    score={item.score}
                    isDominant={item.label === result.dominant_emotion}
                  />
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft print:shadow-none space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Signal Sources</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mix of {likertCount + mcqCount + textCount} submitted question(s) feeding the engine
                  </p>
                </div>

                {/* Proportional Mix Strip */}
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 flex">
                  {likertCount > 0 && (
                    <div
                      className="bg-indigo-500 transition-all"
                      style={{ width: `${(likertCount / totalSources) * 100}%` }}
                      title={`Likert: ${likertCount}`}
                    />
                  )}
                  {mcqCount > 0 && (
                    <div
                      className="bg-teal-500 transition-all"
                      style={{ width: `${(mcqCount / totalSources) * 100}%` }}
                      title={`MCQ: ${mcqCount}`}
                    />
                  )}
                  {textCount > 0 && (
                    <div
                      className="bg-amber-500 transition-all"
                      style={{ width: `${(textCount / totalSources) * 100}%` }}
                      title={`Text: ${textCount}`}
                    />
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 text-center">
                    <Sliders className="h-4 w-4 text-indigo-600 mx-auto" />
                    <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                      {likertCount}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">Likert</p>
                  </div>
                  <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3 text-center">
                    <ListChecks className="h-4 w-4 text-teal-600 mx-auto" />
                    <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                      {mcqCount}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">MCQ</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3 text-center">
                    <MessageSquareText className="h-4 w-4 text-amber-600 mx-auto" />
                    <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                      {textCount}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">Text</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs text-slate-600 leading-relaxed flex items-start gap-2.5 mt-4">
                <Info className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  {meta.disclaimer ||
                    "EmoteScan provides self-reflection feedback only and is not a clinical or medical diagnostic tool."}
                </span>
              </div>
            </section>
          </div>

          {/* Explainable Contribution Trace */}
          {contributions.length > 0 && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft print:shadow-none space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Per-Question Explainability Trace
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Exact weighted signal contributed by each answer you submitted
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                {contributions.map((c, idx) => {
                  const sigEntries = Object.entries(c.signals || {}).sort((a, b) => b[1] - a[1]);
                  return (
                    <div key={`${c.question_id}_${idx}`} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 max-w-2xl">
                          {idx + 1}. {c.question_text}
                        </p>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                          {c.question_type}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Answer: <span className="font-semibold text-slate-800">{c.answer_display}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {sigEntries.length ? (
                          sigEntries.map(([em, val]) => (
                            <span
                              key={em}
                              className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200"
                            >
                              {getEmotionMeta(em).label}: +{Number(val).toFixed(2)}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">No strong lexicon signal</span>
                        )}
                      </div>
                      {Array.isArray(c.matched_terms) && c.matched_terms.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[11px] text-slate-400">Matched tokens:</span>
                          {c.matched_terms.map((term, tIdx) => (
                            <span
                              key={tIdx}
                              className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] text-indigo-700"
                            >
                              {term}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Collapsible Raw Answers */}
          <section className="rounded-2xl border border-slate-200/90 bg-white shadow-soft overflow-hidden print:hidden">
            <button
              type="button"
              onClick={() => setShowAnswers((v) => !v)}
              className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-slate-50 transition"
            >
              <span className="text-sm font-bold text-slate-900">
                Submitted Answers Snapshot ({result.answers?.length || 0})
              </span>
              {showAnswers ? (
                <ChevronUp className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              )}
            </button>

            {showAnswers && (
              <div className="border-t border-slate-100 px-6 py-4 divide-y divide-slate-100">
                {(result.answers || []).map((ans, idx) => (
                  <div key={ans.question_id} className="py-3">
                    <p className="text-xs font-semibold text-slate-500">
                      Q{idx + 1}: {ans.question_text}
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {ans.numeric_value !== null && ans.numeric_value !== undefined
                        ? ans.numeric_value
                        : ans.answer_text || "—"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Delete analysis result?"
        message="This permanently removes this submission, its answers, and the computed emotion breakdown."
        confirmLabel="Delete result"
        loading={deleting}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}
