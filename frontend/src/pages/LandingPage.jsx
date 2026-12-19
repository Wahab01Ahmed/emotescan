import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  ChevronDown,
  Flame,
  HeartHandshake,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "../components/ThemeToggle";

const MINI_QUESTIONS = [
  {
    id: "energy",
    prompt: "How's your battery level right now?",
    options: [
      { id: "charged", label: "Charged & ready", emoji: "☀️", mood: "happy" },
      { id: "steady", label: "Pretty steady", emoji: "🌿", mood: "calm" },
      { id: "stretched", label: "A bit stretched", emoji: "⚡", mood: "stressed" },
      { id: "low", label: "Running on low", emoji: "🌧️", mood: "sad" },
    ],
  },
  {
    id: "mind",
    prompt: "What's taking up the most headspace?",
    options: [
      { id: "clear", label: "Pretty clear sky", emoji: "🌤️", mood: "calm" },
      { id: "excited", label: "Something fun ahead", emoji: "🎉", mood: "happy" },
      { id: "deadlines", label: "Deadlines & tasks", emoji: "📚", mood: "stressed" },
      { id: "whatifs", label: "Overthinking 'what ifs'", emoji: "💭", mood: "anxious" },
    ],
  },
];

const VIBE_RESULTS = {
  happy: {
    label: "Upbeat & Bright",
    accent: "bg-amberbrand-soft border-amberbrand text-[#8C5A00]",
    bar: "bg-amberbrand",
    note: "Looks like good momentum today. Logging wins helps you notice what actually fuels your best days.",
  },
  calm: {
    label: "Calm-ish & Grounded",
    accent: "bg-skybrand-soft border-skybrand text-[#0B5A94]",
    bar: "bg-skybrand",
    note: "Steady energy is underrated. Check in later tonight to see if it holds up through the evening.",
  },
  stressed: {
    label: "Leaning Stressed",
    accent: "bg-coral-soft border-coral text-[#A62E14]",
    bar: "bg-coral",
    note: "Totally fair if a lot is on your plate. A 30-second check-in helps separate real pressure from background noise.",
  },
  anxious: {
    label: "A Little Anxious",
    accent: "bg-[#F3EFFF] border-[#8B6CFF] text-[#4B2EC4]",
    bar: "bg-[#8B6CFF]",
    note: "When your brain is looping, putting it in one quick note takes away half the power.",
  },
  sad: {
    label: "Running Low Today",
    accent: "bg-[#EEF2FF] border-[#5B7CFA] text-[#2842A8]",
    bar: "bg-[#5B7CFA]",
    note: "No need to force a smile here. Some days are just quiet, low-battery days — and that's worth tracking too.",
  },
};

const FAQS = [
  {
    q: "Is EmoteScan a clinical or medical diagnosis tool?",
    a: "Nope! EmoteScan is a friendly self-reflection app. Think of it like a smart mood journal that notices patterns with you — never a doctor, therapist, or 100% verdict.",
  },
  {
    q: "Do my notes get sent to ChatGPT or third-party AI APIs?",
    a: "Zero external AI APIs. Your check-ins are analyzed locally by our offline hybrid ML engine (hybrid-ml-v2) running directly inside our Flask backend.",
  },
  {
    q: "Why does it sometimes say 'Mixed signals' instead of guessing?",
    a: "Because real feelings are messy. Instead of confidently slapping a fake label on an ambiguous note, EmoteScan flags low-confidence or tied signals honestly.",
  },
  {
    q: "Can I make my own questionnaires?",
    a: "Yes. Use our 6 built-in deep templates (8–10 questions each) or build custom check-ins mixing Likert sliders, multiple choice, and free-text notes.",
  },
];

