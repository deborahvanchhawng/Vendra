import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  Truck,
  Plus,
  UserPlus,
  CreditCard,
  ClipboardCheck,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export default function OrdersPage() {
  const { formatMoney } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState('orders'); // 'orders' | 'tasks'
  const [orders, setOrders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [products, setProducts] = useState([]);
  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    productId: '',
    quantity: 1,
    colour: '',
    size: '',
    customerName: '',
    customerPhone: '',
    deliveryAddress: '',
    deliveryOption: 'Standard Local Delivery',
    paymentMethod: 'UPI',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, taskRes, prodRes, setRes] = await Promise.all([
        api.get('/orders', { params: { orderStatus: statusFilter } }),
        api.get('/tasks'),
        api.get('/products'),
        api.get('/settings'),
      ]);
      setOrders(ordRes.data.orders);
      setTasks(taskRes.data.tasks);
      setProducts(prodRes.data.products);
      setTeam(setRes.data.team || []);
      if (!manualForm.productId && prodRes.data.products.length > 0) {
        const firstInStock =
          prodRes.data.products.find((p) => p.availableStock > 0) || prodRes.data.products[0];
        setManualForm((prev) => ({
          ...prev,
          productId: firstInStock._id,
          colour: firstInStock.colours?.[0] || '',
          size: firstInStock.sizes?.[0] || '',
        }));
      }
    } catch (err) {
      showToast(getApiError(err, 'Failed to load orders.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirm = async (orderId) => {
    try {
      await api.post(`/orders/${orderId}/confirm`);
      showToast('Order confirmed! Reserved stock deducted & packing task created.');
      setSelectedOrder(null);
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Could not confirm order.'), 'error');
    }
  };

  const handleCancel = async (orderId) => {
    const reason = window.prompt('Reason for cancelling order:', 'Cancelled by manager');
    if (reason === null) return;
    try {
      await api.post(`/orders/${orderId}/cancel`, { reason });
      showToast('Order cancelled and stock released back to available inventory.');
      setSelectedOrder(null);
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Could not cancel order.'), 'error');
    }
  };

  const handleStatusUpdate = async (orderId, updates) => {
    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, updates);
      showToast(`Order ${data.order.orderNumber} updated.`);
      loadData();
      if (selectedOrder?._id === orderId) setSelectedOrder(data.order);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handlePaymentUpdate = async (orderId, paymentStatus) => {
    try {
      await api.patch(`/orders/${orderId}/payment`, { paymentStatus });
      showToast(`Payment status updated to ${paymentStatus}.`);
      setSelectedOrder(null);
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleAssignEmployee = async (orderId, employeeId) => {
    if (!employeeId) return;
    try {
      await api.post(`/orders/${orderId}/assign-task`, { employeeId });
      showToast('Packing task assigned to employee.');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleCreateManualOrder = async (e) => {
    e.preventDefault();
    try {
      await api.post('/orders', {
        items: [
          {
            productId: manualForm.productId,
            quantity: Number(manualForm.quantity),
            colour: manualForm.colour,
            size: manualForm.size,
          },
        ],
        customerName: manualForm.customerName,
        customerPhone: manualForm.customerPhone,
        deliveryAddress: manualForm.deliveryAddress,
        deliveryOption: manualForm.deliveryOption,
        paymentMethod: manualForm.paymentMethod,
      });
      showToast('Order placed and stock reserved!');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Order failed.'), 'error');
    }
  };

  const handleTaskUpdate = async (taskId, body) => {
    try {
      await api.patch(`/tasks/${taskId}`, body);
      showToast('Packing task updated.');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const employees = team.filter((m) => m.isActive);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Orders, Delivery & Packing Tasks
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Confirm orders to deduct reserved stock, verify payments, and assign packing tasks.
          </p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm"
        >
          <Plus className="w-4 h-4" /> Create Order
        </button>
      </div>

      {/* Tabs & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1">
          <button
            onClick={() => setTab('orders')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              tab === 'orders' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Customer Orders ({orders.length})
          </button>
          <button
            onClick={() => setTab('tasks')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              tab === 'tasks' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Employee Packing Tasks ({tasks.length})
          </button>
        </div>

        {tab === 'orders' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {['All', 'Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(
              (s) => (
                <option key={s} value={s}>Status: {s}</option>
              )
            )}
          </select>
        )}
      </div>

      {tab === 'orders' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading orders...</div>
          ) : orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No orders found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-3">Customer & Delivery</th>
                    <th className="py-3 px-3">Items</th>
                    <th className="py-3 px-3">Amount</th>
                    <th className="py-3 px-3">Payment</th>
                    <th className="py-3 px-3">Order / Delivery</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900">{o.orderNumber}</p>
                        <p className="text-[11px] text-slate-400 uppercase">{o.sourceChannel.replace('_', ' ')}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-semibold text-slate-900">{o.customerName}</p>
                        <p className="text-xs text-slate-500">{o.customerPhone}</p>
                        <p className="text-xs text-slate-500 truncate max-w-[200px]">{o.deliveryAddress}</p>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-slate-700">
                        {o.items.map((it, idx) => (
                          <div key={idx}>
                            {it.quantity}× {it.productName}{' '}
                            {it.size || it.colour ? `(${[it.colour, it.size].filter(Boolean).join('/')})` : ''}
                          </div>
                        ))}
                      </td>
                      <td className="py-3.5 px-3 font-bold text-slate-900">
                        {formatMoney(o.totalAmount)}
                        <span className="block text-[11px] font-normal text-slate-500">
                          {o.deliveryOption}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 space-y-1">
                        <div className="text-xs font-medium text-slate-700">{o.paymentMethod}</div>
                        <StatusBadge value={o.paymentStatus} />
                      </td>
                      <td className="py-3.5 px-3 space-y-1">
                        <div><StatusBadge value={o.orderStatus} /></div>
                        <div><StatusBadge value={o.deliveryStatus} /></div>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1 whitespace-nowrap">
                        {o.orderStatus === 'Pending' && (
                          <button
                            onClick={() => handleConfirm(o._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedOrder(o)}
                          className="inline-flex items-center px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {tasks.length === 0 ? (
            <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Confirm a pending order to automatically generate an employee packing task.
            </div>
          ) : (
            tasks.map((t) => (
              <div key={t._id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{t.orderNumber}</span>
                      <StatusBadge value={t.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Customer: {t.customerName} · {t.deliveryOption}
                    </p>
                  </div>
                  <select
                    value={t.assignedTo || ''}
                    onChange={(e) => handleAssignEmployee(t.orderId, e.target.value)}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
                  >
                    <option value="">Assign employee...</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3 text-xs text-indigo-950">
                  {t.instructions}
                </div>

                <div className="space-y-2">
                  {t.items.map((it, idx) => (
                    <label key={idx} className="flex items-center gap-2.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={it.collected}
                        onChange={() => handleTaskUpdate(t._id, { toggleItemIndex: idx })}
                        className="rounded text-brand-600"
                      />
                      <span className={it.collected ? 'line-through text-slate-400' : 'text-slate-800'}>
                        {it.quantity}× {it.productName} ({[it.colour, it.size].filter(Boolean).join(', ')})
                      </span>
                    </label>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {!t.packingCompleted && (
                    <button
                      onClick={() => handleTaskUpdate(t._id, { packingCompleted: true })}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
                    >
                      Mark Packing Complete
                    </button>
                  )}
                  {!t.readyAtDispatch && (
                    <button
                      onClick={() => handleTaskUpdate(t._id, { readyAtDispatch: true })}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white inline-flex items-center gap-1"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" /> Ready at Dispatch Counter
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Order Management Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Manage Order ${selectedOrder.orderNumber}` : ''}
        subtitle={selectedOrder ? `${selectedOrder.customerName} · ${selectedOrder.customerPhone}` : ''}
      >
        {selectedOrder && (
          <div className="space-y-5 text-sm">
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-1 text-xs">
              <p><strong>Address:</strong> {selectedOrder.deliveryAddress}</p>
              <p><strong>Delivery Option:</strong> {selectedOrder.deliveryOption} ({formatMoney(selectedOrder.deliveryFee)})</p>
              <p><strong>Stock Flags:</strong> Reserved: {selectedOrder.stockReserved ? 'Yes' : 'No'} · Deducted: {selectedOrder.stockDeducted ? 'Yes' : 'No'} · Released: {selectedOrder.stockReleased ? 'Yes' : 'No'}</p>
            </div>

            <div>
              <p className="text-xs font-bold uppercase text-slate-400 mb-2">Payment Control</p>
              <div className="flex flex-wrap items-center gap-2">
                {['Awaiting Payment', 'Payment Pending', 'Paid', 'Failed', 'Cash on Delivery'].map(
                  (ps) => (
                    <button
                      key={ps}
                      onClick={() => handlePaymentUpdate(selectedOrder._id, ps)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        selectedOrder.paymentStatus === ps
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <CreditCard className="w-3 h-3 inline mr-1" />
                      {ps}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase text-slate-400 mb-2">Order & Delivery Progression</p>
              <div className="flex flex-wrap gap-2">
                {selectedOrder.orderStatus === 'Pending' && (
                  <button
                    onClick={() => handleConfirm(selectedOrder._id)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Confirm & Deduct Stock
                  </button>
                )}
                {['Confirmed', 'Processing'].includes(selectedOrder.orderStatus) && (
                  <button
                    onClick={() =>
                      handleStatusUpdate(selectedOrder._id, {
                        orderStatus: 'Shipped',
                        deliveryStatus: 'Shipped',
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Truck className="w-4 h-4" /> Mark Shipped
                  </button>
                )}
                {['Confirmed', 'Processing', 'Shipped'].includes(selectedOrder.orderStatus) && (
                  <button
                    onClick={() =>
                      handleStatusUpdate(selectedOrder._id, {
                        orderStatus: 'Delivered',
                        deliveryStatus: 'Delivered',
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Mark Delivered
                  </button>
                )}
                {!['Cancelled', 'Delivered'].includes(selectedOrder.orderStatus) && (
                  <button
                    onClick={() => handleCancel(selectedOrder._id)}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" /> Cancel & Restore Stock
                  </button>
                )}
              </div>
            </div>

            {selectedOrder.stockDeducted && employees.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase text-slate-400 mb-2">
                  Assign Packing Employee
                </p>
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-slate-400" />
                  <select
                    defaultValue=""
                    onChange={(e) => handleAssignEmployee(selectedOrder._id, e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs flex-1"
                  >
                    <option value="">Choose team member...</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Manual Order Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Manual Order"
        subtitle="Uses atomic backend stock reservation just like AI DM orders."
      >
        <form onSubmit={handleCreateManualOrder} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product *</label>
            <select
              required
              value={manualForm.productId}
              onChange={(e) => {
                const p = products.find((item) => item._id === e.target.value);
                setManualForm({
                  ...manualForm,
                  productId: e.target.value,
                  colour: p?.colours?.[0] || '',
                  size: p?.sizes?.[0] || '',
                });
              }}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} — {formatMoney(p.price)} ({p.availableStock} avail)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Qty *</label>
              <input
                type="number"
                min={1}
                required
                value={manualForm.quantity}
                onChange={(e) => setManualForm({ ...manualForm, quantity: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Colour</label>
              <input
                type="text"
                value={manualForm.colour}
                onChange={(e) => setManualForm({ ...manualForm, colour: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Size</label>
              <input
                type="text"
                value={manualForm.size}
                onChange={(e) => setManualForm({ ...manualForm, size: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name *</label>
              <input
                type="text"
                required
                value={manualForm.customerName}
                onChange={(e) => setManualForm({ ...manualForm, customerName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                required
                value={manualForm.customerPhone}
                onChange={(e) => setManualForm({ ...manualForm, customerPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Address *</label>
            <input
              type="text"
              required
              value={manualForm.deliveryAddress}
              onChange={(e) => setManualForm({ ...manualForm, deliveryAddress: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Option</label>
              <select
                value={manualForm.deliveryOption}
                onChange={(e) => setManualForm({ ...manualForm, deliveryOption: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Standard Local Delivery">Standard Local Delivery</option>
                <option value="Express Same-Day Delivery">Express Same-Day Delivery</option>
                <option value="In-Store Pickup">In-Store Pickup</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={manualForm.paymentMethod}
                onChange={(e) => setManualForm({ ...manualForm, paymentMethod: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="UPI">UPI</option>
                <option value="Cash on Delivery">Cash on Delivery</option>
                <option value="Online Payment">Online Payment</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
            >
              Place Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
