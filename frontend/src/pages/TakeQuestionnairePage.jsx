import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Loader2, RotateCcw, Send, ShieldCheck } from "lucide-react";
import AppShell from "../components/AppShell";
import { apiRequest } from "../api";

function isAnswered(q, entry) {
  if (!q || !entry) return false;
  if (q.question_type === "likert") {
    return entry.numeric_value !== undefined && entry.numeric_value !== null && entry.numeric_value !== "";
  }
  return String(entry.answer_text || "").trim().length > 0;
}

export default function TakeQuestionnairePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const draftKey = `emotescan_draft_${id}`;

  const [questionnaire, setQuestionnaire] = useState(null);
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState(0);
  const [draftRestored, setDraftRestored] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest(`/api/questionnaires/${id}`);
        if (!active) return;
        const qnr = res.questionnaire;
        setQuestionnaire(qnr);

        try {
          const savedRaw = localStorage.getItem(draftKey);
          if (savedRaw) {
            const saved = JSON.parse(savedRaw);
            const qCount = qnr?.questions?.length || 0;
            if (saved && typeof saved === "object" && saved.answers && typeof saved.answers === "object") {
              setAnswers(saved.answers);
              if (Number.isInteger(saved.step) && saved.step >= 0 && saved.step < qCount) {
                setStep(saved.step);
              }
              if (Object.keys(saved.answers).length > 0) {
                setDraftRestored(true);
              }
            }
          }
        } catch {
          // Ignore malformed draft storage
        }
      } catch (err) {
        if (active) setError(err.message || "Could not load check-in.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, draftKey]);

  useEffect(() => {
    if (!questionnaire || loading) return;
    if (Object.keys(answers).length === 0) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ answers, step }));
    } catch {
      // Ignore storage quota errors
    }
  }, [answers, step, questionnaire, loading, draftKey]);

  const questions = questionnaire?.questions || [];
  const currentQ = questions[step];
  const currentSection = currentQ?.options_json?.section || "";
  const answeredCount = useMemo(
    () => questions.filter((q) => isAnswered(q, answers[q.question_id])).length,
    [questions, answers]
  );
  const progress = questions.length ? (answeredCount / questions.length) * 100 : 0;

  const setAnswer = (questionId, patch) => {
    setError("");
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...(prev[questionId] || {}), ...patch },
    }));
  };

  const handleResetDraft = () => {
    setAnswers({});
    setStep(0);
    setDraftRestored(false);
    setError("");
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // Ignore
    }
  };

  const handleNext = () => {
    if (currentQ?.is_required && !isAnswered(currentQ, answers[currentQ.question_id])) {
      setError("Please answer this required question before continuing.");
      return;
    }
    setError("");
    setStep((s) => Math.min(questions.length - 1, s + 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!questionnaire || questionnaire.status !== "active") return;

    const firstMissingIdx = questions.findIndex(
      (q) => q.is_required && !isAnswered(q, answers[q.question_id])
    );
    if (firstMissingIdx !== -1) {
      setStep(firstMissingIdx);
      setError(`Question ${firstMissingIdx + 1} is required before submitting.`);
      return;
    }

    setError("");
    setSubmitting(true);

    const payloadAnswers = questions
      .map((q) => {
        const entry = answers[q.question_id];
        if (!entry) return null;
        if (q.question_type === "likert") {
          if (entry.numeric_value === undefined || entry.numeric_value === null) return null;
          return { question_id: q.question_id, numeric_value: entry.numeric_value };
        }
        const txt = (entry.answer_text || "").trim();
        if (!txt) return null;
        return { question_id: q.question_id, answer_text: txt };
      })
      .filter(Boolean);

    try {
      const res = await apiRequest(`/api/questionnaires/${id}/responses`, {
        method: "POST",
        body: JSON.stringify({ answers: payloadAnswers }),
      });
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }
      const responseId = res?.result?.response_id ?? res?.response_id;
      navigate(`/results/${responseId}`, { replace: true });
    } catch (err) {
      setError(err.message || "Could not submit check-in.");
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title={questionnaire?.title || "Check-in"}
      subtitle={
        questions.length
          ? `Question ${Math.min(step + 1, questions.length)} of ${questions.length} · ${answeredCount} answered`
          : "One prompt at a time"
      }
    >
      {loading ? (
        <div className="mx-auto max-w-2xl card-tactile h-64 animate-pulse bg-sand/70" />
      ) : !questionnaire ? (
        <div className="mx-auto max-w-2xl card-tactile border-coral/50 bg-coral-soft p-6 text-sm font-bold text-[#A62E14]">
          {error || "Check-in not found."}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
          {/* Progress Bar & Navigator */}
          <div className="card-tactile p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[#6E6358]">
              <span>
                {answeredCount} / {questions.length} answered
                {draftRestored ? " · Draft restored" : ""}
              </span>
              <div className="flex items-center gap-3">
                {answeredCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetDraft}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7A6F64] hover:text-coral transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
                <span>{Math.round(progress)}%</span>
              </div>
            </div>

            <div className="h-3.5 w-full rounded-full bg-sand border border-line overflow-hidden">
              <div
                className="h-full rounded-full bg-coral transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            {questions.length > 6 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {questions.map((q, idx) => {
                  const done = isAnswered(q, answers[q.question_id]);
                  const active = idx === step;
                  return (
                    <button
                      key={q.question_id}
                      type="button"
                      onClick={() => {
                        setError("");
                        setStep(idx);
                      }}
                      title={`Question ${idx + 1}${q.is_required ? " (required)" : " (optional)"}`}
                      className={`h-7 min-w-[28px] rounded-lg border px-1.5 text-[11px] font-extrabold transition-all ${
                        active
                          ? "border-coral-dark bg-coral text-white scale-105"
                          : done
                          ? "border-skybrand bg-skybrand-soft text-skybrand-dark"
                          : "border-line bg-sand text-[#7A6F64] hover:border-skybrand"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-2xl border-2 border-coral/40 bg-coral-soft px-4 py-3 text-sm font-bold text-[#A62E14]">
              {error}
            </div>
          )}

          {currentQ && (
            <section key={currentQ.question_id} className="card-tactile p-6 sm:p-8 animate-pop-in space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                {currentSection && (
                  <span className="rounded-full bg-sand border border-line px-3 py-1 font-display text-xs font-semibold text-ink">
                    {currentSection}
                  </span>
                )}
                <span className="rounded-full bg-skybrand-soft px-3 py-1 font-display text-xs font-semibold text-skybrand-dark">
                  {currentQ.question_type.toUpperCase()}
                </span>
                {currentQ.is_required ? (
                  <span className="rounded-full bg-amberbrand-soft px-2.5 py-1 text-[11px] font-extrabold text-[#8C5A00]">
                    Required
                  </span>
                ) : (
                  <span className="rounded-full bg-sand px-2.5 py-1 text-[11px] font-extrabold text-[#7A6F64]">
                    Optional
                  </span>
                )}
              </div>

              <h2 className="text-2xl font-bold text-ink leading-snug">
                {currentQ.question_text}
              </h2>

              {currentQ.question_type === "likert" && (() => {
                const opts = currentQ.options_json || {};
                const min = Number(opts.min ?? 1);
                const max = Number(opts.max ?? 5);
                const labels = opts.labels || ["Low", "High"];
                const currentVal = answers[currentQ.question_id]?.numeric_value;
                const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-5 gap-2.5">
                      {values.map((val) => {
                        const selected = currentVal === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setAnswer(currentQ.question_id, { numeric_value: val })}
                            className={`tile-choice text-center font-display text-lg font-bold ${
                              selected ? "tile-choice-selected" : ""
                            }`}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-between text-xs font-bold text-[#7A6F64]">
                      <span>{labels[0]}</span>
                      <span>{labels[1]}</span>
                    </div>
                  </div>
                );
              })()}

              {currentQ.question_type === "mcq" && (() => {
                const choices = currentQ.options_json?.choices || [];
                const selectedLabel = answers[currentQ.question_id]?.answer_text || "";
                return (
                  <div className="space-y-2.5">
                    {choices.map((c) => {
                      const label = typeof c === "string" ? c : c.label;
                      const selected = selectedLabel === label;
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setAnswer(currentQ.question_id, { answer_text: label })}
                          className={`tile-choice flex items-center justify-between gap-3 text-left font-bold ${
                            selected ? "tile-choice-selected" : ""
                          }`}
                        >
                          <span>{label}</span>
                          {selected && <Check className="h-4 w-4 text-skybrand-dark shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}

              {currentQ.question_type === "text" && (() => {
                const maxLen = Number(currentQ.options_json?.max_length ?? 1000);
                const textVal = answers[currentQ.question_id]?.answer_text || "";
                return (
                  <div>
                    <textarea
                      rows={4}
                      maxLength={maxLen}
                      value={textVal}
                      onChange={(e) => setAnswer(currentQ.question_id, { answer_text: e.target.value })}
                      placeholder={currentQ.options_json?.placeholder || "Write a quick note..."}
                      className="w-full rounded-2xl border-2 border-line bg-cream px-4 py-3 text-sm font-bold text-ink placeholder:text-[#A3988C] focus:border-skybrand focus:outline-none"
                    />
                    <div className="mt-1.5 flex justify-end text-xs font-bold text-[#7A6F64]">
                      {textVal.length} / {maxLen}
                    </div>
                  </div>
                );
              })()}

              {/* Step Controls */}
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={step === 0}
                  onClick={() => {
                    setError("");
                    setStep((s) => Math.max(0, s - 1));
                  }}
                  className="btn-surface px-4 py-2.5 text-xs sm:text-sm"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>

                {step < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="btn-sky px-5 py-2.5 text-xs sm:text-sm"
                  >
                    Next
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting || questionnaire.status !== "active"}
                    className="btn-coral px-6 py-2.5 text-xs sm:text-sm"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Submit &amp; Analyze
                      </>
                    )}
                  </button>
                )}
              </div>
            </section>
          )}

          <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#7A6F64]">
            <ShieldCheck className="h-4 w-4 text-coral shrink-0" />
            Draft auto-saved in your browser. Analyzed locally and never shared.
          </div>
        </form>
      )}
    </AppShell>
  );
}