function MiniVibeCheck() {
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState([]);

  const isDone = step >= MINI_QUESTIONS.length;
  const progress = isDone ? 100 : (step / MINI_QUESTIONS.length) * 100;

  const choose = (opt) => {
    setPicks((prev) => [...prev, opt]);
    setStep((s) => s + 1);
  };

  const reset = () => {
    setPicks([]);
    setStep(0);
  };

  const resultMood = isDone ? picks[1]?.mood || picks[0]?.mood || "calm" : "calm";
  const vibe = VIBE_RESULTS[resultMood];

  return (
    <div className="card-tactile p-5 sm:p-6 shadow-card">
      <div className="flex items-center justify-between gap-3 mb-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-soft px-3 py-1 font-display text-xs font-semibold text-coral">
          <Sparkles className="w-3.5 h-3.5" />
          Try a 10-second vibe check
        </span>
        <span className="text-xs font-bold text-[#7A6F64]">
          {isDone ? "Done!" : `${step + 1} of ${MINI_QUESTIONS.length}`}
        </span>
      </div>

      <div className="h-3 w-full rounded-full bg-sand overflow-hidden mb-5 border border-line">
        <div
          className="h-full rounded-full bg-coral transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      {!isDone ? (
        <div key={MINI_QUESTIONS[step].id} className="animate-pop-in">
          <h3 className="text-xl font-bold text-ink mb-4">
            {MINI_QUESTIONS[step].prompt}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MINI_QUESTIONS[step].options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => choose(opt)}
                className="tile-choice flex items-center gap-3 font-bold text-ink hover:border-skybrand hover:border-b-skybrand-dark hover:bg-skybrand-soft/60"
              >
                <span className="text-xl leading-none">{opt.emoji}</span>
                <span className="text-sm">{opt.label}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs font-semibold text-[#8A7F73]">
            No signup needed — just tap what feels closest right now.
          </p>
        </div>
      ) : (
        <div className="animate-pop-in space-y-4">
          <div className={`rounded-2xl border-2 px-4 py-3 ${vibe.accent}`}>
            <p className="text-xs font-extrabold uppercase tracking-wider opacity-80">
              Best guess (not a verdict!)
            </p>
            <p className="font-display text-2xl font-bold mt-0.5">{vibe.label}</p>
          </div>

          <p className="text-sm font-semibold text-[#524A42] leading-relaxed">
            {vibe.note}
          </p>

          <div className="rounded-2xl bg-sand p-3 border border-line">
            <div className="flex items-center justify-between text-xs font-bold text-[#6E6358] mb-1.5">
              <span>Example blend (demo preview)</span>
              <span>Struct + Text</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white overflow-hidden border border-line">
              <div className={`h-full w-[72%] rounded-full ${vibe.bar}`} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link to="/register" className="btn-coral flex-1 min-w-[180px]">
              Save &amp; start your streak
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button type="button" onClick={reset} className="btn-surface px-4">
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-screen bg-cream text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b-2 border-line bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral border-2 border-coral border-b-[4px] border-b-coral-dark text-white">
              <Sun className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight text-ink">
              EmoteScan
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-bold text-[#6E6358]">
            <a href="#how-it-works" className="hover:text-ink transition-colors">
              How it works
            </a>
            <a href="#science" className="hover:text-ink transition-colors">
              Under the hood
            </a>
            <a href="#faq" className="hover:text-ink transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Link to="/dashboard" className="btn-coral py-2 px-4 text-xs sm:text-sm">
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex rounded-xl px-3.5 py-2 font-display text-sm font-semibold text-[#5E544A] hover:bg-sand transition-colors"
                >
                  Sign in
                </Link>
                <Link to="/register" className="btn-coral py-2 px-4 text-xs sm:text-sm">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-amberbrand-soft border-2 border-amberbrand/40 px-3.5 py-1.5 font-display text-xs font-semibold text-[#8C5A00]">
              <Flame className="w-3.5 h-3.5 text-coral" />
              Zero guilt. Zero creepy AI APIs. Just honest check-ins.
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight text-ink">
              Get to know your mood in{" "}
              <span className="text-coral">fun, 30-second</span> check-ins.
            </h1>

            <p className="text-base sm:text-lg font-semibold text-[#5F554B] leading-relaxed max-w-xl">
              Not a robotic diagnosis — a playful daily rhythm that helps you spot
              what drains you, what steadies you, and when your signals are just
              mixed.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={user ? "/dashboard" : "/register"} className="btn-coral px-6 py-3.5 text-base">
                {user ? "Go to my workspace" : "Start for free"}
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!user && (
                <Link to="/login" className="btn-surface px-6 py-3.5 text-base">
                  I have an account
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-bold text-[#7A6F64]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-skybrand" />
                Private by design
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-coral" />
                100% offline ML engine
              </span>
              <span className="inline-flex items-center gap-1.5">
                <HeartHandshake className="w-3.5 h-3.5 text-amberbrand-dark" />
                Built for self-reflection
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 animate-slide-in">
            <MiniVibeCheck />
          </div>
        </div>
      </section>

      {/* Credibility Strip */}
      <section className="border-y-2 border-line bg-sand/70">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <p className="font-display text-3xl font-bold text-coral">hybrid-ml-v2</p>
            <p className="text-xs font-bold text-[#6E6358] mt-1">Offline dual-model engine</p>
          </div>
          <div>
            <p className="font-display text-3xl font-bold text-skybrand-dark">93.9%</p>
            <p className="text-xs font-bold text-[#6E6358] mt-1">Structured Macro-F1 (held-out)</p>
          </div>
          <div>
            <p className="font-display text-3xl font-bold text-ink">92.8%</p>
            <p className="text-xs font-bold text-[#6E6358] mt-1">Text Macro-F1 (tfidf_logreg)</p>
          </div>
          <div>
            <p className="font-display text-3xl font-bold text-amberbrand-dark">24 / 24</p>
            <p className="text-xs font-bold text-[#6E6358] mt-1">Negation &amp; trap checks passed</p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="font-display text-sm font-semibold text-coral uppercase tracking-wider">
            How it works
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-ink mt-2">
            Built to feel light — backed by real math.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card-tactile p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral-soft text-coral border-2 border-coral/30 mb-4">
              <Sparkles className="w-6 h-6" />
            </span>
            <h3 className="text-xl font-bold text-ink">1. Pick a quick check-in</h3>
            <p className="text-sm font-semibold text-[#665B50] mt-2 leading-relaxed">
              Use one of 6 built-in templates or make your own custom mix of
              Likert scales, multiple-choice prompts, and short notes.
            </p>
          </div>

          <div className="card-tactile p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-skybrand-soft text-skybrand-dark border-2 border-skybrand/30 mb-4">
              <Wand2 className="w-6 h-6" />
            </span>
            <h3 className="text-xl font-bold text-ink">2. Get an honest read</h3>
            <p className="text-sm font-semibold text-[#665B50] mt-2 leading-relaxed">
              Our engine blends structured answers with negation-aware text
              scoring — and admits &ldquo;mixed signals&rdquo; whenever things
              are close.
            </p>
          </div>

          <div className="card-tactile p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amberbrand-soft text-[#9E6700] border-2 border-amberbrand/30 mb-4">
              <BarChart3 className="w-6 h-6" />
            </span>
            <h3 className="text-xl font-bold text-ink">3. Spot your patterns</h3>
            <p className="text-sm font-semibold text-[#665B50] mt-2 leading-relaxed">
              Watch your emotional timeline, compare custom vs. template
              check-ins, and build a steady self-awareness habit over time.
            </p>
          </div>
        </div>
      </section>

      {/* Under the Hood */}
      <section id="science" className="mx-auto max-w-6xl px-4 sm:px-6 pb-16 sm:pb-20">
        <div className="rounded-[2rem] border-2 border-line border-b-[6px] bg-white p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-skybrand-soft px-3 py-1 font-display text-xs font-semibold text-skybrand-dark">
              Under the hood
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink">
              Honest probability fusion instead of fake certainty.
            </h2>
            <p className="text-sm sm:text-base font-semibold text-[#5F554B] leading-relaxed">
              Most mood apps either hardcode guesses or ship your diary to an
              external LLM. EmoteScan selects models on calibration
              (<code className="rounded bg-sand px-1.5 py-0.5 text-xs font-mono">val_macro_f1 - 0.25 * val_log_loss</code>)
              and dampens factual, zero-signal notes so &ldquo;attended two
              lectures&rdquo; never tricks the score.
            </p>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-2xl bg-sand border-2 border-line p-4">
              <div className="flex justify-between text-xs font-bold text-[#6E6358] mb-1">
                <span>&ldquo;I am not okay today.&rdquo;</span>
                <span className="text-coral">negation aware</span>
              </div>
              <p className="font-display text-lg font-bold text-ink">
                Leans Sad (97.2%)
              </p>
            </div>
            <div className="rounded-2xl bg-sand border-2 border-line p-4">
              <div className="flex justify-between text-xs font-bold text-[#6E6358] mb-1">
                <span>&ldquo;Waiting for the bus.&rdquo;</span>
                <span className="text-skybrand-dark">neutral OOD safe</span>
              </div>
              <p className="font-display text-lg font-bold text-ink">
                Neutral (90.6%)
              </p>
            </div>
            <div className="rounded-2xl bg-sand border-2 border-line p-4">
              <div className="flex justify-between text-xs font-bold text-[#6E6358] mb-1">
                <span>External AI API calls</span>
                <span className="text-[#16794F]">local only</span>
              </div>
              <p className="font-display text-lg font-bold text-ink">
                0 bytes sent to third parties
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 sm:px-6 pb-20">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-ink">Quick questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q} className="card-tactile overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="font-display text-base font-semibold text-ink">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-[#7A6F64] transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {open && (
                  <p className="px-5 pb-4 text-sm font-semibold text-[#665B50] leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t-2 border-line bg-sand/80">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-coral text-white">
                <Sun className="w-4 h-4" />
              </span>
              <span className="font-display text-lg font-bold text-ink">EmoteScan</span>
            </div>
            <p className="mt-2 max-w-md text-xs font-semibold text-[#7A6F64]">
              EmoteScan provides self-reflection feedback only and is not a
              clinical, psychological, or medical diagnostic tool.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs font-bold text-[#6E6358]">
            <a href="#how-it-works" className="hover:text-ink">How it works</a>
            <a href="#science" className="hover:text-ink">Under the hood</a>
            <Link to="/login" className="hover:text-ink">Sign in</Link>
            <Link to="/register" className="hover:text-ink">Create account</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
