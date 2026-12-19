export const CORE_EMOTIONS = [
  "happy",
  "calm",
  "neutral",
  "sad",
  "anxious",
  "stressed",
];

export const EMOTION_META = {
  happy: {
    label: "Happy",
    description: "Positive momentum & optimism",
    badge: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
    stroke: "#0ea5e9",
    surface: "from-sky-50 to-white border-sky-200/80",
  },
  calm: {
    label: "Calm",
    description: "Balanced & composed state",
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    stroke: "#10b981",
    surface: "from-emerald-50 to-white border-emerald-200/80",
  },
  neutral: {
    label: "Neutral",
    description: "Steady emotional baseline",
    badge: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    dot: "bg-slate-400",
    bar: "bg-slate-400",
    stroke: "#64748b",
    surface: "from-slate-50 to-white border-slate-200",
  },
  sad: {
    label: "Sad",
    description: "Low energy or heaviness",
    badge: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
    dot: "bg-indigo-500",
    bar: "bg-indigo-500",
    stroke: "#6366f1",
    surface: "from-indigo-50 to-white border-indigo-200/80",
  },
  anxious: {
    label: "Anxious",
    description: "Worry or restless anticipation",
    badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    stroke: "#f59e0b",
    surface: "from-amber-50 to-white border-amber-200/80",
  },
  stressed: {
    label: "Stressed",
    description: "Sustained pressure or overload",
    badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
    stroke: "#f43f5e",
    surface: "from-rose-50 to-white border-rose-200/80",
  },
  uncertain: {
    label: "Uncertain",
    description: "Mixed or subtle signals",
    badge: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
    dot: "bg-violet-500",
    bar: "bg-violet-500",
    stroke: "#8b5cf6",
    surface: "from-violet-50 to-white border-violet-200/80",
  },
  pending: {
    label: "Pending",
    description: "Awaiting analysis",
    badge: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
    dot: "bg-slate-300",
    bar: "bg-slate-300",
    stroke: "#94a3b8",
    surface: "from-slate-50 to-white border-slate-200",
  },
};

export const CATEGORIES = [
  { value: "custom", label: "Custom Scenario" },
  { value: "daily_mood", label: "Daily Mood" },
  { value: "academic_stress", label: "Academic Stress" },
  { value: "workplace", label: "Workplace" },
  { value: "wellbeing", label: "Wellbeing" },
  { value: "general", label: "General" },
];

export const STATUS_META = {
  active: {
    label: "Active",
    classes: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  draft: {
    label: "Draft",
    classes: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    dot: "bg-amber-500",
  },
  archived: {
    label: "Archived",
    classes: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
    dot: "bg-slate-400",
  },
};

const EMOTION_ALIASES = {
  joy: "happy",
  happy: "happy",
  happiness: "happy",
  calm: "calm",
  relaxed: "calm",
  neutral: "neutral",
  sad: "sad",
  sadness: "sad",
  depressed: "sad",
  anxiety: "anxious",
  anxious: "anxious",
  worry: "anxious",
  stress: "stressed",
  stressed: "stressed",
  burnout: "stressed",
  anger: "stressed",
  angry: "stressed",
  uncertain: "uncertain",
  pending: "pending",
};

export function getEmotionMeta(label) {
  const raw = String(label || "pending").trim().toLowerCase();
  const key = EMOTION_ALIASES[raw] || raw;
  return EMOTION_META[key] || EMOTION_META.neutral;
}

export function getCategoryLabel(value) {
  const match = CATEGORIES.find((c) => c.value === value);
  return match ? match.label : "General";
}

export function formatDate(isoString) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return String(isoString).slice(0, 10);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return String(isoString);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getInitials(name) {
  if (!name) return "U";
  const parts = String(name).trim().split(/\s+/);
  return (parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "");
}
