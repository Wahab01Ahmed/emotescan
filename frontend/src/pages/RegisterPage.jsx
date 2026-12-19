import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Sun } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "../components/ThemeToggle";

export default function RegisterPage() {
  const { user, register, login } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await register(fullName.trim(), email.trim(), password, confirmPassword);
      await login(email.trim(), password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Could not create account. Please try again.");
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
          <h2 className="text-4xl font-bold leading-tight text-ink">
            Start spotting your patterns in under a minute.
          </h2>
          <ul className="space-y-3 text-sm font-bold text-[#524A42]">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-coral shrink-0" />
              Save your daily check-ins &amp; trends
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-skybrand shrink-0" />
              Build your own custom questionnaires
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-amberbrand-dark shrink-0" />
              Private, local hybrid-ml-v2 analysis
            </li>
          </ul>
        </div>

        <p className="text-xs font-semibold text-[#8A7F73]">
          Free account · No external AI APIs · Self-reflection only.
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
            <h1 className="text-3xl font-bold text-ink">Create account</h1>
            <p className="text-sm font-semibold text-[#6E6358] mt-1">
              Takes about 20 seconds — no card, no fuss.
            </p>

            {error && (
              <div className="mt-5 rounded-2xl border-2 border-coral/40 bg-coral-soft px-4 py-3 text-sm font-bold text-[#A62E14]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#6E6358] mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Shameer Ahmed"
                  className="w-full rounded-2xl border-2 border-line bg-cream px-4 py-3 text-sm font-bold text-ink placeholder:text-[#A3988C] focus:border-skybrand focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#6E6358] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="reg-email"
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
                  htmlFor="reg-password"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#6E6358] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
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

              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#6E6358] mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="reg-confirm"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-2xl border-2 border-line bg-cream px-4 py-3 text-sm font-bold text-ink placeholder:text-[#A3988C] focus:border-skybrand focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-coral w-full py-3.5 text-base mt-2"
              >
                {submitting ? "Creating account..." : "Create free account"}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-sm font-semibold text-[#6E6358]">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-display font-semibold text-skybrand-dark hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
