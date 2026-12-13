import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Bot,
  Send,
  Plus,
  PauseCircle,
  PlayCircle,
  Database,
  User,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api, getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';

const QUICK_PROMPTS = [
  'Is Oversized Linen Shirt available in Black size M? What is the price?',
  'Do you offer delivery?',
  'I want to buy 1 Oversized Linen Shirt in Black size M',
];

export default function AiAssistantPage() {
  const { formatMoney } = useAuth();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [channelFilter, setChannelFilter] = useState('All');

  const [messageMode, setMessageMode] = useState('customer'); // 'customer' (simulator) | 'manager'
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const chatEndRef = useRef(null);
  const lastConvIdRef = useRef(null);
  const lastMsgCountRef = useRef(0);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatForm, setNewChatForm] = useState({
    customerName: '',
    customerHandle: '',
    channel: 'instagram',
    initialMessage: 'Hi! Do you have the Oversized Linen Shirt in size M? What is the price?',
  });

  useEffect(() => {
    sendingRef.current = sending;
  }, [sending]);

  const fetchConversations = useCallback(
    async ({ silent = false } = {}) => {
      try {
        const { data } = await api.get('/conversations', {
          params: { channel: channelFilter },
        });
        setConversations(data.conversations);
        if (data.conversations.length > 0) {
          setSelectedId((prev) => prev || data.conversations[0]._id);
        }
      } catch (err) {
        if (!silent) {
          showToast(getApiError(err, 'Failed to load conversations.'), 'error');
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [channelFilter, showToast]
  );

  useEffect(() => {
    fetchConversations({ silent: false });

    const poll = () => {
      if (document.visibilityState === 'visible' && !sendingRef.current) {
        fetchConversations({ silent: true });
      }
    };

    const intervalId = setInterval(poll, 3000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible' && !sendingRef.current) {
        fetchConversations({ silent: true });
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [fetchConversations]);

  const activeConv = conversations.find((c) => c._id === selectedId) || null;
  const activeMsgCount = activeConv?.messages?.length || 0;

  useEffect(() => {
    if (!activeConv?._id) return;
    const switchedThread = lastConvIdRef.current !== activeConv._id;
    const receivedNewMessage = activeMsgCount > lastMsgCountRef.current;
    if (switchedThread || receivedNewMessage) {
      chatEndRef.current?.scrollIntoView({ behavior: switchedThread ? 'auto' : 'smooth' });
    }
    lastConvIdRef.current = activeConv._id;
    lastMsgCountRef.current = activeMsgCount;
  }, [activeConv?._id, activeMsgCount]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConv) return;
    setSending(true);
    try {
      const endpoint =
        messageMode === 'customer'
          ? `/conversations/${activeConv._id}/customer-message`
          : `/conversations/${activeConv._id}/manager-message`;

      const { data } = await api.post(endpoint, { text: inputText.trim() });
      setConversations((prev) =>
        prev.map((c) => (c._id === activeConv._id ? data.conversation : c))
      );
      setInputText('');
      if (data.createdOrder) {
        showToast(
          `Order ${data.createdOrder.orderNumber} created & stock reserved! Review in Orders.`
        );
      }
    } catch (err) {
      showToast(getApiError(err, 'Failed to send message.'), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleCreateConversation = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const { data } = await api.post('/conversations', newChatForm);
      setConversations((prev) => [data.conversation, ...prev]);
      setSelectedId(data.conversation._id);
      setNewChatOpen(false);
      setNewChatForm({
        customerName: '',
        customerHandle: '',
        channel: 'instagram',
        initialMessage: '',
      });
      showToast('Started new DM thread with live AI response.');
    } catch (err) {
      showToast(getApiError(err, 'Failed to start thread.'), 'error');
    } finally {
      setSending(false);
    }
  };

  const toggleAiPause = async () => {
    if (!activeConv) return;
    try {
      const { data } = await api.patch(`/conversations/${activeConv._id}`, {
        aiPaused: !activeConv.aiPaused,
      });
      setConversations((prev) =>
        prev.map((c) => (c._id === activeConv._id ? data.conversation : c))
      );
      showToast(data.conversation.aiPaused ? 'AI paused (Manual takeover)' : 'AI auto-reply resumed');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const updateStatus = async (status) => {
    if (!activeConv) return;
    try {
      const { data } = await api.patch(`/conversations/${activeConv._id}`, { status });
      setConversations((prev) =>
        prev.map((c) => (c._id === activeConv._id ? data.conversation : c))
      );
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const latestTrace =
    [...(activeConv?.messages || [])]
      .reverse()
      .find((m) => m.inventoryTrace && m.inventoryTrace.length > 0)?.inventoryTrace || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#171614]">
            AI DM & Sales Assistant
          </h1>
          <p className="text-sm text-[#6E675D]">
            Automated Instagram & Facebook DM replies grounded strictly in live MongoDB inventory.
          </p>
        </div>
        <button
          onClick={() => setNewChatOpen(true)}
          className="inline-flex items-center gap-2 bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.12em] px-4 py-2.5 rounded-sm transition"
        >
          <Plus className="w-4 h-4" /> Simulate New Customer DM
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-4 h-[calc(100vh-210px)] min-h-[560px]">
        {/* Left: Conversations List */}
        <div className="lg:col-span-3 bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] flex flex-col overflow-hidden">
          <div className="p-3 border-b border-[#DFD8CA]">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-sm border border-[#DFD8CA] text-xs font-medium bg-[#F5F2EB] text-[#171614]"
            >
              <option value="All">All Channels</option>
              <option value="instagram">Instagram DM</option>
              <option value="facebook">Facebook Messenger</option>
              <option value="web_simulator">Web Simulator</option>
            </select>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#ECE7DC] scrollbar-thin">
            {loading ? (
              <p className="p-4 text-xs text-[#6E675D]">Loading threads...</p>
            ) : conversations.length === 0 ? (
              <p className="p-4 text-xs text-[#6E675D]">No conversations yet.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c._id}
                  onClick={() => setSelectedId(c._id)}
                  className={`w-full text-left p-3.5 hover:bg-[#ECE7DC]/60 transition ${
                    selectedId === c._id ? 'bg-[#ECE7DC] border-l-4 border-[#171614]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#171614] truncate">
                      {c.customerName}
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-sm bg-[#F5F2EB] border border-[#DFD8CA] text-[#544E46]">
                      {c.channel === 'instagram' ? 'IG' : c.channel === 'facebook' ? 'FB' : 'WEB'}
                    </span>
                  </div>
                  <p className="text-xs text-[#6E675D] truncate mt-1">
                    {c.messages?.at(-1)?.text || 'New thread'}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <StatusBadge value={c.status} />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Center: Chat Stream */}
        <div className="lg:col-span-6 bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] flex flex-col overflow-hidden">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <Bot className="w-10 h-10 mb-2" />
              <p className="text-sm">Select a customer thread or simulate a new DM.</p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-slate-900">{activeConv.customerName}</h2>
                    <span className="text-xs text-slate-400">{activeConv.customerHandle}</span>
                  </div>
                  <p className="text-xs text-slate-500 capitalize">Channel: {activeConv.channel}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={activeConv.status}
                    onChange={(e) => updateStatus(e.target.value)}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium"
                  >
                    {[
                      'Active',
                      'Awaiting Customer',
                      'Collecting Order Details',
                      'Order Placed',
                      'Ghosting Risk',
                      'Resolved',
                    ].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  <button
                    onClick={toggleAiPause}
                    className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition ${
                      activeConv.aiPaused
                        ? 'bg-amber-50 border-amber-200 text-amber-700'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}
                  >
                    {activeConv.aiPaused ? (
                      <>
                        <PlayCircle className="w-3.5 h-3.5" /> Resume AI
                      </>
                    ) : (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" /> AI Active
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F5F2EB]/60 scrollbar-thin">
                {activeConv.messages.map((m, idx) => {
                  const isCustomer = m.sender === 'customer';
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 text-[11px] font-medium text-[#6E675D]">
                        {isCustomer ? (
                          <>
                            <User className="w-3 h-3" /> Customer
                          </>
                        ) : m.sender === 'ai' ? (
                          <>
                            <Sparkles className="w-3 h-3 text-[#8C7355]" /> Vendra AI
                          </>
                        ) : (
                          'Manager Reply'
                        )}
                      </div>
                      <div
                        className={`max-w-[85%] rounded-sm px-4 py-2.5 text-sm whitespace-pre-line ${
                          isCustomer
                            ? 'bg-[#FAF8F4] border border-[#DFD8CA] text-[#171614]'
                            : m.sender === 'ai'
                              ? 'bg-[#171614] text-[#F5F2EB]'
                              : 'bg-[#544E46] text-[#F5F2EB]'
                        }`}
                      >
                        {m.text}
                        {m.imageUrl && (
                          <img
                            src={m.imageUrl}
                            alt="Product"
                            className="mt-2.5 rounded-xl max-h-48 w-full object-cover border border-white/20 bg-white"
                          />
                        )}
                      </div>
                      {m.actionTaken && (
                        <span className="mt-1 text-[10px] font-mono text-slate-400">
                          Action: {m.actionTaken}
                        </span>
                      )}
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Quick prompts & composer */}
              <div className="p-3 border-t border-[#DFD8CA] bg-[#FAF8F4] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-sm bg-[#ECE7DC] p-0.5 text-xs border border-[#DFD8CA]">
                    <button
                      type="button"
                      onClick={() => setMessageMode('customer')}
                      className={`px-2.5 py-1 rounded-sm font-semibold transition ${
                        messageMode === 'customer' ? 'bg-[#171614] text-[#F5F2EB]' : 'text-[#544E46]'
                      }`}
                    >
                      Simulate Customer DM
                    </button>
                    <button
                      type="button"
                      onClick={() => setMessageMode('manager')}
                      className={`px-2.5 py-1 rounded-sm font-semibold transition ${
                        messageMode === 'manager' ? 'bg-[#171614] text-[#F5F2EB]' : 'text-[#544E46]'
                      }`}
                    >
                      Reply as Manager
                    </button>
                  </div>
                </div>

                {messageMode === 'customer' && (
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        onClick={() => setInputText(qp)}
                        className="text-[11px] bg-[#ECE7DC] hover:bg-[#DFD8CA] text-[#171614] px-2.5 py-1 rounded-sm truncate max-w-[230px]"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      messageMode === 'customer'
                        ? 'Type incoming customer DM (AI will check DB & respond)...'
                        : 'Type manual manager reply...'
                    }
                    className="flex-1 px-3.5 py-2.5 rounded-sm bg-white border border-[#DFD8CA] text-sm focus:outline-none focus:border-[#171614]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !inputText.trim()}
                    className="px-4 py-2.5 rounded-sm bg-[#171614] hover:bg-[#2E2B27] disabled:opacity-50 text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 transition"
                  >
                    <Send className="w-4 h-4" />
                    {sending ? '...' : 'Send'}
                  </button>
                </form>
              </div>
            </>
          )}
        </div>

        {/* Right: Live Inventory Trace & Guardrails */}
        <div className="lg:col-span-3 bg-[#FAF8F4]/95 backdrop-blur-sm rounded-sm border border-[#DFD8CA] p-4 flex flex-col overflow-y-auto space-y-4">
          <div className="flex items-center gap-2 border-b border-[#DFD8CA] pb-3">
            <Database className="w-4 h-4 text-[#8C7355]" />
            <h3 className="font-display text-lg font-semibold text-[#171614]">Live Inventory Trace</h3>
          </div>

          <div className="rounded-sm bg-emerald-50/80 border border-emerald-200 p-3 text-xs text-emerald-900 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              AI / Backend Guardrails Active
            </div>
            <p className="text-emerald-900/90">
              AI reads live stock only and creates orders as <strong>Pending</strong>. It never
              invents prices or confirms orders/payments directly.
            </p>
          </div>

          {activeConv?.interestedProducts?.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D] mb-2">
                Customer Interest
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeConv.interestedProducts.map((ip, i) => (
                  <span
                    key={i}
                    className="text-xs font-medium bg-[#ECE7DC] border border-[#DFD8CA] text-[#171614] px-2.5 py-1 rounded-sm"
                  >
                    {ip.productName}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E675D] mb-2">
              DB Records Checked by AI
            </p>
            {latestTrace.length === 0 ? (
              <p className="text-xs text-[#6E675D]">
                Send a product question to view live database records queried by the AI agent.
              </p>
            ) : (
              <div className="space-y-2">
                {latestTrace.map((t, i) => (
                  <div key={i} className="p-2.5 rounded-sm border border-[#DFD8CA] bg-[#F5F2EB] text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#171614]">{t.productName}</span>
                      <span className="font-bold text-[#8C7355]">{formatMoney(t.price)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[#544E46]">
                      <span>Avail: {t.availableStock}</span>
                      <StatusBadge value={t.availability} />
                    </div>
                    <p className="text-[11px] text-[#6E675D]">
                      Sizes: {(t.sizes || []).join(', ') || '—'} · Colours: {(t.colours || []).join(', ') || '—'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeConv?.draftOrder?.productName && (
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Order Collection State
              </p>
              <div className="text-xs space-y-1 text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <p><strong>Stage:</strong> {activeConv.draftOrder.stage}</p>
                <p><strong>Item:</strong> {activeConv.draftOrder.quantity}x {activeConv.draftOrder.productName}</p>
                {activeConv.draftOrder.customerName && (
                  <p><strong>Name:</strong> {activeConv.draftOrder.customerName}</p>
                )}
                {activeConv.draftOrder.customerPhone && (
                  <p><strong>Phone:</strong> {activeConv.draftOrder.customerPhone}</p>
                )}
                {activeConv.draftOrder.deliveryAddress && (
                  <p><strong>Address:</strong> {activeConv.draftOrder.deliveryAddress}</p>
                )}
                {activeConv.draftOrder.paymentMethod && (
                  <p><strong>Payment:</strong> {activeConv.draftOrder.paymentMethod}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* New Simulated DM Modal */}
      <Modal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="Simulate Incoming Customer DM"
        subtitle="Test how Vendra AI checks live inventory and guides customers to checkout."
      >
        <form onSubmit={handleCreateConversation} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name *</label>
              <input
                type="text"
                required
                value={newChatForm.customerName}
                onChange={(e) => setNewChatForm({ ...newChatForm, customerName: e.target.value })}
                placeholder="Neha Kapoor"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Handle</label>
              <input
                type="text"
                value={newChatForm.customerHandle}
                onChange={(e) => setNewChatForm({ ...newChatForm, customerHandle: e.target.value })}
                placeholder="@neha.styles"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Channel</label>
            <select
              value={newChatForm.channel}
              onChange={(e) => setNewChatForm({ ...newChatForm, channel: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="instagram">Instagram DM</option>
              <option value="facebook">Facebook Messenger</option>
              <option value="web_simulator">Web Simulator</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">First Message</label>
            <textarea
              rows={3}
              value={newChatForm.initialMessage}
              onChange={(e) => setNewChatForm({ ...newChatForm, initialMessage: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setNewChatOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2 rounded-sm bg-[#171614] hover:bg-[#2E2B27] text-[#F5F2EB] text-xs font-semibold uppercase tracking-[0.1em]"
            >
              {sending ? 'Starting...' : 'Start Conversation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
