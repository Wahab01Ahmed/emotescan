import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import ComingSoonPage from "./pages/ComingSoonPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/questionnaires"
          element={
            <ProtectedRoute>
              <ComingSoonPage
                title="Custom Questionnaire Builder & Submissions"
                phase="Phase 3 — Next Step"
                description="Creating, editing, deleting, and submitting Likert/MCQ/text questionnaires will be wired up here next."
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <ComingSoonPage
                title="Emotion History & Trends"
                phase="Phase 4"
                description="Past submissions, confidence breakdowns, and trend charts powered by the hybrid ML engine will appear here."
              />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
