import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Eye,
  Loader2,
  Lock,
  PenTool,
  Plus,
  Save,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { StatusBadge } from "../components/EmotionBadge";
import { useToast } from "../components/ToastContext";
import { apiRequest } from "../api";
import { CATEGORIES, CORE_EMOTIONS, getEmotionMeta } from "../lib/emotions";

function makeDefaultQuestion(type, localKey) {
  if (type === "likert") {
    return {
      localKey,
      question_id: null,
      has_answers: false,
      question_text: "",
      question_type: "likert",
      is_required: true,
      options_json: {
        min: 1,
        max: 5,
        labels: ["Not at all", "Extremely"],
        emotion_tag: "stressed",
        reverse_scored: false,
        weight: 1.0,
      },
    };
  }
  if (type === "mcq") {
    return {
      localKey,
      question_id: null,
      has_answers: false,
      question_text: "",
      question_type: "mcq",
      is_required: true,
      options_json: {
        choices: [
          { label: "Calm and steady", emotion_tag: "calm", weight: 1.0 },
          { label: "A bit overwhelmed", emotion_tag: "stressed", weight: 1.0 },
        ],
      },
    };
  }
  return {
    localKey,
    question_id: null,
    has_answers: false,
    question_text: "",
    question_type: "text",
    is_required: false,
    options_json: {
      placeholder: "Describe how you are feeling in your own words...",
      max_length: 1000,
    },
  };
}

function normalizeQuestion(q, localKey) {
  const opts = q.options_json && typeof q.options_json === "object" ? q.options_json : {};
  let normalizedOpts = opts;
  if (q.question_type === "likert") {
    normalizedOpts = {
      min: Number.isFinite(Number(opts.min)) ? Number(opts.min) : 1,
      max: Number.isFinite(Number(opts.max)) ? Number(opts.max) : 5,
      labels:
        Array.isArray(opts.labels) && opts.labels.length === 2
          ? [String(opts.labels[0]), String(opts.labels[1])]
          : ["Low", "High"],
      emotion_tag: CORE_EMOTIONS.includes(String(opts.emotion_tag || "").toLowerCase())
        ? String(opts.emotion_tag).toLowerCase()
        : "neutral",
      reverse_scored: Boolean(opts.reverse_scored),
      weight: Number.isFinite(Number(opts.weight)) ? Number(opts.weight) : 1.0,
    };
  } else if (q.question_type === "mcq") {
    const choices = Array.isArray(opts.choices) && opts.choices.length >= 2
      ? opts.choices.map((c) => ({
          label: String(c.label || ""),
          emotion_tag: CORE_EMOTIONS.includes(String(c.emotion_tag || "").toLowerCase())
            ? String(c.emotion_tag).toLowerCase()
            : "neutral",
          weight: Number.isFinite(Number(c.weight)) ? Number(c.weight) : 1.0,
        }))
      : [
          { label: "Option 1", emotion_tag: "neutral", weight: 1.0 },
          { label: "Option 2", emotion_tag: "neutral", weight: 1.0 },
        ];
    normalizedOpts = { choices };
  } else {
    normalizedOpts = {
      placeholder: String(opts.placeholder || "Write your thoughts..."),
      max_length: Number.isFinite(Number(opts.max_length)) ? Number(opts.max_length) : 1000,
    };
  }

  return {
    localKey,
    question_id: q.question_id || null,
    has_answers: Boolean(q.has_answers),
    question_text: q.question_text || "",
    question_type: q.question_type,
    is_required: Boolean(q.is_required),
    options_json: normalizedOpts,
  };
}

