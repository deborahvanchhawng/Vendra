import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-xl' }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171614]/50 backdrop-blur-sm">
      <div
        className={`bg-[#FAF8F4] rounded-sm border border-[#DFD8CA] shadow-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-start justify-between px-6 py-4 border-b border-[#DFD8CA] bg-[#FAF8F4]">
          <div>
            <h3 className="font-display text-2xl font-bold text-[#171614] leading-tight">{title}</h3>
            {subtitle && <p className="text-xs text-[#6E675D] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-sm text-[#6E675D] hover:text-[#171614] hover:bg-[#ECE7DC] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto scrollbar-thin bg-[#FAF8F4]">{children}</div>
      </div>
    </div>
  );
}
