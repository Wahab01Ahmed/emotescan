import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Flame, Lock, Sparkles, Sun } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "../components/ThemeToggle";

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Could not sign in. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-sand border-r-2 border-line p-10">
        <Link to="/" className="flex items-center gap-2.5 w-fit">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral border-2 border-coral border-b-[4px] border-b-coral-dark text-white">
            <Sun className="w-5 h-5" />
          </span>
          <span className="font-display text-2xl font-bold text-ink">EmoteScan</span>
        </Link>

        <div className="space-y-5 max-w-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-soft border-2 border-coral/30 px-3 py-1 font-display text-xs font-semibold text-coral">
            <Flame className="w-3.5 h-3.5" />
            Welcome back
          </span>
          <h2 className="text-4xl font-bold leading-tight text-ink">
            Pick up your daily check-in right where you left off.
          </h2>
          <p className="text-sm font-semibold text-[#665B50] leading-relaxed">
            No pressure, no fake 100% verdicts — just a quick read on how today
            feels and how your week is trending.
          </p>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-3 rounded-2xl bg-white border-2 border-line px-4 py-3 text-sm font-bold text-ink">
              <Sparkles className="w-4 h-4 text-amberbrand-dark shrink-0" />
              6 deep templates + custom builder
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-white border-2 border-line px-4 py-3 text-sm font-bold text-ink">
              <Lock className="w-4 h-4 text-skybrand shrink-0" />
              100% local hybrid-ml-v2 engine
            </div>
          </div>
        </div>

        <p className="text-xs font-semibold text-[#8A7F73]">
          Self-reflection tool only — not a clinical diagnosis.
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col p-6 sm:p-10">
        <div className="flex justify-end mb-4"><ThemeToggle /></div>
        <div className="flex-1 flex flex-col items-center justify-center">
        <div className="w-full max-w-md animate-fade-up">
          <div className="flex items-center justify-between mb-8 lg:hidden">
            <Link to="/" className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-coral text-white">
                <Sun className="w-4 h-4" />
              </span>
              <span className="font-display text-xl font-bold text-ink">EmoteScan</span>
            </Link>
            <Link to="/" className="text-xs font-bold text-[#6E6358] hover:text-ink">
              Back home
            </Link>
          </div>

          <div className="card-tactile p-7 sm:p-8 shadow-card">
            <h1 className="text-3xl font-bold text-ink">Sign in</h1>
            <p className="text-sm font-semibold text-[#6E6358] mt-1">
              Good to see you again. Let&rsquo;s check in.
            </p>

            {error && (
              <div className="mt-5 rounded-2xl border-2 border-coral/40 bg-coral-soft px-4 py-3 text-sm font-bold text-[#A62E14]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#6E6358] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-2xl border-2 border-line bg-cream px-4 py-3 text-sm font-bold text-ink placeholder:text-[#A3988C] focus:border-skybrand focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#6E6358] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-2xl border-2 border-line bg-cream px-4 py-3 pr-11 text-sm font-bold text-ink placeholder:text-[#A3988C] focus:border-skybrand focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#7A6F64] hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-coral w-full py-3.5 text-base mt-2"
              >
                {submitting ? "Signing in..." : "Sign in"}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-sm font-semibold text-[#6E6358]">
              New to EmoteScan?{" "}
              <Link
                to="/register"
                className="font-display font-semibold text-skybrand-dark hover:underline"
              >
                Create a free account
              </Link>
            </p>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
