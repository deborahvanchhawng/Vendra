import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  Truck,
  Plus,
  UserPlus,
  CreditCard,
  ClipboardCheck,
  RefreshCw,
  Copy,
  ExternalLink,
  Receipt,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

export default function OrdersPage() {
  const { formatMoney } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState('orders'); // 'orders' | 'transactions' | 'tasks'
  const [orders, setOrders] = useState([]);
  const [txData, setTxData] = useState({
    summary: { paidTotal: 0, pendingTotal: 0, codTotal: 0, totalTransactions: 0 },
    transactions: [],
    razorpayFeed: { configured: false, items: [] },
  });
  const [tasks, setTasks] = useState([]);
  const [products, setProducts] = useState([]);
  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [refInput, setRefInput] = useState('');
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
      const [ordRes, txRes, taskRes, prodRes, setRes] = await Promise.all([
        api.get('/orders', { params: { orderStatus: statusFilter } }),
        api.get('/orders/transactions'),
        api.get('/tasks'),
        api.get('/products'),
        api.get('/settings'),
      ]);
      setOrders(ordRes.data.orders);
      setTxData(txRes.data);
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

  const openManageModal = (order) => {
    setSelectedOrder(order);
    setRefInput(order?.paymentReference || '');
  };

  const handlePaymentUpdate = async (orderId, paymentStatus, customRef = undefined) => {
    try {
      const body = { paymentStatus };
      if (customRef !== undefined) body.paymentReference = customRef;
      const { data } = await api.patch(`/orders/${orderId}/payment`, body);
      showToast(`Payment status updated to ${paymentStatus}.`);
      setSelectedOrder(data.order);
      setRefInput(data.order.paymentReference || '');
      loadData();
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const handleCopyText = async (text, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied!`);
    } catch {
      showToast('Copy failed — select and copy manually.', 'error');
    }
  };

  const handleVerifyRazorpay = async (orderId, createLinkIfMissing = false) => {
    try {
      const { data } = await api.post(`/orders/${orderId}/verify-payment`, {
        createLinkIfMissing,
      });
      if (data.verified) {
        showToast(`Payment verified via Razorpay (${data.order.paymentReference})!`);
      } else if (data.order?.paymentLinkUrl && createLinkIfMissing) {
        showToast('Razorpay payment link ready.');
      } else {
        showToast(`Current Razorpay status: ${data.order?.paymentStatus || 'Awaiting Payment'}`, 'error');
      }
      if (data.order) setSelectedOrder(data.order);
      loadData();
    } catch (err) {
      showToast(getApiError(err, 'Could not verify Razorpay payment.'), 'error');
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
          <h1 className="font-display text-3xl font-semibold text-[#171614]">
            Orders, Delivery & Packing Tasks
          </h1>
          <p className="text-sm text-[#6E675D] mt-0.5">
            Confirm orders to deduct reserved stock, verify payments, and assign packing tasks.
          </p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.12em] px-4 py-2.5 rounded-sm"
        >
          <Plus className="w-4 h-4" /> Create Order
        </button>
      </div>

      {/* Tabs & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap bg-[#FAF8F4] border border-[#DFD8CA] rounded-sm p-1 gap-1">
          <button
            onClick={() => setTab('orders')}
            className={`px-4 py-2 rounded-sm text-xs font-semibold uppercase tracking-[0.08em] transition ${
              tab === 'orders' ? 'bg-[#171614] text-[#F5F2EB]' : 'text-[#544E46] hover:text-[#171614]'
            }`}
          >
            Customer Orders ({orders.length})
          </button>
          <button
            onClick={() => setTab('transactions')}
            className={`px-4 py-2 rounded-sm text-xs font-semibold uppercase tracking-[0.08em] transition inline-flex items-center gap-1.5 ${
              tab === 'transactions'
                ? 'bg-[#171614] text-[#F5F2EB]'
                : 'text-[#544E46] hover:text-[#171614]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Customer Transactions ({txData.transactions.length})
          </button>
          <button
            onClick={() => setTab('tasks')}
            className={`px-4 py-2 rounded-sm text-xs font-semibold uppercase tracking-[0.08em] transition ${
              tab === 'tasks' ? 'bg-[#171614] text-[#F5F2EB]' : 'text-[#544E46] hover:text-[#171614]'
            }`}
          >
            Employee Packing Tasks ({tasks.length})
          </button>
        </div>

        {tab === 'transactions' && (
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm border border-[#DFD8CA] bg-[#FAF8F4] hover:bg-[#ECE7DC] text-xs font-semibold text-[#171614]"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Transactions
          </button>
        )}

        {tab === 'orders' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-sm border border-[#DFD8CA] text-sm bg-[#FAF8F4]"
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
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#6E675D]">Loading orders...</div>
          ) : orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6E675D]">No orders found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#ECE7DC]/70 border-b border-[#DFD8CA] text-[11px] uppercase tracking-[0.12em] text-[#544E46]">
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
                        {o.paymentReference && (
                          <div className="text-[11px] font-mono text-slate-500 truncate max-w-[140px]">
                            Ref: {o.paymentReference}
                          </div>
                        )}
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
                          onClick={() => openManageModal(o)}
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
      ) : tab === 'transactions' ? (
        <div className="space-y-6">
          {/* Transaction Summary Cards */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D]">
                Verified Paid
              </p>
              <p className="font-display text-3xl font-bold text-[#4D7C5F] mt-1">
                {formatMoney(txData.summary.paidTotal)}
              </p>
            </div>
            <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D]">
                Awaiting / Pending Payment
              </p>
              <p className="font-display text-3xl font-bold text-[#C48B3B] mt-1">
                {formatMoney(txData.summary.pendingTotal)}
              </p>
            </div>
            <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D]">
                Cash on Delivery Orders
              </p>
              <p className="font-display text-3xl font-bold text-[#171614] mt-1">
                {formatMoney(txData.summary.codTotal)}
              </p>
            </div>
          </div>

          {/* Store Order Transactions Ledger */}
          <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DFD8CA] flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#171614]">Customer Payment Ledger</h2>
                <p className="text-xs text-[#6E675D]">
                  Every order transaction, UTR / Razorpay reference, and payment link.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#ECE7DC]/70 border-b border-[#DFD8CA] text-[11px] uppercase tracking-[0.12em] text-[#544E46]">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-3">Customer</th>
                    <th className="py-3 px-3">Amount</th>
                    <th className="py-3 px-3">Method & Status</th>
                    <th className="py-3 px-3">Reference / Razorpay Link</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {txData.transactions.map((tx) => {
                    const matchedOrder = orders.find((o) => o._id === tx.orderId);
                    return (
                      <tr key={tx.orderId} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-bold text-slate-900">{tx.orderNumber}</td>
                        <td className="py-3.5 px-3">
                          <p className="font-semibold text-slate-900">{tx.customerName}</p>
                          <p className="text-xs text-slate-500">{tx.customerPhone}</p>
                        </td>
                        <td className="py-3.5 px-3 font-bold text-slate-900">
                          {formatMoney(tx.totalAmount)}
                        </td>
                        <td className="py-3.5 px-3 space-y-1">
                          <div className="text-xs font-medium text-slate-700">
                            {tx.paymentMethod}
                          </div>
                          <StatusBadge value={tx.paymentStatus} />
                        </td>
                        <td className="py-3.5 px-3 text-xs space-y-1">
                          <div className="font-mono text-slate-700">
                            {tx.paymentReference || 'No reference yet'}
                          </div>
                          {tx.paymentLinkUrl && (
                            <div className="flex items-center gap-2">
                              <a
                                href={tx.paymentLinkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-brand-600 hover:underline font-medium"
                              >
                                <ExternalLink className="w-3 h-3" /> Payment Link
                              </a>
                              <button
                                type="button"
                                onClick={() => handleCopyText(tx.paymentLinkUrl, 'Payment link')}
                                className="text-slate-500 hover:text-slate-800"
                                title="Copy link"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-xs text-slate-500">
                          {new Date(tx.paidAt || tx.createdAt).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                          {tx.paymentMethod !== 'Cash on Delivery' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyRazorpay(tx.orderId, !tx.paymentLinkUrl)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                            >
                              {tx.paymentLinkUrl ? 'Verify' : 'Get Link'}
                            </button>
                          )}
                          {matchedOrder && (
                            <button
                              type="button"
                              onClick={() => openManageModal(matchedOrder)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                            >
                              Manage
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Razorpay Test Mode Gateway Feed */}
          <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DFD8CA] flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#171614]">Razorpay Gateway Transactions (Live API)</h2>
                <p className="text-xs text-[#6E675D]">
                  Direct payment records fetched from your connected Razorpay account.
                </p>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                  txData.razorpayFeed?.configured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {txData.razorpayFeed?.configured ? 'Razorpay Connected' : 'Not Configured'}
              </span>
            </div>
            {txData.razorpayFeed?.error ? (
              <div className="p-6 text-xs text-rose-700 bg-rose-50">
                Razorpay API message: {txData.razorpayFeed.error}
              </div>
            ) : !txData.razorpayFeed?.items?.length ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No Razorpay payments recorded yet. Create a Razorpay link on an order and complete a
                test payment to see it appear here automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Razorpay Payment ID</th>
                      <th className="py-2.5 px-3">Order Ref</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Method</th>
                      <th className="py-2.5 px-3">VPA / Contact</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {txData.razorpayFeed.items.map((rp) => (
                      <tr key={rp.id}>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900">{rp.id}</td>
                        <td className="py-3 px-3 font-medium text-slate-700">
                          {rp.orderNumber || rp.description || '—'}
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900">
                          {formatMoney(rp.amount)}
                        </td>
                        <td className="py-3 px-3 uppercase">{rp.method}</td>
                        <td className="py-3 px-3 text-slate-600">
                          {rp.vpa || rp.contact || rp.email || '—'}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              rp.status === 'captured'
                                ? 'bg-emerald-50 text-emerald-700'
                                : rp.status === 'failed'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {rp.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {rp.createdAt ? new Date(rp.createdAt).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {tasks.length === 0 ? (
            <div className="md:col-span-2 bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-10 text-center text-sm text-[#6E675D]">
              Confirm a pending order to automatically generate an employee packing task.
            </div>
          ) : (
            tasks.map((t) => (
              <div key={t._id} className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#171614]">{t.orderNumber}</span>
                      <StatusBadge value={t.status} />
                    </div>
                    <p className="text-xs text-[#6E675D] mt-0.5">
                      Customer: {t.customerName} · {t.deliveryOption}
                    </p>
                  </div>
                  <select
                    value={t.assignedTo || ''}
                    onChange={(e) => handleAssignEmployee(t.orderId, e.target.value)}
                    className="text-xs px-2.5 py-1.5 rounded-sm border border-[#DFD8CA] bg-[#F5F2EB]"
                  >
                    <option value="">Assign employee...</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-[#ECE7DC] border border-[#DFD8CA] rounded-sm p-3 text-xs text-[#171614]">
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
        maxWidth="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-5 text-sm">
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-1.5 text-xs">
              <p><strong>Address:</strong> {selectedOrder.deliveryAddress}</p>
              <p><strong>Delivery Option:</strong> {selectedOrder.deliveryOption} ({formatMoney(selectedOrder.deliveryFee)})</p>
              <p><strong>Payment Reference:</strong> <span className="font-mono">{selectedOrder.paymentReference || 'None yet'}</span></p>
              {selectedOrder.paymentLinkUrl && (
                <div className="flex flex-wrap items-center gap-2">
                  <strong>Razorpay Link:</strong>
                  <a
                    href={selectedOrder.paymentLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-brand-600 underline break-all"
                  >
                    <ExternalLink className="w-3 h-3" /> {selectedOrder.paymentLinkUrl}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyText(selectedOrder.paymentLinkUrl, 'Razorpay link')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
              )}
              <p><strong>Stock Flags:</strong> Reserved: {selectedOrder.stockReserved ? 'Yes' : 'No'} · Deducted: {selectedOrder.stockDeducted ? 'Yes' : 'No'} · Released: {selectedOrder.stockReleased ? 'Yes' : 'No'}</p>
            </div>

            {selectedOrder.orderStatus === 'Pending' &&
              selectedOrder.paymentMethod !== 'Cash on Delivery' &&
              selectedOrder.paymentStatus !== 'Paid' && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                  Payment is currently <strong>{selectedOrder.paymentStatus}</strong>. Verify payment via Razorpay or check your UPI statement before confirming this order.
                </div>
              )}

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase text-slate-400">Payment Control</p>
                {selectedOrder.paymentMethod !== 'Cash on Delivery' && (
                  <div className="flex flex-wrap gap-2">
                    {!selectedOrder.paymentLinkUrl && (
                      <button
                        type="button"
                        onClick={() => handleVerifyRazorpay(selectedOrder._id, true)}
                        className="px-2.5 py-1 rounded-sm bg-[#ECE7DC] text-[#171614] border border-[#C9C0B0] text-xs font-semibold hover:bg-[#DFD8CA]"
                      >
                        Create Razorpay Link
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleVerifyRazorpay(selectedOrder._id, false)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                    >
                      Verify via Razorpay
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <input
                  type="text"
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                  placeholder="Enter UPI UTR / Razorpay Payment ID..."
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() =>
                    handlePaymentUpdate(selectedOrder._id, 'Paid', refInput.trim())
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Save Ref & Mark Paid
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {['Awaiting Payment', 'Payment Pending', 'Paid', 'Failed', 'Cash on Delivery'].map(
                  (ps) => (
                    <button
                      key={ps}
                      onClick={() => handlePaymentUpdate(selectedOrder._id, ps, refInput.trim() || undefined)}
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
                    className="px-3.5 py-2 rounded-sm bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold inline-flex items-center gap-1.5"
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
              className="px-5 py-2 rounded-sm bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.1em]"
            >
              Place Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
