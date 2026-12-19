import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Archive,
  ClipboardList,
  Copy,
  Edit3,
  FileText,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import AppShell from "../components/AppShell";
import ConfirmModal from "../components/ConfirmModal";
import { StatusBadge } from "../components/EmotionBadge";
import { useToast } from "../components/ToastContext";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";
import { formatDate, getCategoryLabel } from "../lib/emotions";

const TABS = [
  { key: "all", label: "All Available" },
  { key: "custom", label: "My Custom" },
  { key: "templates", label: "Templates" },
];

export default function QuestionnairesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadQuestionnaires = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const scope = user?.role === "admin" ? "admin_all" : "all";
      const data = await apiRequest(`/api/questionnaires?scope=${scope}`);
      setItems(data.questionnaires || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadQuestionnaires();
  }, [loadQuestionnaires]);

  const counts = useMemo(() => {
    const custom = items.filter((q) => !q.is_template).length;
    const templates = items.filter((q) => q.is_template).length;
    return { all: items.length, custom, templates };
  }, [items]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((q) => {
      if (tab === "custom" && q.is_template) return false;
      if (tab === "templates" && !q.is_template) return false;
      if (statusFilter !== "all" && q.status !== statusFilter) return false;
      if (term) {
        const hay = `${q.title} ${q.description || ""} ${getCategoryLabel(q.category)}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [items, tab, statusFilter, search]);

  const handleClone = async (qnr) => {
    setBusyId(qnr.questionnaire_id);
    try {
      const data = await apiRequest(`/api/questionnaires/${qnr.questionnaire_id}/clone`, {
        method: "POST",
      });
      showToast("Cloned into your drafts.", "success");
      navigate(`/questionnaires/${data.questionnaire.questionnaire_id}/edit`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (qnr, newStatus) => {
    setBusyId(qnr.questionnaire_id);
    try {
      await apiRequest(`/api/questionnaires/${qnr.questionnaire_id}`, {
        method: "PUT",
        body: JSON.stringify({ status: newStatus }),
      });
      setItems((prev) =>
        prev.map((item) =>
          item.questionnaire_id === qnr.questionnaire_id
            ? { ...item, status: newStatus }
            : item
        )
      );
      showToast(`Status updated to ${newStatus}.`, "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.questionnaire_id);
    try {
      await apiRequest(`/api/questionnaires/${deleteTarget.questionnaire_id}`, {
        method: "DELETE",
      });
      setItems((prev) =>
        prev.filter((item) => item.questionnaire_id !== deleteTarget.questionnaire_id)
      );
      showToast(`Deleted "${deleteTarget.title}".`, "success");
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      title="Questionnaires"
      subtitle="Manage custom scenarios, clone templates, and launch check-ins"
      actions={
        <Link
          to="/questionnaires/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Create Questionnaire</span>
        </Link>
      }
    >
      {/* Controls Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.key
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  tab === t.key ? "bg-white/20 text-white" : "bg-slate-200/80 text-slate-600"
                }`}
              >
                {counts[t.key]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search title or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : filtered.length ? (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((q) => {
            const busy = busyId === q.questionnaire_id;
            return (
              <article
                key={q.questionnaire_id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft flex flex-col justify-between gap-5 hover:border-indigo-200 transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          q.is_template
                            ? "bg-teal-50 text-teal-700 ring-1 ring-teal-200"
                            : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                        }`}
                      >
                        <Layers className="h-3 w-3" />
                        {q.is_template ? "Template" : getCategoryLabel(q.category)}
                      </span>
                    </div>
                    <StatusBadge status={q.status} />
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900 leading-snug">
                    {q.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 min-h-[2rem]">
                    {q.description || "Custom scenario configured for emotion detection."}
                  </p>

                  <div className="mt-4 flex items-center gap-4 text-xs text-slate-500 border-t border-slate-100 pt-3">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <FileText className="h-3.5 w-3.5 text-slate-400" />
                      {q.question_count} Qs
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium">
                      <ClipboardList className="h-3.5 w-3.5 text-slate-400" />
                      {q.response_count} runs
                    </span>
                    <span className="ml-auto text-[11px] text-slate-400">
                      {formatDate(q.updated_at || q.created_at)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {q.status === "active" ? (
                    <Link
                      to={`/questionnaires/${q.questionnaire_id}/take`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Take
                    </Link>
                  ) : (
                    <Link
                      to={`/questionnaires/${q.questionnaire_id}/edit`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Continue editing
                    </Link>
                  )}

                  {q.can_edit && (
                    <Link
                      to={`/questionnaires/${q.questionnaire_id}/edit`}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition"
                      title="Edit questionnaire"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Link>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleClone(q)}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-teal-600 disabled:opacity-50 transition"
                    title="Clone into drafts"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>

                  {q.can_edit && q.status === "draft" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(q, "active")}
                      className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 transition"
                      title="Publish (set active)"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {q.can_edit && q.status === "active" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(q, "archived")}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50 transition"
                      title="Archive"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {q.can_edit && q.status === "archived" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(q, "active")}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50 transition"
                      title="Restore to active"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {q.can_edit && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(q)}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 transition"
                      title="Delete questionnaire"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ClipboardList className="h-8 w-8 mx-auto text-slate-400" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">No matching questionnaires</h3>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your filters or create a brand-new questionnaire tailored to your scenario.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2.5">
            {(search || statusFilter !== "all" || tab !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setTab("all");
                }}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset filters
              </button>
            )}
            <Link
              to="/questionnaires/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Questionnaire
            </Link>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete questionnaire?"
        message={`This permanently removes "${deleteTarget?.title}" and all ${
          deleteTarget?.response_count || 0
        } saved responses attached to it. Consider archiving instead if you want to keep historical records.`}
        confirmLabel="Delete permanently"
        loading={Boolean(deleteTarget && busyId === deleteTarget.questionnaire_id)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
