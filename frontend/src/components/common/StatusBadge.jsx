const STYLES = {
  'In Stock': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Low Stock': 'bg-amber-50 text-amber-700 border-amber-200',
  'Out of Stock': 'bg-rose-50 text-rose-700 border-rose-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Confirmed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Processing: 'bg-blue-50 text-blue-700 border-blue-200',
  Shipped: 'bg-purple-50 text-purple-700 border-purple-200',
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Awaiting Payment': 'bg-amber-50 text-amber-700 border-amber-200',
  'Payment Pending': 'bg-amber-50 text-amber-700 border-amber-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  'Cash on Delivery': 'bg-slate-100 text-slate-700 border-slate-200',
  'Awaiting Confirmation': 'bg-slate-100 text-slate-700 border-slate-200',
  'Preparing Order': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Ready for Dispatch': 'bg-teal-50 text-teal-700 border-teal-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Collecting Order Details': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Order Placed': 'bg-brand-50 text-brand-700 border-brand-200',
  'Ghosting Risk': 'bg-rose-50 text-rose-700 border-rose-200',
  'Awaiting Customer': 'bg-amber-50 text-amber-700 border-amber-200',
  Resolved: 'bg-slate-100 text-slate-600 border-slate-200',
  Unassigned: 'bg-slate-100 text-slate-700 border-slate-200',
  Assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Collecting: 'bg-amber-50 text-amber-700 border-amber-200',
  Packed: 'bg-blue-50 text-blue-700 border-blue-200',
};

export default function StatusBadge({ value }) {
  const cls = STYLES[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cls}`}
    >
      {value}
    </span>
  );
}
