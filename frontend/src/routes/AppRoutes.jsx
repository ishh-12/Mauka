import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import MainLayout from '../layouts/MainLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import LoadingScreen from '../components/common/LoadingScreen.jsx';

// Public pages
const LandingPage = lazy(() => import('../pages/landing/LandingPage.jsx'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage.jsx'));

// App pages
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage.jsx'));
const ProfilePage = lazy(() => import('../pages/profile/ProfilePage.jsx'));
const OnboardingPage = lazy(() => import('../pages/onboarding/OnboardingPage.jsx'));
const JobsPage = lazy(() => import('../pages/jobs/JobsPage.jsx'));
const JobDetailPage = lazy(() => import('../pages/jobs/JobDetailPage.jsx'));
const ResumeStudioPage = lazy(() => import('../pages/resume/ResumeStudioPage.jsx'));
const ApplicationsPage = lazy(() => import('../pages/applications/ApplicationsPage.jsx'));
const ApplicationDetailPage = lazy(() => import('../pages/applications/ApplicationDetailPage.jsx'));
const PermissionsPage = lazy(() => import('../pages/permissions/PermissionsPage.jsx'));
const AgentActivityPage = lazy(() => import('../pages/dashboard/AgentActivityPage.jsx'));
const AnalyticsPage = lazy(() => import('../pages/analytics/AnalyticsPage.jsx'));
const LinkedInPage = lazy(() => import('../pages/linkedin/LinkedInPage.jsx'));
const PricingPage = lazy(() => import('../pages/pricing/PricingPage.jsx'));
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage.jsx'));

export default function AppRoutes() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/welcome" element={<LandingPage />} />

        <Route element={<AuthLayout />}>
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/linkedin" element={<LinkedInPage />} />
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/jobs/:id" element={<JobDetailPage />} />
            <Route path="/resume" element={<ResumeStudioPage />} />
            <Route path="/applications" element={<ApplicationsPage />} />
            <Route path="/applications/:id" element={<ApplicationDetailPage />} />
            <Route path="/permissions" element={<PermissionsPage />} />
            <Route path="/agent-activity" element={<AgentActivityPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
