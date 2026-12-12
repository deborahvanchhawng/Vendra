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
          <h1 className="font-display text-3xl font-semibold text-[#171614]">
            Sales & Inventory Analytics
          </h1>
          <p className="text-sm text-[#6E675D] mt-0.5">
            Track daily, weekly, and monthly revenue against shopping restock expenditure.
          </p>
        </div>

        <div className="inline-flex bg-[#FAF8F4] border border-[#DFD8CA] rounded-sm p-1">
          {['daily', 'weekly', 'monthly'].map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`px-3.5 py-1.5 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] transition ${
                timeframe === tf ? 'bg-[#171614] text-[#F5F2EB]' : 'text-[#544E46] hover:text-[#171614]'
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
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
          <h2 className="font-display text-xl font-semibold text-[#171614] capitalize">
            {timeframe} Revenue vs Shopping Expenditure
          </h2>
          <p className="text-xs text-[#6E675D] mb-4">Calculated from live orders & shopping records</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE7DC" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#6E675D' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6E675D' }} />
                <Tooltip
                  formatter={(v) => formatMoney(v)}
                  contentStyle={{ borderRadius: 8, borderColor: '#DFD8CA', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#171614"
                  fill="#ECE7DC"
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="expenditure"
                  name="Shopping Spend"
                  stroke="#8C7355"
                  fill="#F3EBDD"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Inventory Trends */}
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
          <h2 className="font-display text-xl font-semibold text-[#171614]">Inventory Stock Distribution</h2>
          <p className="text-xs text-[#6E675D] mb-4">Available vs Reserved vs Sold per product</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.inventoryTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE7DC" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6E675D' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6E675D' }} />
                <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#DFD8CA', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="available" name="Available" stackId="a" fill="#4D7C5F" />
                <Bar dataKey="reserved" name="Reserved" stackId="a" fill="#C48B3B" />
                <Bar dataKey="sold" name="Sold" fill="#171614" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Best-selling vs Slow-moving */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-emerald-700" />
            <h2 className="font-display text-xl font-semibold text-[#171614]">Best-Selling Products</h2>
          </div>
          <div className="divide-y divide-[#ECE7DC]">
            {data.bestSellingProducts.map((p) => (
              <div key={p._id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-[#171614]">{p.name}</p>
                  <p className="text-xs text-[#6E675D]">{p.category} · {formatMoney(p.price)}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-emerald-800">{p.soldStock} sold</p>
                  <p className="text-xs text-[#6E675D]">{p.availableStock} left</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingDown className="w-4 h-4 text-[#C48B3B]" />
            <h2 className="font-display text-xl font-semibold text-[#171614]">Slow-Moving Products</h2>
          </div>
          <div className="divide-y divide-[#ECE7DC]">
            {data.slowMovingProducts.map((p) => (
              <div key={p._id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-[#171614]">{p.name}</p>
                  <p className="text-xs text-[#6E675D]">{p.category} · {formatMoney(p.price)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-[#544E46]">{p.soldStock} sold</span>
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
