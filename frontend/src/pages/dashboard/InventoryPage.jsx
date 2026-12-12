import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Upload,
  Package,
  AlertCircle,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';

const INITIAL_FORM = {
  name: '',
  description: '',
  imageUrl: '',
  category: 'Shirts',
  sku: '',
  price: '',
  costPrice: '',
  totalStock: '',
  lowStockThreshold: 5,
  colours: 'Black, White',
  sizes: 'S, M, L',
};

export default function InventoryPage() {
  const { formatMoney, isManager } = useAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/products', {
        params: {
          search,
          category: categoryFilter,
          availability: availabilityFilter,
        },
      });
      setProducts(data.products);
    } catch (err) {
      showToast(getApiError(err, 'Failed to fetch inventory.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, availabilityFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(fetchProducts, 200);
    return () => clearTimeout(t);
  }, [fetchProducts]);

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category)))];

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      description: product.description || '',
      imageUrl: product.imageUrl || '',
      category: product.category || 'Apparel',
      sku: product.sku || '',
      price: product.price,
      costPrice: product.costPrice || '',
      totalStock: product.totalStock,
      lowStockThreshold: product.lowStockThreshold ?? 5,
      colours: (product.colours || []).join(', '),
      sizes: (product.sizes || []).join(', '),
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data } = await api.post('/products/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({ ...prev, imageUrl: data.imageUrl }));
      showToast('Product image uploaded.');
    } catch (err) {
      showToast(getApiError(err, 'Image upload failed.'), 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        costPrice: Number(form.costPrice) || 0,
        totalStock: Number(form.totalStock) || 0,
        lowStockThreshold: Number(form.lowStockThreshold) || 5,
      };
      if (editingProduct) {
        await api.put(`/products/${editingProduct._id}`, payload);
        showToast('Product updated in live inventory.');
      } else {
        await api.post('/products', payload);
        showToast('Product added to live inventory.');
      }
      setModalOpen(false);
      fetchProducts();
    } catch (err) {
      showToast(getApiError(err, 'Failed to save product.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Archive "${product.name}" from active inventory?`)) return;
    try {
      await api.delete(`/products/${product._id}`);
      showToast('Product removed.');
      fetchProducts();
    } catch (err) {
      showToast(getApiError(err, 'Failed to remove product.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#171614]">Inventory Management</h1>
          <p className="text-sm text-[#6E675D] mt-0.5">
            Available Stock = Total Stock − Reserved Stock. Synced in real time with Orders & AI Assistant.
          </p>
        </div>
        {isManager && (
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-2 bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.12em] px-4 py-2.5 rounded-sm transition"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8F877B] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name, SKU, or description..."
            className="w-full pl-10 pr-4 py-2 rounded-sm bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3.5 py-2 rounded-sm border border-[#DFD8CA] text-sm bg-white"
        >
          {categories.map((c) => (
            <option key={c} value={c}>Category: {c}</option>
          ))}
        </select>
        <select
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value)}
          className="px-3.5 py-2 rounded-sm border border-[#DFD8CA] text-sm bg-white"
        >
          {['All', 'In Stock', 'Low Stock', 'Out of Stock'].map((st) => (
            <option key={st} value={st}>Availability: {st}</option>
          ))}
        </select>
      </div>

      {/* Inventory Table */}
      <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#6E675D]">Loading inventory...</div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-[#C9C0B0] mx-auto" />
            <p className="text-sm font-semibold text-[#3B3630]">No matching products found</p>
            {isManager && (
              <button
                onClick={openAddModal}
                className="text-xs font-semibold text-[#8C7355] hover:underline"
              >
                + Add your first product
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#ECE7DC]/70 border-b border-[#DFD8CA] text-[11px] uppercase tracking-[0.12em] text-[#544E46]">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Variants</th>
                  <th className="py-3 px-3">Price</th>
                  <th className="py-3 px-3 text-center">Total</th>
                  <th className="py-3 px-3 text-center">Reserved</th>
                  <th className="py-3 px-3 text-center">Available</th>
                  <th className="py-3 px-3 text-center">Sold</th>
                  <th className="py-3 px-3">Status</th>
                  {isManager && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate max-w-[200px]">{p.name}</p>
                          <p className="text-xs text-slate-500 truncate max-w-[200px]">
                            {p.sku ? `SKU: ${p.sku}` : p.description || 'No description'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-600">{p.category}</td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">
                      <div>Colours: {(p.colours || []).join(', ') || '—'}</div>
                      <div>Sizes: {(p.sizes || []).join(', ') || '—'}</div>
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-slate-900">{formatMoney(p.price)}</td>
                    <td className="py-3.5 px-3 text-center font-medium">{p.totalStock}</td>
                    <td className="py-3.5 px-3 text-center text-amber-600 font-medium">{p.reservedStock}</td>
                    <td className="py-3.5 px-3 text-center font-bold text-slate-900">{p.availableStock}</td>
                    <td className="py-3.5 px-3 text-center text-emerald-700 font-medium">{p.soldStock}</td>
                    <td className="py-3.5 px-3">
                      <StatusBadge value={p.availability} />
                    </td>
                    {isManager && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEditModal(p)}
                            className="p-2 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-brand-50 transition"
                            title="Edit product"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p)}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Delete product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? `Edit ${editingProduct.name}` : 'Add New Product'}
        subtitle="Inventory updates sync immediately across your store and AI DM assistant."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center gap-4">
            {form.imageUrl ? (
              <img
                src={form.imageUrl}
                alt="Preview"
                className="w-16 h-16 rounded-xl object-cover border border-slate-200"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                <Package className="w-6 h-6" />
              </div>
            )}
            <div className="flex-1 space-y-1.5">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingImage ? 'Uploading...' : 'Upload Product Image'}
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
              <input
                type="text"
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="Or paste an image URL"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <input
                type="text"
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Shirts, Outerwear, Cafe..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price *</label>
              <input
                type="number"
                min={0}
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Price</label>
              <input
                type="number"
                min={0}
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Stock *</label>
              <input
                type="number"
                min={editingProduct?.reservedStock || 0}
                required
                value={form.totalStock}
                onChange={(e) => setForm({ ...form, totalStock: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Low Alert At</label>
              <input
                type="number"
                min={0}
                value={form.lowStockThreshold}
                onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          {editingProduct && editingProduct.reservedStock > 0 && (
            <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {editingProduct.reservedStock} unit(s) currently reserved in pending orders. Available stock updates automatically.
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Colours (comma separated)
              </label>
              <input
                type="text"
                value={form.colours}
                onChange={(e) => setForm({ ...form, colours: e.target.value })}
                placeholder="Black, Ivory, Olive"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sizes (comma separated)
              </label>
              <input
                type="text"
                value={form.sizes}
                onChange={(e) => setForm({ ...form, sizes: e.target.value })}
                placeholder="S, M, L, XL"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-sm bg-[#171614] hover:bg-[#2E2B27] disabled:opacity-60 text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.1em] transition"
            >
              {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
