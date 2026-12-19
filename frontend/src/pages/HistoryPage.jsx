import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, Plus, Search, Trash2 } from "lucide-react";
import AppShell from "../components/AppShell";
import { EmotionBadge } from "../components/EmotionBadge";
import ConfirmModal from "../components/ConfirmModal";
import { apiRequest } from "../api";
import { useTheme } from "../context/ThemeContext";

const EMOTION_FILTERS = ["all", "joy", "calm", "stress", "anxiety", "sadness", "anger", "neutral"];

export default function HistoryPage() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emotionFilter, setEmotionFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest("/api/responses");
        const list = res?.responses || res?.history || res?.items || [];
        if (active) setItems(Array.isArray(list) ? list : []);
      } catch (err) {
        if (active) setError(err.message || "Failed to load history.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((row) => {
      const label = String(row.dominant_emotion || row.emotion_label || "neutral").toLowerCase();
      if (emotionFilter !== "all" && label !== emotionFilter) return false;
      if (!q) return true;
      const title = String(row.questionnaire_title || "").toLowerCase();
      const date = String(row.date || row.created_at || "").toLowerCase();
      return title.includes(q) || date.includes(q) || label.includes(q);
    });
  }, [items, emotionFilter, query]);

  const chartData = useMemo(() => {
    return [...items]
      .reverse()
      .slice(-14)
      .map((row, idx) => {
        const rawConf = row.confidence ?? 0;
        const pct = Math.round(Number(rawConf) <= 1 ? Number(rawConf) * 100 : Number(rawConf));
        return {
          name: (row.date || row.created_at || `#${idx + 1}`).slice(5, 10),
          clarity: pct,
          emotion: row.dominant_emotion || row.emotion_label || "neutral",
        };
      });
  }, [items]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/responses/${deleteTarget.response_id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((r) => r.response_id !== deleteTarget.response_id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message || "Could not delete submission.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="Trends & history"
      subtitle="Every check-in you've logged locally"
      actions={
        <Link to="/questionnaires" className="btn-coral py-2 px-4 text-xs sm:text-sm">
          <Plus className="h-4 w-4" />
          New check-in
        </Link>
      }
    >
      {loading ? (
        <div className="space-y-4">
          <div className="card-tactile h-64 animate-pulse bg-sand/70" />
          <div className="card-tactile h-40 animate-pulse bg-sand/70" />
        </div>
      ) : error ? (
        <div className="card-tactile border-coral/50 bg-coral-soft p-6 text-sm font-bold text-[#A62E14]">
          {error}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Trend Chart */}
          <section className="card-tactile p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-bold text-ink">Signal clarity over time</h2>
                <p className="text-xs font-bold text-[#7A6F64]">
                  Last {chartData.length} submissions
                </p>
              </div>
              <span className="rounded-full bg-skybrand-soft px-3 py-1 font-display text-xs font-semibold text-skybrand-dark">
                {items.length} total
              </span>
            </div>

            {chartData.length === 0 ? (
              <div className="rounded-2xl bg-sand p-8 text-center text-xs font-bold text-[#7A6F64]">
                Complete a check-in to start your trend line.
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="skyFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2DA8FF" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#2DA8FF" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? "#322b25" : "#E8E0D5"}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: isDark ? "#C5B9AC" : "#7A6F64" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: isDark ? "#C5B9AC" : "#7A6F64" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="clarity"
                      stroke="#2DA8FF"
                      strokeWidth={3}
                      fill="url(#skyFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#7A6F64] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by check-in title, mood, or date..."
                className="w-full rounded-2xl border-2 border-line bg-white pl-10 pr-4 py-2.5 text-sm font-bold text-ink placeholder:text-[#9C9084] focus:border-skybrand focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EMOTION_FILTERS.map((tag) => {
                const active = emotionFilter === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setEmotionFilter(tag)}
                    className={`rounded-xl border-2 px-3 py-2 font-display text-xs font-semibold capitalize transition-all ${
                      active
                        ? "border-coral border-b-[3px] border-b-coral-dark bg-coral-soft text-coral"
                        : "border-line bg-white text-[#6E6358] hover:bg-sand"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submissions List */}
          {filtered.length === 0 ? (
            <div className="card-tactile p-8 text-center">
              <p className="font-display text-lg font-bold text-ink">No matching check-ins</p>
              <p className="mt-1 text-xs font-bold text-[#7A6F64]">
                Try clearing your filter or start a fresh check-in.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((row) => {
                const label = row.dominant_emotion || row.emotion_label || "neutral";
                const conf =
                  row.confidence != null
                    ? Math.round(Number(row.confidence) <= 1 ? Number(row.confidence) * 100 : Number(row.confidence))
                    : null;
                return (
                  <div
                    key={row.response_id}
                    className="card-tactile p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <Link
                      to={`/results/${row.response_id}`}
                      className="min-w-0 flex-1 group"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="truncate font-display text-base font-bold text-ink group-hover:text-skybrand-dark transition-colors">
                          {row.questionnaire_title || "Check-in"}
                        </p>
                        <EmotionBadge label={label} />
                        {conf != null && (
                          <span className="text-xs font-extrabold text-[#7A6F64]">{conf}%</span>
                        )}
                        {row.is_near_tie && (
                          <span
                            title="Top two emotion scores are within 3% of each other"
                            style={
                              isDark
                                ? { backgroundColor: "#3a2d1b", borderColor: "#785322", color: "#fcd9a0" }
                                : { backgroundColor: "#fff8e8", borderColor: "#e6c37a", color: "#7a4b0b" }
                            }
                            className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold"
                          >
                            Split signal
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-bold text-[#7A6F64]">
                        {row.date || row.created_at || ""}
                      </p>
                    </Link>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <Link
                        to={`/results/${row.response_id}`}
                        className="btn-surface py-2 px-3.5 text-xs"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(row)}
                        className="btn-surface py-2 px-3 text-xs text-coral hover:border-coral"
                        aria-label="Delete submission"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete submission?"
        message={`Remove the ${deleteTarget?.dominant_emotion || deleteTarget?.emotion_label || "this"} analysis for "${deleteTarget?.questionnaire_title || "check-in"}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
