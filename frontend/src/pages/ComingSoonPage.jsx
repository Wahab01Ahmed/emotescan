import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";

export default function ComingSoonPage({ title, phase, description }) {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
            {phase}
          </span>
          <h1 className="mt-3 text-xl font-bold text-gray-900">{title}</h1>
          <p className="mt-2 text-sm text-gray-500">{description}</p>
          <Link
            to="/dashboard"
            className="mt-6 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
          >
            Back to Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
