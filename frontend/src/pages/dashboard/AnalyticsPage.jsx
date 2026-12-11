import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { TrendingUp, TrendingDown, IndianRupee, ShoppingCart, Package } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';

export default function AnalyticsPage() {
  const { formatMoney } = useAuth();
  const [data, setData] = useState(null);
  const [timeframe, setTimeframe] = useState('daily'); // 'daily' | 'weekly' | 'monthly'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/analytics')
      .then((res) => setData(res.data))
      .catch((err) => setError(getApiError(err, 'Failed to load analytics.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading analytics...</div>;
  if (error) return <div className="p-6 bg-rose-50 text-rose-700 rounded-2xl text-sm">{error}</div>;

  const s = data.summary;
  const chartData =
    timeframe === 'daily'
      ? data.dailySales
      : timeframe === 'weekly'
        ? data.weeklySales
        : data.monthlySales;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Sales & Inventory Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track daily, weekly, and monthly revenue against shopping restock expenditure.
          </p>
        </div>

        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1">
          {['daily', 'weekly', 'monthly'].map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                timeframe === tf ? 'bg-brand-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Revenue"
          value={formatMoney(s.totalRevenue)}
          icon={IndianRupee}
          accent="indigo"
        />
        <StatCard
          title="Restock Expenditure"
          value={formatMoney(s.totalExpenditure)}
          icon={ShoppingCart}
          accent="amber"
        />
        <StatCard
          title="Net Operating Margin"
          value={formatMoney(s.netMargin)}
          icon={TrendingUp}
          accent={s.netMargin >= 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          title="Avg Order Value"
          value={formatMoney(s.averageOrderValue)}
          subtitle={`${s.totalUnitsSold} total units sold`}
          icon={Package}
          accent="indigo"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Revenue vs Expenditure */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900 capitalize">
            {timeframe} Revenue vs Shopping Expenditure
          </h2>
          <p className="text-xs text-slate-500 mb-4">Calculated from live orders & shopping records</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  formatter={(v) => formatMoney(v)}
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#4F46E5"
                  fill="#EEF2FF"
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="expenditure"
                  name="Shopping Spend"
                  stroke="#F59E0B"
                  fill="#FEF3C7"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Inventory Trends */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">Inventory Stock Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Available vs Reserved vs Sold per product</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.inventoryTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="available" name="Available" stackId="a" fill="#10B981" />
                <Bar dataKey="reserved" name="Reserved" stackId="a" fill="#F59E0B" />
                <Bar dataKey="sold" name="Sold" fill="#6366F1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Best-selling vs Slow-moving */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <h2 className="font-bold text-slate-900">Best-Selling Products</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {data.bestSellingProducts.map((p) => (
              <div key={p._id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{p.name}</p>
                  <p className="text-xs text-slate-500">{p.category} · {formatMoney(p.price)}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-emerald-700">{p.soldStock} sold</p>
                  <p className="text-xs text-slate-500">{p.availableStock} left</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <TrendingDown className="w-4 h-4 text-amber-600" />
            <h2 className="font-bold text-slate-900">Slow-Moving Products</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {data.slowMovingProducts.map((p) => (
              <div key={p._id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{p.name}</p>
                  <p className="text-xs text-slate-500">{p.category} · {formatMoney(p.price)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-slate-600">{p.soldStock} sold</span>
                  <StatusBadge value={p.availability} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
