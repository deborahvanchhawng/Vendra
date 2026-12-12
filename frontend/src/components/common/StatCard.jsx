export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'indigo' }) {
  const accents = {
    indigo: 'bg-[#ECE7DC] text-[#171614]',
    emerald: 'bg-emerald-50 text-emerald-800',
    amber: 'bg-amber-50 text-amber-800',
    rose: 'bg-rose-50 text-rose-800',
    slate: 'bg-[#ECE7DC] text-[#3B3630]',
  };

  return (
    <div className="bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-5 transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D]">
            {title}
          </p>
          <p className="font-display text-3xl font-bold text-[#171614] mt-1 leading-none">
            {value}
          </p>
          {subtitle && <p className="text-xs text-[#6E675D] mt-2">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-lg border border-[#DFD8CA]/70 ${accents[accent] || accents.indigo}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
    </div>
  );
}
