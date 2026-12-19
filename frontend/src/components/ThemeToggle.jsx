import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

const META = {
  system: { label: "System theme", Icon: Monitor },
  light: { label: "Light theme", Icon: Sun },
  dark: { label: "Dark theme", Icon: Moon },
};

export default function ThemeToggle({ className = "" }) {
  const { theme, cycleTheme } = useTheme();
  const { label, Icon } = META[theme] || META.system;

  return (
    <button
      type="button"
      onClick={cycleTheme}
      title={`Theme: ${theme} (click to switch)`}
      aria-label={`Theme: ${theme}. Click to cycle light, dark, or system.`}
      className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-line bg-white px-2.5 py-2 font-display text-xs font-semibold text-ink hover:bg-sand transition-colors ${className}`}
    >
      <Icon className="h-4 w-4 text-coral shrink-0" />
      <span className="hidden sm:inline capitalize">{theme}</span>
    </button>
  );
}
