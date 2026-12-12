import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import DashboardLayout from './components/layout/DashboardLayout';
import OverviewPage from './pages/dashboard/OverviewPage';
import InventoryPage from './pages/dashboard/InventoryPage';
import AiAssistantPage from './pages/dashboard/AiAssistantPage';
import OrdersPage from './pages/dashboard/OrdersPage';
import EmployeeTasksPage from './pages/dashboard/EmployeeTasksPage';
import ShoppingTrackerPage from './pages/dashboard/ShoppingTrackerPage';
import AnalyticsPage from './pages/dashboard/AnalyticsPage';
import SettingsPage from './pages/dashboard/SettingsPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F2EB] text-xs uppercase tracking-[0.14em] text-[#6E675D]">
        Loading Vendra workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function ManagerRoute({ children }) {
  const { user } = useAuth();
  if (user?.role !== 'manager') {
    return <Navigate to="/dashboard/tasks" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route
                index
                element={
                  <ManagerRoute>
                    <OverviewPage />
                  </ManagerRoute>
                }
              />
              <Route path="inventory" element={<InventoryPage />} />
              <Route
                path="ai-assistant"
                element={
                  <ManagerRoute>
                    <AiAssistantPage />
                  </ManagerRoute>
                }
              />
              <Route
                path="orders"
                element={
                  <ManagerRoute>
                    <OrdersPage />
                  </ManagerRoute>
                }
              />
              <Route path="tasks" element={<EmployeeTasksPage />} />
              <Route
                path="shopping-tracker"
                element={
                  <ManagerRoute>
                    <ShoppingTrackerPage />
                  </ManagerRoute>
                }
              />
              <Route
                path="analytics"
                element={
                  <ManagerRoute>
                    <AnalyticsPage />
                  </ManagerRoute>
                }
              />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