export default function QuestionnaireBuilderPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const keyRef = useRef(1);
  const nextKey = () => `q_${keyRef.current++}`;

  const [mode, setMode] = useState("build");
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [conflictInfo, setConflictInfo] = useState(null);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [responseCount, setResponseCount] = useState(0);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("custom");
  const [status, setStatus] = useState("draft");
  const [questions, setQuestions] = useState(() => [
    makeDefaultQuestion("likert", "q_0"),
  ]);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    setLoading(true);
    apiRequest(`/api/questionnaires/${id}`)
      .then((data) => {
        if (!active) return;
        const qnr = data.questionnaire;
        setExpectedUpdatedAt(qnr.updated_at || "");
        setConflictInfo(null);
        if (!qnr.can_edit) {
          setError("You do not have permission to edit this questionnaire. Clone it instead.");
          return;
        }
        setTitle(qnr.title);
        setDescription(qnr.description || "");
        setCategory(qnr.category || "custom");
        setStatus(qnr.status || "draft");
        setResponseCount(qnr.response_count || 0);
        setQuestions(
          (qnr.questions || []).length
            ? qnr.questions.map((q) => normalizeQuestion(q, nextKey()))
            : [makeDefaultQuestion("likert", nextKey())]
        );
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
  }, [id, isEdit, reloadKey]);

  const addQuestion = (type) => {
    if (questions.length >= 50) {
      showToast("Maximum 50 questions per questionnaire.", "warning");
      return;
    }
    setQuestions((prev) => [...prev, makeDefaultQuestion(type, nextKey())]);
  };

  const updateQuestion = (localKey, patch) => {
    setQuestions((prev) =>
      prev.map((q) => (q.localKey === localKey ? { ...q, ...patch } : q))
    );
  };

  const updateQuestionOpts = (localKey, optsPatch) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.localKey === localKey
          ? { ...q, options_json: { ...q.options_json, ...optsPatch } }
          : q
      )
    );
  };

  const changeQuestionType = (localKey, newType) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.localKey !== localKey) return q;
        const fresh = makeDefaultQuestion(newType, q.localKey);
        return {
          ...fresh,
          question_id: q.question_id,
          has_answers: q.has_answers,
          question_text: q.question_text,
          is_required: q.is_required,
        };
      })
    );
  };

  const moveQuestion = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const duplicateQuestion = (idx) => {
    if (questions.length >= 50) return;
    setQuestions((prev) => {
      const src = prev[idx];
      const copy = {
        ...src,
        localKey: nextKey(),
        question_id: null,
        has_answers: false,
        options_json: JSON.parse(JSON.stringify(src.options_json)),
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const removeQuestion = (localKey) => {
    const target = questions.find((q) => q.localKey === localKey);
    if (target?.has_answers) {
      showToast("Answered questions cannot be deleted. Archive or clone instead.", "warning");
      return;
    }
    if (questions.length === 1) {
      showToast("A questionnaire needs at least one question.", "warning");
      return;
    }
    setQuestions((prev) => prev.filter((q) => q.localKey !== localKey));
  };

  const updateChoice = (localKey, cIdx, patch) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.localKey !== localKey) return q;
        const choices = q.options_json.choices.map((c, idx) =>
          idx === cIdx ? { ...c, ...patch } : c
        );
        return { ...q, options_json: { ...q.options_json, choices } };
      })
    );
  };

  const addChoice = (localKey) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.localKey !== localKey) return q;
        if (q.options_json.choices.length >= 10) return q;
        return {
          ...q,
          options_json: {
            ...q.options_json,
            choices: [
              ...q.options_json.choices,
              { label: "", emotion_tag: "neutral", weight: 1.0 },
            ],
          },
        };
      })
    );
  };

  const removeChoice = (localKey, cIdx) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.localKey !== localKey) return q;
        if (q.options_json.choices.length <= 2) return q;
        return {
          ...q,
          options_json: {
            ...q.options_json,
            choices: q.options_json.choices.filter((_, i) => i !== cIdx),
          },
        };
      })
    );
  };

  const validateClient = () => {
    if (!title.trim()) return "Please enter a questionnaire title.";
    if (title.trim().length > 200) return "Title must be 200 characters or fewer.";
    if (!questions.length) return "Add at least one question.";

    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      if (!q.question_text.trim()) return `Question ${i + 1} needs question text.`;
      if (q.question_type === "likert") {
        const min = Number(q.options_json.min);
        const max = Number(q.options_json.max);
        if (!Number.isInteger(min) || !Number.isInteger(max) || max <= min || max - min > 10) {
          return `Question ${i + 1} Likert scale range is invalid (e.g. 1 to 5).`;
        }
      }
      if (q.question_type === "mcq") {
        const choices = q.options_json.choices || [];
        if (choices.length < 2) return `Question ${i + 1} needs at least 2 MCQ choices.`;
        const seen = new Set();
        for (let c = 0; c < choices.length; c += 1) {
          const lbl = choices[c].label.trim();
          if (!lbl) return `Question ${i + 1}, choice ${c + 1} is empty.`;
          if (seen.has(lbl.toLowerCase())) {
            return `Question ${i + 1} has duplicate choice "${lbl}".`;
          }
          seen.add(lbl.toLowerCase());
        }
      }
    }
    return null;
  };

  const handleReloadLatest = () => {
    setConflictInfo(null);
    setError("");
    setReloadKey((k) => k + 1);
  };

  const handleSave = async (targetStatus, { force = false } = {}) => {
    const validationErr = validateClient();
    if (validationErr) {
      setError(validationErr);
      showToast(validationErr, "error");
      return;
    }

    setError("");
    setConflictInfo(null);
    setSaving(true);
    const payload = {
      title: title.trim(),
      description: description.trim(),
      category,
      status: targetStatus,
      ...(isEdit && expectedUpdatedAt ? { expected_updated_at: expectedUpdatedAt } : {}),
      ...(isEdit && force ? { force: true } : {}),
      questions: questions.map((q, idx) => ({
        ...(q.question_id ? { question_id: q.question_id } : {}),
        question_text: q.question_text.trim(),
        question_type: q.question_type,
        is_required: q.is_required,
        order_index: idx + 1,
        options_json: q.options_json,
      })),
    };

    try {
      if (isEdit) {
        await apiRequest(`/api/questionnaires/${id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setStatus(targetStatus);
        showToast(
          targetStatus === "active"
            ? "Questionnaire saved and published!"
            : "Changes saved.",
          "success"
        );
      } else {
        await apiRequest("/api/questionnaires", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast(
          targetStatus === "active"
            ? "Questionnaire published and ready to take!"
            : "Draft created successfully.",
          "success"
        );
      }
      navigate("/questionnaires");
    } catch (err) {
      if (err.status === 409 && err.data?.error === "conflict") {
        setConflictInfo({
          message:
            err.data?.message ||
            err.message ||
            "This questionnaire was modified elsewhere. Reload before saving.",
          currentUpdatedAt: err.data?.current_updated_at || null,
          targetStatus,
        });
        setError("");
        showToast("Save conflict — reload latest or overwrite.", "error");
      } else {
        setError(err.message);
        showToast(err.message, "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const hasLockedQuestions = questions.some((q) => q.has_answers);

  return (
    <AppShell
      title={isEdit ? "Edit Questionnaire" : "Questionnaire Studio"}
      subtitle="Configure questions, emotion tags, reverse scoring, and signal weights"
      actions={
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setMode("build")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "build" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              Build
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "preview" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
          </div>
          <Link
            to="/questionnaires"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-4">
          <div className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
          <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />
        </div>
      ) : (
        <div className="space-y-6 pb-20">
          {conflictInfo && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">{conflictInfo.message}</p>
                    {conflictInfo.currentUpdatedAt && (
                      <p className="text-xs opacity-80">
                        Latest server update: {conflictInfo.currentUpdatedAt.replace("T", " ").slice(0, 19)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleReloadLatest}
                    className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                  >
                    Reload latest
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(conflictInfo.targetStatus, { force: true })}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                  >
                    Overwrite anyway
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {hasLockedQuestions && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <Lock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                This questionnaire already has <strong>{responseCount} saved response(s)</strong>. Questions marked Locked cannot be deleted so historical records remain intact—clone it to create a fresh version if you need major structural edits.
              </span>
            </div>
          )}

          {/* Mobile mode toggle */}
          <div className="flex sm:hidden rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode("build")}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                mode === "build" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              Build
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                mode === "preview" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              Preview
            </button>
          </div>

          {mode === "build" ? (
            <>
              {/* Metadata card */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                    <h2 className="text-sm font-bold text-slate-900">Questionnaire Details</h2>
                  </div>
                  {isEdit && <StatusBadge status={status} />}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Title *
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      placeholder="e.g., Pre-Exam Anxiety Check-In"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Description / Context
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Briefly explain when to take this questionnaire or what it measures..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </section>

              {/* Questions */}
              <div className="space-y-4">
                {questions.map((q, idx) => (
                  <section
                    key={q.localKey}
                    className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-soft space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white tabular-nums">
                          {idx + 1}
                        </span>
                        <select
                          value={q.question_type}
                          onChange={(e) => changeQuestionType(q.localKey, e.target.value)}
                          disabled={q.has_answers}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-60"
                        >
                          <option value="likert">Likert Scale</option>
                          <option value="mcq">Multiple Choice (MCQ)</option>
                          <option value="text">Open-Ended Text</option>
                        </select>
                        {q.has_answers && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                            <Lock className="h-3 w-3" />
                            Locked
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <label className="mr-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={q.is_required}
                            onChange={(e) =>
                              updateQuestion(q.localKey, { is_required: e.target.checked })
                            }
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          Required
                        </label>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, -1)}
                          disabled={idx === 0}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, 1)}
                          disabled={idx === questions.length - 1}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateQuestion(idx)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                          title="Duplicate"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeQuestion(q.localKey)}
                          disabled={q.has_answers}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                          title={q.has_answers ? "Cannot delete answered question" : "Delete"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Question Prompt *
                      </label>
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Ask a clear question..."
                        value={q.question_text}
                        onChange={(e) =>
                          updateQuestion(q.localKey, { question_text: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                      />
                    </div>

                    {/* Likert settings */}
                    {q.question_type === "likert" && (
                      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Min
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={5}
                              value={q.options_json.min}
                              onChange={(e) =>
                                updateQuestionOpts(q.localKey, { min: Number(e.target.value) })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Max
                            </label>
                            <input
                              type="number"
                              min={2}
                              max={10}
                              value={q.options_json.max}
                              onChange={(e) =>
                                updateQuestionOpts(q.localKey, { max: Number(e.target.value) })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Low Anchor
                            </label>
                            <input
                              type="text"
                              value={q.options_json.labels[0]}
                              onChange={(e) =>
                                updateQuestionOpts(q.localKey, {
                                  labels: [e.target.value, q.options_json.labels[1]],
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              High Anchor
                            </label>
                            <input
                              type="text"
                              value={q.options_json.labels[1]}
                              onChange={(e) =>
                                updateQuestionOpts(q.localKey, {
                                  labels: [q.options_json.labels[0], e.target.value],
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Mapped Emotion
                            </label>
                            <select
                              value={q.options_json.emotion_tag}
                              onChange={(e) =>
                                updateQuestionOpts(q.localKey, { emotion_tag: e.target.value })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium capitalize"
                            >
                              {CORE_EMOTIONS.map((em) => (
                                <option key={em} value={em}>
                                  {getEmotionMeta(em).label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Signal Weight ({Number(q.options_json.weight).toFixed(1)}×)
                            </label>
                            <input
                              type="range"
                              min={0.5}
                              max={2.5}
                              step={0.1}
                              value={q.options_json.weight}
                              onChange={(e) =>
                                updateQuestionOpts(q.localKey, { weight: Number(e.target.value) })
                              }
                              className="w-full accent-indigo-600"
                            />
                          </div>
                          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(q.options_json.reverse_scored)}
                              onChange={(e) =>
                                updateQuestionOpts(q.localKey, {
                                  reverse_scored: e.target.checked,
                                })
                              }
                              className="rounded border-slate-300 text-indigo-600"
                            />
                            Reverse-scored item
                          </label>
                        </div>
                      </div>
                    )}

                    {/* MCQ settings */}
                    {q.question_type === "mcq" && (
                      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 space-y-2.5">
                        <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
                          <span className="col-span-6">Choice Label</span>
                          <span className="col-span-3">Emotion Tag</span>
                          <span className="col-span-2">Weight</span>
                          <span className="col-span-1" />
                        </div>
                        {q.options_json.choices.map((choice, cIdx) => (
                          <div key={cIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              placeholder={`Option ${cIdx + 1}`}
                              value={choice.label}
                              onChange={(e) =>
                                updateChoice(q.localKey, cIdx, { label: e.target.value })
                              }
                              className="sm:col-span-6 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                            />
                            <select
                              value={choice.emotion_tag}
                              onChange={(e) =>
                                updateChoice(q.localKey, cIdx, { emotion_tag: e.target.value })
                              }
                              className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs capitalize"
                            >
                              {CORE_EMOTIONS.map((em) => (
                                <option key={em} value={em}>
                                  {getEmotionMeta(em).label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={0.1}
                              max={3}
                              step={0.1}
                              value={choice.weight}
                              onChange={(e) =>
                                updateChoice(q.localKey, cIdx, { weight: Number(e.target.value) })
                              }
                              className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              disabled={q.options_json.choices.length <= 2}
                              onClick={() => removeChoice(q.localKey, cIdx)}
                              className="sm:col-span-1 flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                              title="Remove choice"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                        {q.options_json.choices.length < 10 && (
                          <button
                            type="button"
                            onClick={() => addChoice(q.localKey)}
                            className="mt-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add choice
                          </button>
                        )}
                      </div>
                    )}

                    {/* Text settings */}
                    {q.question_type === "text" && (
                      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            Placeholder Text
                          </label>
                          <input
                            type="text"
                            value={q.options_json.placeholder}
                            onChange={(e) =>
                              updateQuestionOpts(q.localKey, { placeholder: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            Max Characters
                          </label>
                          <input
                            type="number"
                            min={50}
                            max={2000}
                            value={q.options_json.max_length}
                            onChange={(e) =>
                              updateQuestionOpts(q.localKey, {
                                max_length: Number(e.target.value),
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs tabular-nums"
                          />
                        </div>
                      </div>
                    )}
                  </section>
                ))}
              </div>

              {/* Add Question Toolbar */}
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4 flex flex-wrap items-center justify-center gap-2.5">
                <span className="text-xs font-semibold text-slate-500 mr-1">Add question:</span>
                <button
                  type="button"
                  onClick={() => addQuestion("likert")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Likert Scale
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion("mcq")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Multiple Choice
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion("text")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Open Text Reflection
                </button>
              </div>
            </>
          ) : (
            /* Live Preview Mode */
            <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-card space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                  Interactive Preview (Read-only)
                </span>
                <h2 className="mt-2 text-xl font-bold text-slate-900">
                  {title || "Untitled Questionnaire"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {description || "No description provided yet."}
                </p>
              </div>

              {questions.map((q, idx) => {
                const range = [];
                if (q.question_type === "likert") {
                  for (let v = Number(q.options_json.min); v <= Number(q.options_json.max); v += 1) {
                    range.push(v);
                  }
                }
                return (
                  <div key={q.localKey} className="space-y-3">
                    <p className="text-sm font-semibold text-slate-900">
                      {idx + 1}. {q.question_text || "(Untitled question)"}
                      {q.is_required && <span className="text-rose-500 ml-1">*</span>}
                    </p>
                    {q.question_type === "likert" && (
                      <div>
                        <div className="flex flex-wrap gap-2">
                          {range.map((val) => (
                            <span
                              key={val}
                              className="h-10 min-w-[2.5rem] px-3 flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-600"
                            >
                              {val}
                            </span>
                          ))}
                        </div>
                        <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                          <span>{q.options_json.labels[0]}</span>
                          <span>{q.options_json.labels[1]}</span>
                        </div>
                      </div>
                    )}
                    {q.question_type === "mcq" && (
                      <div className="space-y-2">
                        {q.options_json.choices.map((c, cIdx) => (
                          <div
                            key={cIdx}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-600"
                          >
                            {c.label || `Option ${cIdx + 1}`}
                          </div>
                        ))}
                      </div>
                    )}
                    {q.question_type === "text" && (
                      <div className="h-24 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-400">
                        {q.options_json.placeholder}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Sticky Bottom Action Bar */}
          <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md px-5 py-3.5 shadow-card">
            <span className="text-xs font-medium text-slate-500">
              {questions.length} question{questions.length === 1 ? "" : "s"} configured
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave("draft")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save as Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave("active")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                {isEdit && status === "active" ? "Save & Keep Active" : "Publish Active"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
