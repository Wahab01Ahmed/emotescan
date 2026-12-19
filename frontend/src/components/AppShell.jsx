import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ClipboardList,
  Flame,
  History,
  Home,
  LogOut,
  Menu,
  PlusCircle,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "./ThemeToggle";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/questionnaires", label: "Check-ins", icon: ClipboardList },
  { to: "/questionnaires/new", label: "Builder", icon: PlusCircle },
  { to: "/history", label: "Trends", icon: History },
];

export default function AppShell({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const isActive = (to) => {
    if (to === "/questionnaires/new") return location.pathname === to;
    if (to === "/questionnaires") {
      return location.pathname.startsWith("/questionnaires") && location.pathname !== "/questionnaires/new";
    }
    return location.pathname.startsWith(to);
  };

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral border-2 border-coral border-b-[4px] border-b-coral-dark text-white">
              <Sun className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-bold text-ink">EmoteScan</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-xl p-1.5 text-[#6E6358] hover:bg-sand"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = isActive(to);
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 font-display text-sm font-semibold transition-all ${
                  active
                    ? "border-skybrand border-b-[4px] border-b-skybrand-dark bg-skybrand-soft text-[#0B5A94]"
                    : "border-transparent text-[#5E544A] hover:bg-sand hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="rounded-2xl bg-amberbrand-soft border-2 border-amberbrand/40 p-3.5">
          <div className="flex items-center gap-2 font-display text-xs font-semibold text-[#8C5A00]">
            <Flame className="h-4 w-4 text-coral shrink-0" />
            Zero-guilt rhythm
          </div>
          <p className="mt-1 text-xs font-semibold text-[#6E5624] leading-relaxed">
            Missed a day? No reset penalty — just tap a quick check-in whenever you&apos;re ready.
          </p>
        </div>
      </div>

      <div className="space-y-2.5 pt-4 border-t-2 border-line">
        {user && (
          <div className="rounded-2xl bg-sand px-3.5 py-2.5 border border-line">
            <p className="truncate font-display text-sm font-semibold text-ink">
              {user.full_name || "Friend"}
            </p>
            <p className="truncate text-xs font-semibold text-[#7A6F64]">{user.email}</p>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="btn-surface w-full py-2.5 text-xs"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col border-r-2 border-line bg-white">
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white border-r-2 border-line">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64 min-h-screen flex flex-col">
        <header className="sticky top-0 z-20 border-b-2 border-line bg-cream/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-xl border-2 border-line bg-white p-2 text-ink hover:bg-sand"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                {title && (
                  <h1 className="truncate font-display text-xl sm:text-2xl font-bold text-ink">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="truncate text-xs font-semibold text-[#7A6F64]">{subtitle}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0"><ThemeToggle />{actions}</div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-7 animate-fade-up">
          {children}
        </main>
      </div>
    </div>
  );
}
