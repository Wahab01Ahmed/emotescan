import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Flame,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { EmotionBadge } from "../components/EmotionBadge";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";

function computeStreak(feedback = []) {
  const days = new Set(feedback.map((item) => item.date).filter(Boolean));
  if (days.size === 0) return 0;
  let streak = 0;
  const cursor = new Date();
  const todayKey = cursor.toISOString().slice(0, 10);
  if (!days.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest("/api/dashboard/summary");
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err.message || "Failed to load dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const stats = data?.stats || {};
  const recent = data?.recent_feedback || [];
  const templates = data?.templates || [];
  const customList = data?.my_questionnaires || [];

  const streak = useMemo(() => computeStreak(recent), [recent]);
  const xp = (stats.responses_collected || 0) * 25;

  return (
    <AppShell
      title={`Hey, ${user?.full_name?.split(" ")[0] || "there"}`}
      subtitle="Ready for a 30-second self check-in?"
      actions={
        <Link to="/questionnaires/new" className="btn-coral py-2 px-4 text-xs sm:text-sm">
          <Plus className="h-4 w-4" />
          New check-in
        </Link>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card-tactile h-28 animate-pulse bg-sand/70" />
          ))}
        </div>
      ) : error ? (
        <div className="card-tactile border-coral/50 bg-coral-soft p-6 text-sm font-bold text-[#A62E14]">
          {error}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Playful Rhythm Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card-tactile p-5 flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-coral-soft text-coral border-2 border-coral/30">
                <Flame className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#7A6F64]">
                  Current rhythm
                </p>
                <p className="font-display text-2xl font-bold text-ink">
                  {streak} {streak === 1 ? "day" : "days"}
                </p>
              </div>
            </div>

            <div className="card-tactile p-5 flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amberbrand-soft text-[#9E6700] border-2 border-amberbrand/30">
                <Award className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#7A6F64]">
                  Reflection XP
                </p>
                <p className="font-display text-2xl font-bold text-ink">{xp} XP</p>
              </div>
            </div>

            <div className="card-tactile p-5 flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-skybrand-soft text-skybrand-dark border-2 border-skybrand/30">
                <TrendingUp className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#7A6F64]">
                  Check-ins logged
                </p>
                <p className="font-display text-2xl font-bold text-ink">
                  {stats.responses_collected ?? 0}
                </p>
              </div>
            </div>
          </div>

          {/* Starter Templates */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-coral" />
                <h2 className="text-xl font-bold text-ink">Quick-start templates</h2>
              </div>
              <Link
                to="/questionnaires"
                className="text-xs font-extrabold text-skybrand-dark hover:underline inline-flex items-center gap-1"
              >
                See all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {templates.slice(0, 3).map((tpl) => (
                <div
                  key={tpl.questionnaire_id}
                  className="card-tactile p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <span className="inline-block rounded-full bg-skybrand-soft px-2.5 py-0.5 font-display text-[11px] font-semibold text-skybrand-dark">
                      {tpl.question_count} prompts
                    </span>
                    <h3 className="mt-2.5 text-lg font-bold text-ink">{tpl.title}</h3>
                    {tpl.description && (
                      <p className="mt-1 text-xs font-semibold text-[#6E6358] line-clamp-2">
                        {tpl.description}
                      </p>
                    )}
                  </div>
                  <Link
                    to={`/questionnaires/${tpl.questionnaire_id}/take`}
                    className="btn-sky w-full py-2.5 text-xs"
                  >
                    Start check-in
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </section>

          {/* Recent Reflections + Custom Decks */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 card-tactile p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-ink">Recent check-ins</h2>
                <Link
                  to="/history"
                  className="text-xs font-extrabold text-coral hover:underline"
                >
                  Full timeline
                </Link>
              </div>
              {recent.length === 0 ? (
                <div className="rounded-2xl bg-sand p-6 text-center">
                  <p className="font-display text-base font-semibold text-ink">
                    No check-ins yet
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#6E6358]">
                    Pick a template above to log your first +25 XP.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {recent.map((item) => (
                    <Link
                      key={item.response_id}
                      to={`/results/${item.response_id}`}
                      className="flex items-center justify-between gap-3 py-3 hover:bg-sand/60 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">
                          {item.questionnaire_title}
                        </p>
                        <p className="text-xs font-semibold text-[#7A6F64]">{item.date}</p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <EmotionBadge label={item.emotion_label} />
                        {item.confidence != null && (
                          <span className="text-xs font-extrabold text-[#6E6358]">
                            {item.confidence}%
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 card-tactile p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-ink">Your custom decks</h2>
                <Link
                  to="/questionnaires/new"
                  className="text-xs font-extrabold text-skybrand-dark hover:underline"
                >
                  Create
                </Link>
              </div>
              {customList.length === 0 ? (
                <div className="rounded-2xl bg-sand p-6 text-center">
                  <p className="font-display text-base font-semibold text-ink">
                    Make it yours
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#6E6358]">
                    Build a custom check-in for exams, workouts, or evenings.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {customList.slice(0, 4).map((q) => (
                    <Link
                      key={q.questionnaire_id}
                      to={`/questionnaires/${q.questionnaire_id}/take`}
                      className="flex items-center justify-between rounded-2xl border-2 border-line bg-cream px-4 py-3 hover:border-skybrand transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{q.title}</p>
                        <p className="text-xs font-semibold text-[#7A6F64]">
                          {q.question_count} prompts · {q.status}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#7A6F64] shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
