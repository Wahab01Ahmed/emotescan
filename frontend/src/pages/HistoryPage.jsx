import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Clock,
  Cpu,
  Eye,
  LineChart,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import AppShell from "../components/AppShell";
import ConfirmModal from "../components/ConfirmModal";
import { EmotionBadge } from "../components/EmotionBadge";
import { useToast } from "../components/ToastContext";
import { apiRequest } from "../api";
import { CORE_EMOTIONS, formatDateTime, getEmotionMeta } from "../lib/emotions";

export default function HistoryPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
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
      const [listData, statsData] = await Promise.all([
        apiRequest(`/api/responses?${params.toString()}`),
        apiRequest("/api/responses/stats"),
      ]);
      setRows(listData.responses || []);
      setStats(statsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [emotion, scope, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/responses/${deleteTarget.response_id}`, {
        method: "DELETE",
      });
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

  return (
    <AppShell
      title="Emotion History"
      subtitle="Audit trail, latency metrics, and custom-vs-template comparisons"
    >
      {/* Comparison & Latency Strip */}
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
            Average local scoring time per submission
          </p>
        </div>
      </section>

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
            <LineChart className="h-8 w-8 mx-auto text-slate-400" />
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
