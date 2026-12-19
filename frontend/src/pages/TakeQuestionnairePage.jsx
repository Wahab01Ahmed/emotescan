import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Loader2, Send, ShieldCheck } from "lucide-react";
import AppShell from "../components/AppShell";
import { apiRequest } from "../api";

export default function TakeQuestionnairePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [questionnaire, setQuestionnaire] = useState(null);
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest(`/api/questionnaires/${id}`);
        if (active) setQuestionnaire(res.questionnaire);
      } catch (err) {
        if (active) setError(err.message || "Could not load check-in.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const questions = questionnaire?.questions || [];
  const currentQ = questions[step];
  const progress = questions.length ? ((step + 1) / questions.length) * 100 : 0;

  const setAnswer = (questionId, patch) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...(prev[questionId] || {}), ...patch },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!questionnaire || questionnaire.status !== "active") return;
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
          ? `Step ${Math.min(step + 1, questions.length)} of ${questions.length}`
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
        <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-6">
          {/* Progress Bar */}
          <div className="card-tactile p-4">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#6E6358] mb-2">
              <span>Progress</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-3.5 w-full rounded-full bg-sand border border-line overflow-hidden">
              <div
                className="h-full rounded-full bg-coral transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border-2 border-coral/40 bg-coral-soft px-4 py-3 text-sm font-bold text-[#A62E14]">
              {error}
            </div>
          )}

          {currentQ && (
            <section key={currentQ.question_id} className="card-tactile p-6 sm:p-8 animate-pop-in space-y-6">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-skybrand-soft px-3 py-1 font-display text-xs font-semibold text-skybrand-dark">
                  {currentQ.question_type.toUpperCase()}
                </span>
                {currentQ.is_required && (
                  <span className="rounded-full bg-amberbrand-soft px-2.5 py-1 text-[11px] font-extrabold text-[#8C5A00]">
                    Required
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
                          className={`tile-choice flex items-center justify-between font-bold ${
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
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="btn-surface px-4 py-2.5 text-xs sm:text-sm"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>

                {step < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.min(questions.length - 1, s + 1))}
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
            Saved atomically and analyzed locally. Never shared with third parties.
          </div>
        </form>
      )}
    </AppShell>
  );
}
