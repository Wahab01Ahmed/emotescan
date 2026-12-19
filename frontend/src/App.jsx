import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import QuestionnairesPage from "./pages/QuestionnairesPage";
import QuestionnaireBuilderPage from "./pages/QuestionnaireBuilderPage";
import TakeQuestionnairePage from "./pages/TakeQuestionnairePage";
import ResultPage from "./pages/ResultPage";
import HistoryPage from "./pages/HistoryPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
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
              <QuestionnairesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/questionnaires/new"
          element={
            <ProtectedRoute>
              <QuestionnaireBuilderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/questionnaires/:id/edit"
          element={
            <ProtectedRoute>
              <QuestionnaireBuilderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/questionnaires/:id/take"
          element={
            <ProtectedRoute>
              <TakeQuestionnairePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/results/:responseId"
          element={
            <ProtectedRoute>
              <ResultPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <HistoryPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
