import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, RefreshCw, Receipt, CheckCircle2 } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';

export default function ShoppingTrackerPage() {
  const { formatMoney } = useAuth();
  const { showToast } = useToast();

  const [records, setRecords] = useState([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    purchaseDate: new Date().toISOString().slice(0, 10),
    supplierName: '',
    notes: '',
    syncImmediately: true,
    items: [
      { productId: '', productName: '', category: 'Apparel', quantity: 5, unitPurchasePrice: 400 },
    ],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [shopRes, prodRes] = await Promise.all([api.get('/shopping'), api.get('/products')]);
      setRecords(shopRes.data.records);
      setTotalSpent(shopRes.data.totalExpenditureAllTime);
      setProducts(prodRes.data.products);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load shopping tracker.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateItemRow = (index, patch) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, idx) => (idx === index ? { ...it, ...patch } : it)),
    }));
  };

  const addItemRow = () => {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { productId: '', productName: '', category: 'Apparel', quantity: 1, unitPurchasePrice: 0 },
      ],
    }));
  };

  const removeItemRow = (idx) => {
    if (form.items.length === 1) return;
    setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));
  };

  const draftTotal = form.items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPurchasePrice) || 0),
    0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/shopping', form);
      showToast(
        form.syncImmediately
          ? 'Shopping trip recorded and stock added to live inventory!'
          : 'Shopping record saved as draft.'
      );
      setModalOpen(false);
      setForm({
        purchaseDate: new Date().toISOString().slice(0, 10),
        supplierName: '',
        notes: '',
        syncImmediately: true,
        items: [
          { productId: '', productName: '', category: 'Apparel', quantity: 5, unitPurchasePrice: 400 },
        ],
      });
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Failed to save shopping record.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncRecord = async (recordId) => {
    try {
      await api.post(`/shopping/${recordId}/sync`);
      showToast('Purchased stock added to live inventory!');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#171614]">
            Smart Daily Shopping & Restocking Tracker
          </h1>
          <p className="text-sm text-[#6E675D] mt-0.5">
            Log market restocking purchases, track total expenditure, and auto-update inventory.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.12em] px-4 py-2.5 rounded-sm"
        >
          <Plus className="w-4 h-4" /> Log Shopping Trip
        </button>
      </div>

      {/* Summary Banner */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D]">
            Total Shopping Expenditure
          </p>
          <p className="font-display text-3xl font-bold text-[#171614] mt-1">{formatMoney(totalSpent)}</p>
        </div>
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D]">
            Logged Restock Trips
          </p>
          <p className="font-display text-3xl font-bold text-[#171614] mt-1">{records.length}</p>
        </div>
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D]">
            Synced to Inventory
          </p>
          <p className="font-display text-3xl font-bold text-[#4D7C5F] mt-1">
            {records.filter((r) => r.inventorySynced).length} / {records.length}
          </p>
        </div>
      </div>

      {/* Shopping Records List */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-8 text-sm text-[#6E675D]">Loading shopping records...</div>
        ) : records.length === 0 ? (
          <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-12 text-center space-y-2">
            <Receipt className="w-10 h-10 text-[#C9C0B0] mx-auto" />
            <p className="text-sm font-semibold text-[#3B3630]">No restocking records yet</p>
          </div>
        ) : (
          records.map((rec) => (
            <div key={rec._id} className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-bold text-slate-900">{rec.supplierName}</h3>
                    {rec.inventorySynced ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Inventory Updated
                      </span>
                    ) : (
                      <span className="text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-full">
                        Pending Sync
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Date: {new Date(rec.purchaseDate).toLocaleDateString()}
                    {rec.notes ? ` · ${rec.notes}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Trip Expenditure</p>
                    <p className="text-lg font-bold text-slate-900">
                      {formatMoney(rec.totalExpenditure)}
                    </p>
                  </div>
                  {!rec.inventorySynced && (
                    <button
                      onClick={() => handleSyncRecord(rec._id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Add to Inventory
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 uppercase border-b border-slate-100">
                      <th className="py-2 pr-4">Product</th>
                      <th className="py-2 pr-4">Category</th>
                      <th className="py-2 pr-4">Qty Purchased</th>
                      <th className="py-2 pr-4">Unit Cost</th>
                      <th className="py-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {rec.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-4 font-semibold text-slate-800">{it.productName}</td>
                        <td className="py-2 pr-4 text-slate-600">{it.category}</td>
                        <td className="py-2 pr-4 font-medium">+{it.quantity}</td>
                        <td className="py-2 pr-4">{formatMoney(it.unitPurchasePrice)}</td>
                        <td className="py-2 text-right font-semibold">{formatMoney(it.totalCost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Shopping Trip Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Daily Shopping / Restocking"
        subtitle="Record wholesale purchases and optionally add stock to inventory immediately."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier / Market *</label>
              <input
                type="text"
                required
                value={form.supplierName}
                onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                placeholder="e.g., Colaba Wholesale Market"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Date *</label>
              <input
                type="date"
                required
                value={form.purchaseDate}
                onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Weekend restock run..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase text-slate-500">Purchased Products</label>
              <button
                type="button"
                onClick={addItemRow}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                + Add Another Item
              </button>
            </div>

            {form.items.map((item, idx) => (
              <div
                key={idx}
                className="grid sm:grid-cols-12 gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-200"
              >
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Existing Product (Optional)
                  </label>
                  <select
                    value={item.productId}
                    onChange={(e) => {
                      const prod = products.find((p) => p._id === e.target.value);
                      updateItemRow(idx, {
                        productId: e.target.value,
                        productName: prod ? prod.name : item.productName,
                        category: prod ? prod.category : item.category,
                        unitPurchasePrice: prod?.costPrice || item.unitPurchasePrice,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    <option value="">-- New / Custom Item --</option>
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={item.productName}
                    onChange={(e) => updateItemRow(idx, { productName: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Qty *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={item.quantity}
                    onChange={(e) => updateItemRow(idx, { quantity: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Unit Cost *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={item.unitPurchasePrice}
                    onChange={(e) => updateItemRow(idx, { unitPurchasePrice: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeItemRow(idx)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                    title="Remove row"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.syncImmediately}
                onChange={(e) => setForm({ ...form, syncImmediately: e.target.checked })}
                className="rounded text-brand-600"
              />
              Confirm purchase & add stock to inventory immediately
            </label>
            <div className="text-sm font-bold text-slate-900">
              Total Expenditure: {formatMoney(draftTotal)}
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-sm bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.1em]"
            >
              {saving ? 'Saving...' : 'Save Shopping Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
