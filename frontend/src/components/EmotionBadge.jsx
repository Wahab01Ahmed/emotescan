import { STATUS_META, getEmotionMeta } from "../lib/emotions";

export function EmotionBadge({ label, size = "sm" }) {
  const meta = getEmotionMeta(label);
  const pad = size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${pad} ${meta.badge}`}>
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
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className={`font-semibold ${isDominant ? "text-slate-900" : "text-slate-600"}`}>
          {meta.label}
          {isDominant && (
            <span className="ml-2 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              Primary
            </span>
          )}
        </span>
        <span className={`tabular-nums font-semibold ${isDominant ? "text-slate-900" : "text-slate-500"}`}>
          {pct.toFixed(1)}%
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${meta.bar}`}
          style={{ width: `${Math.max(pct, pct > 0 ? 2 : 0)}%` }}
        />
      </div>
    </div>
  );
}

export function RadialConfidence({ percentage = 0, label = "neutral", size = 148 }) {
  const meta = getEmotionMeta(label);
  const value = Math.max(0, Math.min(100, Number(percentage) || 0));
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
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
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          Confidence
        </span>
      </div>
    </div>
  );
}
