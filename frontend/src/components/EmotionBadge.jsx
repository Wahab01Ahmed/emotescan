import { useEffect, useState } from "react";
import { STATUS_META, getEmotionMeta } from "../lib/emotions";

export function EmotionBadge({ label, size = "sm" }) {
  const meta = getEmotionMeta(label);
  const pad = size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset ring-black/10 dark:ring-white/15 dark:brightness-90 ${pad} ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const key = String(status || "draft").toLowerCase();
  const meta = STATUS_META[key] || STATUS_META.draft;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold dark:brightness-90 ${meta.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function ScoreBar({ label, score, isDominant = false }) {
  const meta = getEmotionMeta(label);
  const pct = Math.max(0, Math.min(100, Math.round((Number(score) || 0) * 1000) / 10));
  const isTrace = pct > 0 && pct < 5;
  const [isDark, setIsDark] = useState(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );

  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains("dark"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const labelColor = isDark
    ? isDominant
      ? "#faf6f0"
      : "#d6c9bc"
    : isDominant
      ? "#1f1a16"
      : "#4f463e";

  const pctColor = isDark
    ? isDominant
      ? "#faf6f0"
      : isTrace
        ? "#9c9084"
        : "#d6c9bc"
    : isDominant
      ? "#1f1a16"
      : isTrace
        ? "#6e6257"
        : "#4f463e";

  const trackBg = isDark ? "#2a241f" : "#eae2d6";
  const trackBorder = isDark ? "#3a322b" : "#d8cec0";

  return (
    <div className="group">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-2 font-semibold" style={{ color: labelColor }}>
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: meta.stroke,
              boxShadow: isDominant
                ? `0 0 0 2px ${isDark ? "#1c1815" : "#fffdf9"}, 0 0 0 3.5px ${meta.stroke}`
                : "none",
            }}
          />
          <span style={{ color: labelColor }}>{meta.label}</span>
          {isDominant && (
            <span className="rounded-md bg-[#262320] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#fffdf9] dark:bg-[#faf6f0] dark:text-[#1c1815]">
              Primary
            </span>
          )}
        </span>
        <span className="tabular-nums font-semibold" style={{ color: pctColor }}>
          {pct.toFixed(1)}%
        </span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full"
        style={{
          backgroundColor: trackBg,
          border: `1px solid ${trackBorder}`,
        }}
      >
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: pct > 0 ? `${Math.max(pct, 2.5)}%` : "0%",
            backgroundColor: meta.stroke,
            opacity: isDominant ? 0.95 : isTrace ? 0.65 : 0.85,
          }}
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
      className="relative inline-flex items-center justify-center rounded-full bg-white/80 shadow-soft ring-1 ring-slate-200/60 dark:bg-[#24201c] dark:ring-[#3a322b]"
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
        <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-[#faf6f0]">
          {Math.round(value)}%
        </span>
        <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500 dark:text-[#c5b9ac]">
          Confidence
        </span>
      </div>
    </div>
  );
}
