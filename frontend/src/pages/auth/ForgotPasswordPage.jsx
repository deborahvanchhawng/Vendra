import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, ArrowLeft } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import ThemedBackground from '../../components/common/ThemedBackground';

export default function ForgotPasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [generatedCodeHint, setGeneratedCodeHint] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      if (data.resetCode) {
        setGeneratedCodeHint(data.resetCode);
        setResetCode(data.resetCode);
      }
      showToast('Reset code generated.');
      setStep(2);
    } catch (err) {
      setError(getApiError(err, 'Could not generate reset code.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { email, resetCode, newPassword });
      showToast('Password updated! Please sign in.');
      navigate('/login');
    } catch (err) {
      setError(getApiError(err, 'Failed to reset password.'));
    } finally {
      setLoading(false);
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
          Reset your password
        </h1>
        <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[#6E675D]">
          {step === 1
            ? 'Enter your account email to receive a reset code'
            : 'Enter your reset code and choose a new password'}
        </p>
      </div>

      <div className="relative z-10 mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm py-8 px-6 sm:px-8 border border-[#DFD8CA] shadow-lg space-y-5">
          {error && (
            <div className="bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          {generatedCodeHint && (
            <div className="bg-[#ECE7DC] border border-[#C9C0B0] px-4 py-3 text-xs text-[#171614]">
              Demo Mode Reset Code: <strong className="font-mono text-sm">{generatedCodeHint}</strong>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@vendra.shop"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] font-semibold uppercase tracking-[0.14em] py-3 text-xs transition"
              >
                <KeyRound className="w-4 h-4" /> {loading ? 'Generating...' : 'Send Reset Code'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                  Reset Code
                </label>
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#544E46] mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#DFD8CA] text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] font-semibold uppercase tracking-[0.14em] py-3 text-xs transition"
              >
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}

          <div className="text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#544E46] hover:text-[#171614]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
