import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  BarChart3,
  Clock,
  Cpu,
  Eye,
  LineChart as LineChartIcon,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "../components/AppShell";
import ConfirmModal from "../components/ConfirmModal";
import { EmotionBadge } from "../components/EmotionBadge";
import { useToast } from "../components/ToastContext";
import { apiRequest } from "../api";
import { CORE_EMOTIONS, formatDateTime, getEmotionMeta } from "../lib/emotions";

const EMOTION_COLORS = {
  happy: "#10b981",
  calm: "#0ea5e9",
  neutral: "#64748b",
  sad: "#6366f1",
  anxious: "#f59e0b",
  stressed: "#f43f5e",
  uncertain: "#94a3b8",
};

export default function HistoryPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [tab, setTab] = useState("history");
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [emotion, setEmotion] = useState("");
  const [scope, setScope] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (emotion) params.set("emotion", emotion);
    if (scope) params.set("scope", scope);
    if (search.trim()) params.set("q", search.trim());

    try {
      const [listData, statsData, mInfo] = await Promise.all([
        apiRequest(`/api/responses?${params.toString()}`),
        apiRequest("/api/responses/stats"),
        apiRequest("/api/model/info").catch(() => null),
      ]);
      setRows(listData.responses || []);
      setStats(statsData);
      if (mInfo) setModelInfo(mInfo);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [emotion, scope, search]);

  useEffect(() => {
    const timer = setTimeout(() => loadData(), 180);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/responses/${deleteTarget.response_id}`, { method: "DELETE" });
      showToast("Submission removed.", "success");
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(search || emotion || scope);
  const timelineData = (stats?.timeline || []).map((t) => ({
    label: t.date.slice(5),
    confidence: t.confidence ?? 0,
    emotion: t.dominant_emotion,
    title: t.questionnaire_title,
  }));
  const distData = (stats?.emotion_distribution || []).map((d) => ({
    emotion: getEmotionMeta(d.emotion).label,
    rawKey: d.emotion,
    count: d.count,
  }));
  const compareData = [
    { name: "Custom", avg: stats?.comparison?.custom_avg_confidence ?? 0, fill: "#4f46e5" },
    { name: "Template", avg: stats?.comparison?.template_avg_confidence ?? 0, fill: "#0d9488" },
  ];

  const report = modelInfo?.report;

  return (
    <AppShell
      title="Emotion History & Analytics"
      subtitle="Trends, custom-vs-template comparisons, and offline ML diagnostics"
      actions={
        <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === "history" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            }`}
          >
            <LineChartIcon className="h-3.5 w-3.5" />
            History & Trends
          </button>
          <button
            type="button"
            onClick={() => setTab("model")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === "model" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Model Diagnostics
          </button>
        </div>
      }
    >
      {tab === "history" ? (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Custom Avg. Confidence
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {stats?.comparison?.custom_avg_confidence != null
                  ? `${stats.comparison.custom_avg_confidence}%`
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {stats?.comparison?.custom_count || 0} custom submission(s)
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Template Avg. Confidence
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {stats?.comparison?.template_avg_confidence != null
                  ? `${stats.comparison.template_avg_confidence}%`
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {stats?.comparison?.template_count || 0} template submission(s)
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Engine Latency
                </p>
                <Clock className="h-4 w-4 text-teal-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {stats?.avg_inference_ms != null ? `${stats.avg_inference_ms} ms` : "—"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Model: <span className="font-mono">{modelInfo?.active_model_version || "—"}</span>
              </p>
            </div>
          </section>

          {/* Interactive Recharts Grid */}
          {stats && stats.total_responses > 0 && (
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
              <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">
                  Confidence Over Time (Last 30)
                </h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={timelineData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} unit="%" />
                      <Tooltip formatter={(v) => [`${v}%`, "Confidence"]} />
                      <Line
                        type="monotone"
                        dataKey="confidence"
                        stroke="#4f46e5"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: "#4f46e5" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">
                  Emotion Distribution
                </h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={distData} layout="vertical" margin={{ left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis dataKey="emotion" type="category" width={72} tick={{ fontSize: 11, fill: "#475569" }} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                        {distData.map((entry) => (
                          <Cell key={entry.rawKey} fill={EMOTION_COLORS[entry.rawKey] || "#64748b"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Custom vs. Template Average Confidence
                </h3>
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={compareData} barSize={56}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#334155" }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip formatter={(v) => [`${v}%`, "Avg Confidence"]} />
                      <Bar dataKey="avg" radius={[8, 8, 0, 0]}>
                        {compareData.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>
          )}

          {/* Filter Bar */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by questionnaire title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={emotion}
              onChange={(e) => setEmotion(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All emotions</option>
              {[...CORE_EMOTIONS, "uncertain"].map((em) => (
                <option key={em} value={em}>
                  {getEmotionMeta(em).label}
                </option>
              ))}
            </select>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">Custom & Templates</option>
              <option value="custom">Custom only</option>
              <option value="template">Templates only</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setEmotion("");
                  setScope("");
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>

          {error && (
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Results Table */}
          <section className="mt-5 rounded-2xl border border-slate-200/90 bg-white shadow-soft overflow-hidden">
            {loading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : rows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Submitted</th>
                      <th className="px-5 py-3 font-semibold">Questionnaire</th>
                      <th className="px-5 py-3 font-semibold">Type</th>
                      <th className="px-5 py-3 font-semibold">Emotion</th>
                      <th className="px-5 py-3 font-semibold text-right">Confidence</th>
                      <th className="px-5 py-3 font-semibold text-right">Engine</th>
                      <th className="px-5 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr
                        key={r.response_id}
                        className="hover:bg-slate-50/70 transition cursor-pointer"
                        onClick={() => navigate(`/results/${r.response_id}`)}
                      >
                        <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(r.submitted_at)}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {r.questionnaire_title}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              r.is_custom
                                ? "bg-indigo-50 text-indigo-700"
                                : "bg-teal-50 text-teal-700"
                            }`}
                          >
                            {r.is_custom ? "Custom" : "Template"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <EmotionBadge label={r.dominant_emotion} />
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-800">
                          {r.confidence != null ? `${r.confidence}%` : "—"}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
                            <Cpu className="h-3 w-3 text-slate-400" />
                            {r.inference_ms != null ? `${r.inference_ms}ms` : "—"}
                          </span>
                        </td>
                        <td
                          className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Link
                            to={`/results/${r.response_id}`}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600"
                            title="Open report"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-12 text-center">
                <LineChartIcon className="h-8 w-8 mx-auto text-slate-400" />
                <h3 className="mt-3 text-sm font-bold text-slate-900">
                  {hasFilters ? "No results match these filters" : "No emotion history yet"}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {hasFilters
                    ? "Clear filters to view all saved submissions."
                    : "Take a questionnaire to record your first analyzed response."}
                </p>
                {!hasFilters && (
                  <Link
                    to="/questionnaires"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Start a check-in
                  </Link>
                )}
              </div>
            )}
          </section>
        </>
      ) : (
        /* Model Diagnostics Tab */
        <div className="space-y-6">
          {!report ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No benchmark report found yet. Run <code>python -m ml_engine.train_pipeline</code>.
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active Engine</p>
                  <p className="mt-1.5 text-lg font-bold font-mono text-slate-900">
                    {modelInfo?.active_model_version}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Structured Macro-F1</p>
                  <p className="mt-1.5 text-2xl font-bold text-indigo-600 tabular-nums">
                    {(report.structured.winner.macro_f1 * 100).toFixed(1)}%
                  </p>
                  <p className="text-[11px] text-slate-500">{report.structured.winner.model_name}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Text Macro-F1</p>
                  <p className="mt-1.5 text-2xl font-bold text-teal-600 tabular-nums">
                    {(report.text.winner.macro_f1 * 100).toFixed(1)}%
                  </p>
                  <p className="text-[11px] text-slate-500">{report.text.winner.model_name}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Negation Checks</p>
                  <p className="mt-1.5 text-2xl font-bold text-emerald-600 tabular-nums">
                    {report.negation_sanity_checks.filter((s) => s.passed).length}/
                    {report.negation_sanity_checks.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Regression suite passed</p>
                </div>
              </section>

              {["structured", "text"].map((sec) => (
                <section key={sec} className="rounded-2xl border border-slate-200 bg-white shadow-soft overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 capitalize">
                      {sec} Models — Held-Out Test Set
                    </h3>
                    <span className="text-xs text-slate-500">
                      Split: {report[sec].split_sizes.train} train / {report[sec].split_sizes.val} val /{" "}
                      {report[sec].split_sizes.test} test
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider">
                        <tr>
                          <th className="px-5 py-2.5">Model</th>
                          <th className="px-4 py-2.5 text-right">Accuracy</th>
                          <th className="px-4 py-2.5 text-right">Macro F1</th>
                          <th className="px-4 py-2.5 text-right">Log Loss</th>
                          <th className="px-4 py-2.5 text-right">ECE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {report[sec].benchmarks.map((m) => {
                          const isWin = m.model_name === report[sec].winner.model_name;
                          return (
                            <tr key={m.model_name} className={isWin ? "bg-indigo-50/40 font-semibold" : ""}>
                              <td className="px-5 py-2.5 font-mono text-slate-800">
                                {m.model_name}
                                {isWin && (
                                  <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-sans font-bold text-indigo-700">
                                    WINNER
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{(m.accuracy * 100).toFixed(2)}%</td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{(m.macro_f1 * 100).toFixed(2)}%</td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{m.log_loss.toFixed(4)}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{m.ece.toFixed(4)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete submission?"
        message={`Remove the ${deleteTarget?.dominant_emotion} analysis for "${deleteTarget?.questionnaire_title}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
