import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";

const emotionStyles = {
  calm: "bg-emerald-50 text-emerald-700",
  happy: "bg-blue-50 text-blue-700",
  anxious: "bg-amber-50 text-amber-700",
  stressed: "bg-red-50 text-red-700",
  sad: "bg-indigo-50 text-indigo-700",
  neutral: "bg-gray-100 text-gray-700",
  uncertain: "bg-gray-100 text-gray-600",
  pending: "bg-gray-100 text-gray-500",
};

const statusStyles = {
  active: "bg-emerald-50 text-emerald-700",
  draft: "bg-amber-50 text-amber-700",
  archived: "bg-gray-100 text-gray-600",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest("/api/dashboard/summary")
      .then((data) => {
        if (active) setSummary(data);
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

  const stats = summary?.stats || {
    total_questionnaires: 0,
    template_count: 0,
    responses_collected: 0,
    avg_confidence: null,
  };

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">
          Welcome back, {user?.full_name} — here&apos;s your live emotion analysis overview
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-semibold text-gray-900">Quick Actions</h2>
            <div className="mt-4 space-y-3">
              <Link
                to="/questionnaires"
                className="block w-full text-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
              >
                + Create New Questionnaire
              </Link>
              <Link
                to="/questionnaires"
                className="block w-full text-center rounded-lg border border-blue-600 px-4 py-2.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 transition"
              >
                Fill a Questionnaire
              </Link>
            </div>

            <dl className="mt-6 pt-5 border-t border-gray-100 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500">My Questionnaires</dt>
                <dd className="font-semibold text-gray-900">{loading ? "—" : stats.total_questionnaires}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Available Templates</dt>
                <dd className="font-semibold text-gray-900">{loading ? "—" : stats.template_count}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Responses Submitted</dt>
                <dd className="font-semibold text-gray-900">{loading ? "—" : stats.responses_collected}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Avg. Confidence</dt>
                <dd className="font-semibold text-gray-900">
                  {loading || stats.avg_confidence === null ? "—" : `${stats.avg_confidence}%`}
                </dd>
              </div>
            </dl>
          </section>

          <section className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-semibold text-gray-900">Recent Emotion Feedback</h2>
            {loading ? (
              <p className="mt-4 text-sm text-gray-400">Loading feedback...</p>
            ) : summary?.recent_feedback?.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs uppercase text-gray-400">
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Questionnaire</th>
                      <th className="py-2 pr-4 font-medium">Detected Emotion</th>
                      <th className="py-2 font-medium text-right">Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {summary.recent_feedback.map((item) => (
                      <tr key={item.response_id}>
                        <td className="py-3 pr-4 text-gray-500 whitespace-nowrap">{item.date}</td>
                        <td className="py-3 pr-4 font-medium text-gray-900">{item.questionnaire_title}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                              emotionStyles[item.emotion_label.toLowerCase()] || emotionStyles.neutral
                            }`}
                          >
                            {item.emotion_label}
                          </span>
                        </td>
                        <td className="py-3 text-right text-gray-700">
                          {item.confidence !== null ? `${item.confidence}%` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-dashed border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-500">
                No responses submitted yet. Once questionnaire submission and emotion analysis are
                connected in Phases 3–4, your predictions will appear here automatically.
              </div>
            )}
          </section>
        </div>

        <section className="mt-6 bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">My Questionnaires</h2>
            <Link to="/questionnaires" className="text-sm font-medium text-blue-600 hover:text-blue-700">
              View all
            </Link>
          </div>
          {loading ? (
            <p className="mt-4 text-sm text-gray-400">Loading questionnaires...</p>
          ) : summary?.my_questionnaires?.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-xs uppercase text-gray-400">
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Questions</th>
                    <th className="py-2 pr-4 font-medium">Created On</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {summary.my_questionnaires.map((q) => (
                    <tr key={q.questionnaire_id}>
                      <td className="py-3 pr-4 font-medium text-gray-900">{q.title}</td>
                      <td className="py-3 pr-4 text-gray-500">{q.question_count}</td>
                      <td className="py-3 pr-4 text-gray-500">{q.created_at}</td>
                      <td className="py-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                            statusStyles[q.status] || statusStyles.draft
                          }`}
                        >
                          {q.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-gray-500">
              You haven&apos;t created any custom questionnaires yet (the builder ships in Phase 3).
            </p>
          )}
        </section>

        <section className="mt-6 bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900">Ready-to-Use Templates (from Database)</h2>
          {loading ? (
            <p className="mt-4 text-sm text-gray-400">Loading templates...</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {summary?.templates?.map((tpl) => (
                <div key={tpl.questionnaire_id} className="rounded-lg border border-gray-200 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-gray-900">{tpl.title}</h3>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                      {tpl.question_count} questions
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{tpl.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
