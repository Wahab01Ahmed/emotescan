import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const linkClass = (path) =>
    `px-3 py-1.5 rounded-md text-sm font-medium transition ${
      location.pathname === path
        ? "bg-blue-700 text-white"
        : "text-blue-100 hover:bg-blue-500/40 hover:text-white"
    }`;

  return (
    <header className="bg-blue-600 text-white shadow-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link to="/dashboard" className="text-lg font-bold tracking-tight">
          EmoteScan
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          <Link to="/dashboard" className={linkClass("/dashboard")}>
            Dashboard
          </Link>
          <Link to="/questionnaires" className={linkClass("/questionnaires")}>
            My Questionnaires
          </Link>
          <Link to="/history" className={linkClass("/history")}>
            History
          </Link>
          <span className="hidden md:inline-block h-5 w-px bg-blue-400 mx-2" />
          <span className="hidden md:inline-block text-xs text-blue-100 mr-1">
            {user?.full_name}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-md text-sm font-medium text-blue-100 hover:bg-blue-700 hover:text-white transition"
          >
            Logout
          </button>
        </nav>
      </div>
    </header>
  );
}
