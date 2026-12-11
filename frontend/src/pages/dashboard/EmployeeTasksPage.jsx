import { useEffect, useState, useCallback } from 'react';
import { ClipboardCheck, PackageCheck, CheckCircle2, Bell } from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';

export default function EmployeeTasksPage() {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    try {
      const { data } = await api.get('/tasks');
      setTasks(data.tasks);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load packing tasks.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const updateTask = async (taskId, body, msg) => {
    try {
      const { data } = await api.patch(`/tasks/${taskId}`, body);
      setTasks((prev) => prev.map((t) => (t._id === taskId ? data.task : t)));
      if (msg) showToast(msg);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Employee Packing Tasks</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Collect items from shelves, verify quality, pack properly, and place at the dispatch counter.
        </p>
      </div>

      {loading ? (
        <div className="p-8 text-sm text-slate-500">Loading your packing queue...</div>
      ) : tasks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <PackageCheck className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">No packing tasks assigned right now</p>
          <p className="text-xs text-slate-500">
            Tasks appear automatically as soon as the manager confirms a customer order.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {tasks.map((t) => (
            <div key={t._id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-brand-600" />
                    <span className="font-bold text-slate-900">{t.orderNumber}</span>
                    <StatusBadge value={t.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Customer: {t.customerName} · {t.deliveryOption}
                  </p>
                </div>
                {!t.assignedTo && (
                  <button
                    onClick={() => updateTask(t._id, { claimTask: true }, 'Task claimed!')}
                    className="px-3 py-1.5 rounded-lg bg-brand-50 text-brand-700 text-xs font-semibold hover:bg-brand-100"
                  >
                    Claim Task
                  </button>
                )}
              </div>

              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3.5 text-xs text-indigo-950 font-medium leading-relaxed">
                {t.instructions}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Items to Collect
                </p>
                {t.items.map((it, idx) => (
                  <label
                    key={idx}
                    className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={it.collected}
                      onChange={() => updateTask(t._id, { toggleItemIndex: idx })}
                      className="rounded text-brand-600"
                    />
                    <span
                      className={`text-sm ${
                        it.collected ? 'line-through text-slate-400' : 'text-slate-800 font-medium'
                      }`}
                    >
                      {it.quantity}× {it.productName}{' '}
                      {[it.colour, it.size ? `Size ${it.size}` : ''].filter(Boolean).join(', ')}
                    </span>
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                {!t.packingCompleted && (
                  <button
                    onClick={() =>
                      updateTask(t._id, { packingCompleted: true }, 'Marked packing completed!')
                    }
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Packing Completed
                  </button>
                )}
                {!t.readyAtDispatch && (
                  <button
                    onClick={() =>
                      updateTask(
                        t._id,
                        { readyAtDispatch: true },
                        'Order placed at dispatch counter!'
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ClipboardCheck className="w-4 h-4" /> Place at Dispatch Counter
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
