import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  ClipboardList,
  Copy,
  Edit3,
  Play,
  Plus,
  Sparkles,
  Timer,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { EmotionBadge, StatusBadge } from "../components/EmotionBadge";
import { useToast } from "../components/ToastContext";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";
import { formatDate, getEmotionMeta } from "../lib/emotions";

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [summary, setSummary] = useState(null);
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cloningId, setCloningId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest("/api/dashboard/summary"),
      apiRequest("/api/responses/stats").catch(() => null),
    ])
      .then(([dash, st]) => {
        if (!active) return;
        setSummary(dash);
        setStatsData(st);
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
  }, []);

  const handleClone = async (id) => {
    setCloningId(id);
    try {
      const data = await apiRequest(`/api/questionnaires/${id}/clone`, {
        method: "POST",
      });
      showToast("Template cloned to your drafts.", "success");
      navigate(`/questionnaires/${data.questionnaire.questionnaire_id}/edit`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setCloningId(null);
    }
  };

  const stats = summary?.stats || {
    total_questionnaires: 0,
    template_count: 0,
    responses_collected: 0,
    avg_confidence: null,
  };

  const dist = statsData?.emotion_distribution || [];
  const totalResp = statsData?.total_responses || 0;

  return (
    <AppShell
      title="Overview"
      subtitle={`Welcome back, ${user?.full_name || "there"} — live emotional analysis workspace`}
    >
      {error && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Custom Questionnaires
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ClipboardList className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {loading ? "—" : stats.total_questionnaires}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Plus {loading ? "—" : stats.template_count} active system templates
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Responses Analyzed
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {loading ? "—" : stats.responses_collected}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {statsData?.comparison?.custom_count || 0} custom ·{" "}
            {statsData?.comparison?.template_count || 0} template
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Avg. Confidence
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <BarChart3 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {loading || stats.avg_confidence === null ? "—" : `${stats.avg_confidence}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Cutoff threshold: 35% dominant signal
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Avg. Inference Time
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Timer className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {loading || statsData?.avg_inference_ms == null
              ? "—"
              : `${statsData.avg_inference_ms} ms`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Target budget: &le; 3,000 ms (local engine)
          </p>
        </div>
      </section>

      {/* Main Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Feedback */}
        <section className="lg:col-span-8 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Emotion Feedback</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any submission to inspect its full contribution trace
              </p>
            </div>
            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View history
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : summary?.recent_feedback?.length ? (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="pb-2.5 pr-4 font-semibold">Date</th>
                    <th className="pb-2.5 pr-4 font-semibold">Questionnaire</th>
                    <th className="pb-2.5 pr-4 font-semibold">Detected Emotion</th>
                    <th className="pb-2.5 font-semibold text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.recent_feedback.map((item) => (
                    <tr
                      key={item.response_id}
                      onClick={() => navigate(`/results/${item.response_id}`)}
                      className="group cursor-pointer hover:bg-slate-50/80 transition"
                    >
                      <td className="py-3.5 pr-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(item.date)}
                      </td>
                      <td className="py-3.5 pr-4 font-semibold text-slate-900 group-hover:text-indigo-600 transition">
                        {item.questionnaire_title}
                      </td>
                      <td className="py-3.5 pr-4">
                        <EmotionBadge label={item.emotion_label} />
                      </td>
                      <td className="py-3.5 text-right font-semibold tabular-nums text-slate-700">
                        {item.confidence !== null ? `${item.confidence}%` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-slate-200 text-indigo-600 shadow-sm">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">No submissions yet</h3>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                Take one of the ready-made templates below or build your own custom questionnaire to see live emotion detection.
              </p>
              <Link
                to="/questionnaires"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition"
              >
                <Play className="h-3.5 w-3.5" />
                Browse questionnaires
              </Link>
            </div>
          )}
        </section>

        {/* Emotion Distribution Card */}
        <section className="lg:col-span-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft flex flex-col">
          <h2 className="text-base font-bold text-slate-900">Emotion Breakdown</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Share of dominant states across your submissions
          </p>

          {loading ? (
            <div className="mt-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-6 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : dist.length ? (
            <div className="mt-5 space-y-3.5 flex-1">
              {dist.slice(0, 6).map((item) => {
                const meta = getEmotionMeta(item.emotion);
                const pct = totalResp ? Math.round((item.count / totalResp) * 100) : 0;
                return (
                  <div key={item.emotion}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700">{meta.label}</span>
                      <span className="tabular-nums text-slate-500">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${meta.bar} transition-all duration-500`}
                        style={{ width: `${Math.max(pct, 4)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 flex-1 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center text-xs text-slate-500">
              Complete your first check-in to generate your distribution profile.
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
            <Link
              to="/questionnaires/new"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Build Custom
            </Link>
            <Link
              to="/questionnaires"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Take Survey
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </div>

      {/* My Questionnaires */}
      <section className="mt-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">My Custom Questionnaires</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Private scenarios created or cloned under your account
            </p>
          </div>
          <Link
            to="/questionnaires"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Manage all
          </Link>
        </div>

        {loading ? (
          <div className="mt-4 h-16 rounded-xl bg-slate-100 animate-pulse" />
        ) : summary?.my_questionnaires?.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="pb-2.5 pr-4 font-semibold">Title</th>
                  <th className="pb-2.5 pr-4 font-semibold">Questions</th>
                  <th className="pb-2.5 pr-4 font-semibold">Created</th>
                  <th className="pb-2.5 pr-4 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.my_questionnaires.slice(0, 5).map((q) => (
                  <tr key={q.questionnaire_id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 pr-4 font-semibold text-slate-900">{q.title}</td>
                    <td className="py-3.5 pr-4 text-slate-500 tabular-nums">{q.question_count}</td>
                    <td className="py-3.5 pr-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(q.created_at)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <StatusBadge status={q.status} />
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                      {q.status === "active" && (
                        <Link
                          to={`/questionnaires/${q.questionnaire_id}/take`}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                        >
                          <Play className="h-3 w-3" />
                          Take
                        </Link>
                      )}
                      <Link
                        to={`/questionnaires/${q.questionnaire_id}/edit`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5">
            <div>
              <p className="text-sm font-semibold text-slate-800">No custom questionnaires yet</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Start from scratch in the Studio Builder or clone any template below.
              </p>
            </div>
            <Link
              to="/questionnaires/new"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Create first questionnaire
            </Link>
          </div>
        )}
      </section>

      {/* Templates */}
      <section className="mt-6">
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-900">Ready-to-Use Templates</h2>
          <p className="text-xs text-slate-500">
            Take immediately or clone into your drafts to customize emotion weights and questions
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading
            ? [1, 2].map((i) => (
                <div key={i} className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
              ))
            : summary?.templates?.map((tpl) => (
                <div
                  key={tpl.questionnaire_id}
                  className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft flex flex-col justify-between gap-4 hover:border-indigo-200 transition"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-bold text-slate-900">{tpl.title}</h3>
                      <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-teal-200">
                        {tpl.question_count} questions
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/questionnaires/${tpl.questionnaire_id}/take`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Start check-in
                    </Link>
                    <button
                      type="button"
                      disabled={cloningId === tpl.questionnaire_id}
                      onClick={() => handleClone(tpl.questionnaire_id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {cloningId === tpl.questionnaire_id ? "Cloning..." : "Clone & customize"}
                    </button>
                  </div>
                </div>
              ))}
        </div>
      </section>
    </AppShell>
  );
}
