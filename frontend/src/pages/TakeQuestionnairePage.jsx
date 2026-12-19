import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Loader2,
  Send,
  ShieldCheck,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { useToast } from "../components/ToastContext";
import { apiRequest } from "../api";
import { getCategoryLabel } from "../lib/emotions";

function isAnswered(question, answer) {
  if (!answer) return false;
  if (question.question_type === "likert") {
    return answer.numeric_value !== undefined && answer.numeric_value !== null && answer.numeric_value !== "";
  }
  return Boolean(String(answer.answer_text || "").trim());
}

export default function TakeQuestionnairePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [questionnaire, setQuestionnaire] = useState(null);
  const [answers, setAnswers] = useState({});
  const [missingIds, setMissingIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest(`/api/questionnaires/${id}`)
      .then((data) => {
        if (active) setQuestionnaire(data.questionnaire);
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
  }, [id]);

  const questions = questionnaire?.questions || [];

  const progress = useMemo(() => {
    if (!questions.length) return { done: 0, total: 0, pct: 0 };
    const done = questions.filter((q) => isAnswered(q, answers[q.question_id])).length;
    return { done, total: questions.length, pct: Math.round((done / questions.length) * 100) };
  }, [questions, answers]);

  const setAnswer = (questionId, patch) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { question_id: questionId, ...(prev[questionId] || {}), ...patch },
    }));
    setMissingIds((prev) => {
      if (!prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.delete(questionId);
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!questionnaire) return;

    const missing = questions
      .filter((q) => q.is_required && !isAnswered(q, answers[q.question_id]))
      .map((q) => q.question_id);

    if (missing.length) {
      setMissingIds(new Set(missing));
      setError(`Please answer all required questions (${missing.length} remaining).`);
      const el = document.getElementById(`question-card-${missing[0]}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const payloadAnswers = questions
      .filter((q) => isAnswered(q, answers[q.question_id]))
      .map((q) => {
        const entry = answers[q.question_id];
        if (q.question_type === "likert") {
          return { question_id: q.question_id, numeric_value: Number(entry.numeric_value) };
        }
        return { question_id: q.question_id, answer_text: String(entry.answer_text).trim() };
      });

    if (!payloadAnswers.length) {
      setError("Please answer at least one question before submitting.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const data = await apiRequest(`/api/questionnaires/${id}/responses`, {
        method: "POST",
        body: JSON.stringify({ answers: payloadAnswers }),
      });
      showToast("Response analyzed and saved.", "success");
      navigate(`/results/${data.result.response_id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title={questionnaire?.title || "Check-In"}
      subtitle={
        questionnaire
          ? `${questionnaire.is_template ? "Template" : getCategoryLabel(questionnaire.category)} · ${
              questions.length
            } questions`
          : "Loading questionnaire..."
      }
      actions={
        <Link
          to="/questionnaires"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
      }
    >
      {loading ? (
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
          <div className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
          <div className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
        </div>
      ) : !questionnaire ? (
        <div className="max-w-2xl mx-auto rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
          {error || "Questionnaire not found."}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-5 pb-16">
          {/* Progress header */}
          <div className="sticky top-16 z-10 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md p-4 shadow-soft">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-700">
                Progress: {progress.done} of {progress.total} answered
              </span>
              <span className="font-bold text-indigo-600 tabular-nums">{progress.pct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-400 transition-all duration-300"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
          </div>

          {questionnaire.description && (
            <p className="text-sm text-slate-600 px-1 leading-relaxed">
              {questionnaire.description}
            </p>
          )}

          {questionnaire.status !== "active" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                This questionnaire is currently <strong>{questionnaire.status}</strong>. Publish it before submitting responses.
              </span>
              {questionnaire.can_edit && (
                <Link
                  to={`/questionnaires/${questionnaire.questionnaire_id}/edit`}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                >
                  <Edit3 className="h-3 w-3" />
                  Edit & Publish
                </Link>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {questions.map((q, idx) => {
            const opts = q.options_json && typeof q.options_json === "object" ? q.options_json : {};
            const isMissing = missingIds.has(q.question_id);
            const current = answers[q.question_id];

            const minVal = Number.isFinite(Number(opts.min)) ? Number(opts.min) : 1;
            const maxVal = Number.isFinite(Number(opts.max)) ? Number(opts.max) : 5;
            const labels =
              Array.isArray(opts.labels) && opts.labels.length === 2
                ? opts.labels
                : ["Low", "High"];
            const scaleValues = [];
            for (let v = minVal; v <= maxVal; v += 1) scaleValues.push(v);

            const choices = Array.isArray(opts.choices) ? opts.choices : [];
            const maxLen = Number.isFinite(Number(opts.max_length)) ? Number(opts.max_length) : 1000;
            const textVal = String(current?.answer_text || "");

            return (
              <section
                id={`question-card-${q.question_id}`}
                key={q.question_id}
                className={`rounded-2xl border bg-white p-5 sm:p-6 shadow-soft transition ${
                  isMissing ? "border-rose-400 ring-2 ring-rose-100" : "border-slate-200/90"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700 tabular-nums mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="flex-1">
                    <h2 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                      {q.question_text}
                      {q.is_required ? (
                        <span className="text-rose-500 ml-1" title="Required">*</span>
                      ) : (
                        <span className="ml-2 text-xs font-normal text-slate-400">(optional)</span>
                      )}
                    </h2>

                    {isMissing && (
                      <p className="mt-1 text-xs font-medium text-rose-600">
                        This question is required.
                      </p>
                    )}

                    {/* Likert */}
                    {q.question_type === "likert" && (
                      <div className="mt-4">
                        <div className="grid grid-cols-5 sm:flex sm:flex-wrap gap-2">
                          {scaleValues.map((val) => {
                            const selected = Number(current?.numeric_value) === val && current?.numeric_value !== undefined;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() => setAnswer(q.question_id, { numeric_value: val })}
                                className={`h-12 min-w-[3rem] px-3 rounded-xl border text-sm font-bold tabular-nums transition ${
                                  selected
                                    ? "border-indigo-600 bg-indigo-600 text-white shadow-sm scale-[1.03]"
                                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60"
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-slate-400">
                          <span>{labels[0]}</span>
                          <span>{labels[1]}</span>
                        </div>
                      </div>
                    )}

                    {/* MCQ */}
                    {q.question_type === "mcq" && (
                      <div className="mt-4 space-y-2.5">
                        {choices.map((c, cIdx) => {
                          const lbl = String(c.label || "");
                          const selected = current?.answer_text === lbl;
                          return (
                            <button
                              key={cIdx}
                              type="button"
                              onClick={() => setAnswer(q.question_id, { answer_text: lbl })}
                              className={`w-full flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                                selected
                                  ? "border-indigo-600 bg-indigo-50/80 text-indigo-900 ring-1 ring-indigo-600"
                                  : "border-slate-200 bg-slate-50/60 text-slate-700 hover:border-indigo-300 hover:bg-white"
                              }`}
                            >
                              <span>{lbl}</span>
                              {selected && <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Open text */}
                    {q.question_type === "text" && (
                      <div className="mt-4">
                        <textarea
                          rows={3}
                          maxLength={maxLen}
                          placeholder={opts.placeholder || "Write freely about how you feel..."}
                          value={textVal}
                          onChange={(e) => setAnswer(q.question_id, { answer_text: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                        />
                        <div className="mt-1 flex justify-end text-[11px] text-slate-400 tabular-nums">
                          {textVal.length} / {maxLen}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          })}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
              Saved atomically and analyzed locally. Never shared with third parties.
            </div>
            <button
              type="submit"
              disabled={submitting || questionnaire.status !== "active"}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing emotions...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Submit & Analyze
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </AppShell>
  );
}
