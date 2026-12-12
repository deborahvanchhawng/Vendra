import { useEffect, useState } from 'react';
import { Save, UserPlus, Store, Share2, CreditCard, Shield } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function SettingsPage() {
  const { user, isManager, setBusiness, setUser } = useAuth();
  const { showToast } = useToast();

  const [bizForm, setBizForm] = useState(null);
  const [team, setTeam] = useState([]);
  const [empForm, setEmpForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [acctForm, setAcctForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    currentPassword: '',
    newPassword: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => {
        setBizForm(res.data.business);
        setTeam(res.data.team || []);
      })
      .catch((err) => showToast(getApiError(err), 'error'));
  }, [showToast]);

  const saveBusiness = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/settings/business', bizForm);
      setBusiness(data.business);
      setBizForm(data.business);
      showToast('Business & integration settings saved.');
    } catch (err) {
      showToast(getApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const addTeamMember = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/settings/team', { ...empForm, role: 'employee' });
      setTeam((prev) => [...prev, data.member]);
      setEmpForm({ name: '', email: '', password: '', phone: '' });
      showToast(`Employee account created for ${data.member.name}.`);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const toggleMember = async (member) => {
    try {
      const { data } = await api.patch(`/settings/team/${member.id || member._id}`, {
        isActive: !member.isActive,
      });
      setTeam((prev) =>
        prev.map((m) => ((m.id || m._id) === (data.member.id || data.member._id) ? data.member : m))
      );
      showToast(`Updated ${data.member.name}`);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const saveAccount = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/settings/account', acctForm);
      setUser(data.user);
      setAcctForm((p) => ({ ...p, currentPassword: '', newPassword: '' }));
      showToast('Account settings updated.');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#171614]">Settings</h1>
        <p className="text-sm text-[#6E675D] mt-0.5">
          Manage your business profile, social integrations, payment rules, team, and account.
        </p>
      </div>

      {isManager && bizForm && (
        <form onSubmit={saveBusiness} className="space-y-6">
          {/* Business Profile */}
          <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#DFD8CA] pb-3">
              <Store className="w-4 h-4 text-[#8C7355]" />
              <h2 className="font-display text-xl font-semibold text-[#171614]">Business Profile & Operating Model</h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name</label>
                <input
                  type="text"
                  required
                  value={bizForm.name}
                  onChange={(e) => setBizForm({ ...bizForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={bizForm.category}
                  onChange={(e) => setBizForm({ ...bizForm, category: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {['Thrift Shop', 'Cafe', 'Boutique', 'Clothing Store', 'Other'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Email</label>
                <input
                  type="email"
                  value={bizForm.email || ''}
                  onChange={(e) => setBizForm({ ...bizForm, email: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={bizForm.phone || ''}
                  onChange={(e) => setBizForm({ ...bizForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Operating Model</label>
                <select
                  value={bizForm.operatingModel}
                  onChange={(e) => setBizForm({ ...bizForm, operatingModel: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="hybrid">All 3 Models (Hybrid)</option>
                  <option value="in_built">Model 1: In-Built IG/FB Feature</option>
                  <option value="independent_assistant">Model 2: Independent Thread Assistant</option>
                  <option value="full_management">Model 3: Full Management Website</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Store Address</label>
              <input
                type="text"
                value={bizForm.address || ''}
                onChange={(e) => setBizForm({ ...bizForm, address: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          {/* Payment Rules */}
          <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#DFD8CA] pb-3">
              <CreditCard className="w-4 h-4 text-[#8C7355]" />
              <h2 className="font-display text-xl font-semibold text-[#171614]">Payment & Failed-Payment Rules</h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Store UPI ID</label>
                <input
                  type="text"
                  value={bizForm.paymentSettings?.upiId || ''}
                  onChange={(e) =>
                    setBizForm({
                      ...bizForm,
                      paymentSettings: { ...bizForm.paymentSettings, upiId: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Failed Payment Rule
                </label>
                <select
                  value={bizForm.paymentSettings?.failedPaymentRule || 'auto_cancel'}
                  onChange={(e) =>
                    setBizForm({
                      ...bizForm,
                      paymentSettings: {
                        ...bizForm.paymentSettings,
                        failedPaymentRule: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="auto_cancel">Auto-Cancel & Release Reserved Stock</option>
                  <option value="hold_pending">Hold as Pending Payment</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1 text-sm">
              {[
                { key: 'upiEnabled', label: 'Enable UPI' },
                { key: 'codEnabled', label: 'Enable Cash on Delivery' },
                { key: 'onlinePaymentEnabled', label: 'Enable Online Payment (Razorpay)' },
              ].map((opt) => (
                <label key={opt.key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(bizForm.paymentSettings?.[opt.key])}
                    onChange={(e) =>
                      setBizForm({
                        ...bizForm,
                        paymentSettings: {
                          ...bizForm.paymentSettings,
                          [opt.key]: e.target.checked,
                        },
                      })
                    }
                    className="rounded text-brand-600"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Social Integrations */}
          <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#DFD8CA] pb-3">
              <Share2 className="w-4 h-4 text-[#8C7355]" />
              <h2 className="font-display text-xl font-semibold text-[#171614]">Instagram & Facebook Connection</h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Instagram Handle
                </label>
                <input
                  type="text"
                  value={bizForm.socialIntegrations?.instagramHandle || ''}
                  onChange={(e) =>
                    setBizForm({
                      ...bizForm,
                      socialIntegrations: {
                        ...bizForm.socialIntegrations,
                        instagramHandle: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Facebook Page Name
                </label>
                <input
                  type="text"
                  value={bizForm.socialIntegrations?.facebookPageName || ''}
                  onChange={(e) =>
                    setBizForm({
                      ...bizForm,
                      socialIntegrations: {
                        ...bizForm.socialIntegrations,
                        facebookPageName: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Instagram Account / Page ID
                </label>
                <input
                  type="text"
                  value={bizForm.socialIntegrations?.instagramPageId || ''}
                  onChange={(e) =>
                    setBizForm({
                      ...bizForm,
                      socialIntegrations: {
                        ...bizForm.socialIntegrations,
                        instagramPageId: e.target.value.trim(),
                      },
                    })
                  }
                  placeholder="e.g. 17841400..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Facebook Page ID
                </label>
                <input
                  type="text"
                  value={bizForm.socialIntegrations?.facebookPageId || ''}
                  onChange={(e) =>
                    setBizForm({
                      ...bizForm,
                      socialIntegrations: {
                        ...bizForm.socialIntegrations,
                        facebookPageId: e.target.value.trim(),
                      },
                    })
                  }
                  placeholder="e.g. 1530130646842531"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(bizForm.socialIntegrations?.instagramConnected)}
                  onChange={(e) =>
                    setBizForm({
                      ...bizForm,
                      socialIntegrations: {
                        ...bizForm.socialIntegrations,
                        instagramConnected: e.target.checked,
                      },
                    })
                  }
                  className="rounded text-brand-600"
                />
                Instagram DM Webhook Connected
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(bizForm.socialIntegrations?.facebookConnected)}
                  onChange={(e) =>
                    setBizForm({
                      ...bizForm,
                      socialIntegrations: {
                        ...bizForm.socialIntegrations,
                        facebookConnected: e.target.checked,
                      },
                    })
                  }
                  className="rounded text-brand-600"
                />
                Facebook Messenger Connected
              </label>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs text-slate-600 font-mono">
              Meta Webhook Callback URL: /api/webhooks/meta · Verify Token:{' '}
              {bizForm.socialIntegrations?.webhookVerifyToken || 'vendra_meta_verify_token'}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.12em] px-5 py-3 rounded-sm"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Business Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Team / Employee Management */}
      {isManager && (
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#DFD8CA] pb-3">
            <UserPlus className="w-4 h-4 text-[#8C7355]" />
            <h2 className="font-display text-xl font-semibold text-[#171614]">Employee Packing Staff</h2>
          </div>

          <form onSubmit={addTeamMember} className="grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Staff Name *</label>
              <input
                type="text"
                required
                value={empForm.name}
                onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={empForm.email}
                onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={empForm.password}
                onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
            >
              Add Employee
            </button>
          </form>

          <div className="divide-y divide-slate-100">
            {team.map((m) => (
              <div key={m._id || m.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {m.name}{' '}
                    <span className="text-xs font-medium text-brand-600 capitalize">({m.role})</span>
                  </p>
                  <p className="text-xs text-slate-500">{m.email}</p>
                </div>
                {m.role === 'employee' && (
                  <button
                    onClick={() => toggleMember(m)}
                    className={`text-xs font-semibold px-3 py-1 rounded-lg border ${
                      m.isActive
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-500'
                    }`}
                  >
                    {m.isActive ? 'Active' : 'Inactive'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Account Settings */}
      <form onSubmit={saveAccount} className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#DFD8CA] pb-3">
          <Shield className="w-4 h-4 text-[#8C7355]" />
          <h2 className="font-display text-xl font-semibold text-[#171614]">Account Settings</h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Your Name</label>
            <input
              type="text"
              value={acctForm.name}
              onChange={(e) => setAcctForm({ ...acctForm, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={acctForm.phone}
              onChange={(e) => setAcctForm({ ...acctForm, phone: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current Password (optional)
            </label>
            <input
              type="password"
              value={acctForm.currentPassword}
              onChange={(e) => setAcctForm({ ...acctForm, currentPassword: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password (optional)
            </label>
            <input
              type="password"
              value={acctForm.newPassword}
              onChange={(e) => setAcctForm({ ...acctForm, newPassword: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
          >
            Update Account
          </button>
        </div>
      </form>
    </div>
  );
}
