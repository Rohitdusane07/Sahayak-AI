import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import LandingPage from '@/pages/LandingPage';
import PublicCompanyChatPage from '@/pages/PublicCompanyChatPage';
import AuthPage from '@/pages/AuthPage';
import DashboardLayout from '@/layouts/DashboardLayout';
import OverviewPage from '@/pages/dashboard/OverviewPage';
import ChatbotPage from '@/pages/dashboard/ChatbotPage';
import KnowledgeBasePage from '@/pages/dashboard/KnowledgeBasePage';
import DocumentsPage from '@/pages/dashboard/DocumentsPage';
import LeadsPage from '@/pages/dashboard/LeadsPage';
import ConversationsPage from '@/pages/dashboard/ConversationsPage';
import SupportPage from '@/pages/dashboard/SupportPage';
import AnalyticsPage from '@/pages/dashboard/AnalyticsPage';
import SettingsPage from '@/pages/dashboard/SettingsPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-night-950 text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-accent-cyan" /> Loading workspace…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/c/:slug" element={<PublicCompanyChatPage />} />
            <Route path="/login" element={<AuthPage initialMode="login" />} />
            <Route path="/register" element={<AuthPage initialMode="register" />} />
            <Route
              path="/app"
              element={
                <RequireAuth>
                  <DashboardLayout />
                </RequireAuth>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="chat" element={<ChatbotPage />} />
              <Route path="knowledge" element={<KnowledgeBasePage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="leads" element={<LeadsPage />} />
              <Route path="conversations" element={<ConversationsPage />} />
              <Route path="support" element={<SupportPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
