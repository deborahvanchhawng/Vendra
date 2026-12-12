import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../api/client';
import ThemedBackground from '../../components/common/ThemedBackground';

const CATEGORIES = ['Thrift Shop', 'Cafe', 'Boutique', 'Clothing Store', 'Other'];

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    businessName: '',
    businessCategory: 'Boutique',
    seedSampleData: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(form);
      showToast('Business account created successfully!');
      navigate('/dashboard');
    } catch (err) {
      setError(getApiError(err, 'Registration failed.'));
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
      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-lg text-center">
        <Link to="/" className="inline-block">
          <span className="font-display font-bold text-4xl tracking-[0.08em] uppercase text-[#171614]">
            VENDRA
          </span>
        </Link>
        <h1 className="mt-3 font-display text-3xl font-semibold text-[#171614]">
          Create your business account
        </h1>
        <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[#6E675D]">
          Set up AutoCommerce in under a minute
        </p>
      </div>

      <div className="relative z-10 mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm py-8 px-6 sm:px-8 border border-[#DFD8CA] shadow-lg">
          {error && (
            <div className="mb-4 bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                  Owner Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Aria Deshmukh"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98200 12345"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                  Business Name
                </label>
                <input
                  type="text"
                  required
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  placeholder="Urban Thread Co."
                  className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                  Business Category
                </label>
                <select
                  value={form.businessCategory}
                  onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@yourstore.com"
                className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 bg-[#F5F2EB] border border-[#DFD8CA] cursor-pointer">
              <input
                type="checkbox"
                checked={form.seedSampleData}
                onChange={(e) => setForm({ ...form, seedSampleData: e.target.checked })}
                className="mt-0.5 text-[#171614]"
              />
              <span className="text-xs text-[#544E46]">
                <strong className="text-[#171614] block">Include starter demo products & orders</strong>
                Preload sample inventory, DM threads, and orders so you can test AI automation right away.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 bg-[#171614] hover:bg-[#2E2B27] disabled:opacity-60 text-[#F5F2EB] font-semibold uppercase tracking-[0.14em] py-3 text-xs transition"
            >
              {submitting ? 'Creating workspace...' : 'Create Store Account'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#6E675D]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#171614] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
