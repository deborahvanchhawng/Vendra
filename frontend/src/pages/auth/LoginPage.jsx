import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, UserCheck, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../api/client';
import ThemedBackground from '../../components/common/ThemedBackground';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(email, password);
      showToast(`Welcome back, ${data.user.name}!`);
      navigate(data.user.role === 'employee' ? '/dashboard/tasks' : '/dashboard');
    } catch (err) {
      setError(getApiError(err, 'Invalid login credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoLogin = async (demoEmail) => {
    setError('');
    setSubmitting(true);
    try {
      const data = await login(demoEmail, 'password123');
      showToast(`Signed in as ${data.user.name}`);
      navigate(data.user.role === 'employee' ? '/dashboard/tasks' : '/dashboard');
    } catch (err) {
      setError(getApiError(err, 'Demo login failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#F5F2EB] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <ThemedBackground
        variant="light"
        className="fixed inset-0 z-0 opacity-75"
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }}
      />
      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-block">
          <span className="font-display font-bold text-4xl tracking-[0.08em] uppercase text-[#171614]">
            VENDRA
          </span>
        </Link>
        <h1 className="mt-3 font-display text-3xl font-semibold text-[#171614]">
          Sign in to AutoCommerce
        </h1>
        <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[#6E675D]">
          Live Inventory · AI DMs · Verified Orders
        </p>
      </div>

      <div className="relative z-10 mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm py-8 px-6 sm:px-8 border border-[#DFD8CA] shadow-lg space-y-6">
          {error && (
            <div className="bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8F877B] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@vendra.shop"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#171614] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8F877B] absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 bg-[#171614] hover:bg-[#2E2B27] disabled:opacity-60 text-[#F5F2EB] font-semibold uppercase tracking-[0.14em] py-3 text-xs transition"
            >
              {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="border-t border-[#DFD8CA] pt-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6E675D] text-center mb-3">
              Instant Demo Accounts
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickDemoLogin('owner@vendra.shop')}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-white border border-[#DFD8CA] hover:border-[#171614] text-xs font-semibold text-[#171614] transition"
              >
                <Shield className="w-3.5 h-3.5" /> Demo Manager
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickDemoLogin('staff@vendra.shop')}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-white border border-[#DFD8CA] hover:border-[#171614] text-xs font-semibold text-[#171614] transition"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-700" /> Demo Employee
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-[#6E675D]">
            New local business?{' '}
            <Link to="/register" className="font-semibold text-[#171614] hover:underline">
              Create your store account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
