import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import Layout from './components/Layout';
import { LoadingScreen } from './components/Account';
import { categories } from './config/navigation';
import { useAuth } from './lib/auth';
import Dashboard from './pages/Dashboard';
import CategoryOverview from './pages/CategoryOverview';
import Welcome from './pages/Welcome';

const pages = {
  '/health/cycle': lazy(() => import('./pages/health/Cycle')),
  '/health/diet': lazy(() => import('./pages/health/Diet')),
  '/health/fitness': lazy(() => import('./pages/health/Fitness')),
  '/mind/meditation': lazy(() => import('./pages/mind/Meditation')),
  '/mind/journal': lazy(() => import('./pages/mind/Journal')),
  '/self-care/skincare': lazy(() => import('./pages/beauty/Skincare')),
  '/self-care/haircare': lazy(() => import('./pages/beauty/Haircare')),
  '/planner/daily': lazy(() => import('./pages/planner/DailyPlanner')),
  '/planner/goals': lazy(() => import('./pages/planner/Goals')),
  '/career/office': lazy(() => import('./pages/career/Office')),
  '/career/growth': lazy(() => import('./pages/career/Growth')),
  '/finance/expenses': lazy(() => import('./pages/finance/Expenses')),
  '/finance/earnings': lazy(() => import('./pages/finance/Earnings')),
  '/finance/investments': lazy(() => import('./pages/finance/Investments')),
  '/finance/reports': lazy(() => import('./pages/finance/Reports')),
  '/finance/documents': lazy(() => import('./pages/finance/Documents')),
  '/profile': lazy(() => import('./pages/Profile')),
};

export default function App() {
  const { ready, user, guest } = useAuth();
  const showWelcome = !user && !guest;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {showWelcome ? (
          <motion.div key="welcome" exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.3 }}>
            {ready ? <Welcome /> : <div className="welcome"><LoadingScreen /></div>}
          </motion.div>
        ) : (
          <motion.div key="app" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
            <AppRoutes />
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/settings" element={<Navigate to="/profile" replace />} />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        {categories.map((c) => (
          <Route key={c.id} path={c.path} element={<CategoryOverview category={c} />} />
        ))}
        {Object.entries(pages).map(([path, Component]) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={null}>
                <Component />
              </Suspense>
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
