import { STATUS_META, getEmotionMeta } from "../lib/emotions";

export function EmotionBadge({ label, size = "sm" }) {
  const meta = getEmotionMeta(label);
  const pad = size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset ring-black/5 ${pad} ${meta.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const key = String(status || "draft").toLowerCase();
  const meta = STATUS_META[key] || STATUS_META.draft;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.classes}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function ScoreBar({ label, score, isDominant = false }) {
  const meta = getEmotionMeta(label);
  const pct = Math.max(0, Math.min(100, Math.round((Number(score) || 0) * 1000) / 10));
  const isTrace = pct > 0 && pct < 5;

  return (
    <div className="group">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className={`inline-flex items-center gap-2 font-semibold ${isDominant ? "text-slate-900 dark:text-[#faf6f0]" : "text-slate-600 dark:text-[#d6c9bc]"}`}>
          <span className={`h-2 w-2 rounded-full ${meta.dot} ${isDominant ? "ring-2 ring-offset-1 ring-slate-200" : "opacity-80"}`} />
          {meta.label}
          {isDominant && (
            <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              Primary
            </span>
          )}
        </span>
        <span
          className={`tabular-nums font-semibold ${
            isDominant ? "text-slate-900 dark:text-[#faf6f0]" : isTrace ? "text-slate-400 dark:text-[#9c9084]" : "text-slate-600 dark:text-[#d6c9bc]"
          }`}
        >
          {pct.toFixed(1)}%
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#2a241f] ring-1 ring-inset ring-slate-200/70 dark:ring-[#3a322b]">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${meta.bar} ${
            isDominant ? "opacity-100 shadow-sm" : isTrace ? "opacity-55" : "opacity-85"
          }`}
          style={{ width: pct > 0 ? `${Math.max(pct, 2.5)}%` : "0%" }}
        />
      </div>
    </div>
  );
}

export function RadialConfidence({ percentage = 0, label = "neutral", size = 148 }) {
  const meta = getEmotionMeta(label);
  const value = Math.max(0, Math.min(100, Number(percentage) || 0));
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center rounded-full bg-white/80 shadow-soft ring-1 ring-slate-200/60"
      style={{ width: size + 16, height: size + 16 }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={meta.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
          {Math.round(value)}%
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mt-0.5">
          Confidence
        </span>
      </div>
    </div>
  );
}
