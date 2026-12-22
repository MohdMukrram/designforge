import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AuthModal } from './components/AuthModal';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { ProblemsPage } from './pages/ProblemsPage';
import { LldLabPage } from './pages/LldLabPage';
import { HldLabPage } from './pages/HldLabPage';
import { PatternsPage } from './pages/PatternsPage';
import { RoadmapsPage } from './pages/RoadmapsPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { InterviewPage } from './pages/InterviewPage';
import { AiInterviewRoomPage } from './pages/AiInterviewRoomPage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import { SavedDesignsPage } from './pages/SavedDesignsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { AdminPage } from './pages/AdminPage';
import { SharedDesignPage } from './pages/SharedDesignPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AuthModal />
        <Routes>
          {/* Dedicated Auth Portals (separated from dashboard shell) */}
          <Route path="/login" element={<LoginPage portal="user" initialMode="login" />} />
          <Route path="/signup" element={<LoginPage portal="user" initialMode="signup" />} />
          <Route path="/admin/login" element={<LoginPage portal="admin" initialMode="login" />} />

          {/* Dedicated Separated Admin Panel Shell */}
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/*" element={<AdminPage />} />

          <Route path="/share/:token" element={<SharedDesignPage />} />

          {/* Separated User Panel Shell */}
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/problems" element={<ProblemsPage />} />
            <Route path="/lld" element={<LldLabPage />} />
            <Route path="/lld/:slug" element={<LldLabPage />} />
            <Route path="/hld" element={<HldLabPage />} />
            <Route path="/hld/:slug" element={<HldLabPage />} />
            <Route path="/playground" element={<PlaygroundPage />} />
            <Route path="/patterns" element={<PatternsPage />} />
            <Route path="/roadmaps" element={<RoadmapsPage />} />
            <Route path="/simulator" element={<SimulatorPage />} />
            <Route path="/interview" element={<InterviewPage />} />
            <Route path="/interview-room" element={<AiInterviewRoomPage />} />
            <Route path="/designs" element={<SavedDesignsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
