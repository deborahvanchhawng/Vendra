const STYLES = {
  'In Stock': 'bg-emerald-50/80 text-emerald-800 border-emerald-200',
  'Low Stock': 'bg-amber-50/80 text-amber-800 border-amber-200',
  'Out of Stock': 'bg-rose-50/80 text-rose-800 border-rose-200',
  Pending: 'bg-amber-50/80 text-amber-800 border-amber-200',
  Confirmed: 'bg-[#ECE7DC] text-[#171614] border-[#C9C0B0]',
  Processing: 'bg-stone-100 text-stone-800 border-stone-300',
  Shipped: 'bg-amber-50/60 text-[#544E46] border-[#C9C0B0]',
  Delivered: 'bg-emerald-50/80 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-rose-50/80 text-rose-800 border-rose-200',
  Paid: 'bg-emerald-50/80 text-emerald-800 border-emerald-200',
  'Awaiting Payment': 'bg-amber-50/80 text-amber-800 border-amber-200',
  'Payment Pending': 'bg-amber-50/80 text-amber-800 border-amber-200',
  Failed: 'bg-rose-50/80 text-rose-800 border-rose-200',
  'Cash on Delivery': 'bg-[#ECE7DC] text-[#3B3630] border-[#DFD8CA]',
  'Awaiting Confirmation': 'bg-[#ECE7DC] text-[#3B3630] border-[#DFD8CA]',
  'Preparing Order': 'bg-stone-100 text-stone-800 border-stone-300',
  'Ready for Dispatch': 'bg-emerald-50/80 text-emerald-800 border-emerald-200',
  Active: 'bg-emerald-50/80 text-emerald-800 border-emerald-200',
  'Collecting Order Details': 'bg-[#ECE7DC] text-[#171614] border-[#C9C0B0]',
  'Order Placed': 'bg-[#171614] text-[#F5F2EB] border-[#171614]',
  'Ghosting Risk': 'bg-rose-50/80 text-rose-800 border-rose-200',
  'Awaiting Customer': 'bg-amber-50/80 text-amber-800 border-amber-200',
  Resolved: 'bg-[#ECE7DC] text-[#544E46] border-[#DFD8CA]',
  Unassigned: 'bg-[#ECE7DC] text-[#3B3630] border-[#DFD8CA]',
  Assigned: 'bg-stone-100 text-[#171614] border-[#C9C0B0]',
  Collecting: 'bg-amber-50/80 text-amber-800 border-amber-200',
  Packed: 'bg-stone-200 text-[#171614] border-stone-300',
};

export default function StatusBadge({ value }) {
  const cls = STYLES[value] || 'bg-[#ECE7DC] text-[#3B3630] border-[#DFD8CA]';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${cls}`}
    >
      {value}
    </span>
  );
}
