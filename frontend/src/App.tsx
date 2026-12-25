import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { AppShell } from "./app/AppShell";
import { bootstrap } from "./lib/bootstrap";
import { CrashNote, ErrorBoundary } from "./ui/ErrorBoundary";
import { PageFallback } from "./ui/Feedback";

// One chunk per page: a phone only downloads what it opens.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Nutrition = lazy(() => import("./pages/Nutrition"));
const Training = lazy(() => import("./pages/Training"));
const Recovery = lazy(() => import("./pages/Recovery"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Steps = lazy(() => import("./pages/Steps"));

/** The landing is a server page at "/", outside this router. */
function ToLanding() {
  window.location.replace(bootstrap.user ? "/?home=1" : "/");
  return null;
}

/** The server already redirects signed-out visitors; this covers a stale tab. */
function RequireUser() {
  return bootstrap.user ? <AppShell /> : <ToLanding />;
}

function HowItWorksFrame() {
  return bootstrap.user ? <AppShell /> : <Outlet />;
}

export function App() {
  const { key } = useLocation();
  return (
    <ErrorBoundary resetKey={key} fallback={<div className="page pt-6"><CrashNote /></div>}>
      <Suspense fallback={<div className="page pt-6"><PageFallback /></div>}>
        <Routes>
          <Route index element={bootstrap.user ? <Navigate to="/dashboard" replace /> : <ToLanding />} />
          <Route path="welcome" element={<ToLanding />} />
          <Route path="start" element={<Onboarding />} />
          <Route element={<HowItWorksFrame />}>
            <Route path="how-it-works" element={<HowItWorks />} />
          </Route>
          <Route element={<RequireUser />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="nutrition" element={<Nutrition />} />
            <Route path="training" element={<Training />} />
            <Route path="recovery" element={<Recovery />} />
            <Route path="steps" element={<Steps />} />
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
