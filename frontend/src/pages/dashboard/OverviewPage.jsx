import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Boxes,
  ShoppingBag,
  IndianRupee,
  AlertTriangle,
  Activity,
  ArrowUpRight,
  Bot,
  ClipboardList,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';

export default function OverviewPage() {
  const { formatMoney, business } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/dashboard/overview')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(getApiError(err, 'Failed to load dashboard overview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-slate-200 rounded-lg w-64" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-2xl border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-6 text-sm">
        {error}
      </div>
    );
  }

  const m = data.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {business?.name || 'Business'} Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live database metrics across inventory, AI DMs, orders, and fulfillment.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/dashboard/ai-assistant"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition shadow-sm"
          >
            <Bot className="w-4 h-4" /> Open AI DM Inbox
          </Link>
          <Link
            to="/dashboard/shopping-tracker"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition"
          >
            Log Restock Trip
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Products"
          value={m.totalProducts}
          subtitle={`${data.lowStockProducts.length} need restocking`}
          icon={Package}
          accent="indigo"
        />
        <StatCard
          title="Available Stock"
          value={m.totalAvailableStock}
          subtitle={`${m.totalReservedStock} units currently reserved`}
          icon={Boxes}
          accent="emerald"
        />
        <StatCard
          title="Total Orders"
          value={m.totalOrders}
          subtitle={`${m.pendingOrders} pending · ${m.completedOrders} delivered`}
          icon={ShoppingBag}
          accent="amber"
        />
        <StatCard
          title="Total Sales"
          value={formatMoney(m.totalSales)}
          subtitle={`${m.openConversations} active DM threads`}
          icon={IndianRupee}
          accent="indigo"
        />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-slate-900">7-Day Sales Trend</h2>
              <p className="text-xs text-slate-500">Order revenue excluding cancelled orders</p>
            </div>
            <Link
              to="/dashboard/analytics"
              className="text-xs font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
            >
              Full Analytics <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.salesChart}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  formatter={(val) => [formatMoney(val), 'Sales']}
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  fill="url(#salesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">Orders by Status</h2>
          <p className="text-xs text-slate-500 mb-4">Live order pipeline distribution</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.statusBreakdown} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="status"
                  width={80}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }} />
                <Bar dataKey="count" fill="#6366F1" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Low Stock Alerts & Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h2 className="font-bold text-slate-900">Low & Out-of-Stock Notifications</h2>
            </div>
            <Link
              to="/dashboard/inventory"
              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              Manage Stock
            </Link>
          </div>
          {data.lowStockProducts.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              All products are currently well stocked.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.lowStockProducts.map((p) => (
                <div key={p._id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      Available: <strong>{p.availableStock}</strong> · Reserved: {p.reservedStock} · Threshold: {p.lowStockThreshold}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={p.availability} />
                    <Link
                      to="/dashboard/shopping-tracker"
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      Restock
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-600" />
              <h2 className="font-bold text-slate-900">Recent Customer & Store Activity</h2>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <ClipboardList className="w-3.5 h-3.5" /> {m.pendingPackingTasks} packing open
            </span>
          </div>
          {data.recentActivities.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No activity logged yet.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto scrollbar-thin pr-1">
              {data.recentActivities.map((act) => (
                <div key={act._id} className="flex items-start gap-3 text-sm">
                  <span className="w-2 h-2 rounded-full bg-brand-500 mt-1.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-800 text-xs sm:text-sm">{act.message}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {new Date(act.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900">Recent Orders</h2>
          <Link to="/dashboard/orders" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
            View All Orders
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                <th className="py-2.5 pr-4">Order</th>
                <th className="py-2.5 pr-4">Customer</th>
                <th className="py-2.5 pr-4">Total</th>
                <th className="py-2.5 pr-4">Payment</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentOrders.map((o) => (
                <tr key={o._id}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">{o.orderNumber}</td>
                  <td className="py-3 pr-4 text-slate-700">{o.customerName}</td>
                  <td className="py-3 pr-4 font-medium">{formatMoney(o.totalAmount)}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge value={o.paymentStatus} />
                  </td>
                  <td className="py-3">
                    <StatusBadge value={o.orderStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
