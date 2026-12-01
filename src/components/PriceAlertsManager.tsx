import { useState, useEffect } from 'react';
import { Bell, Plus, Trash2, CheckCircle2, TrendingUp, AlertTriangle, ShieldCheck } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';

interface AlertRule {
  id: number;
  commodity_name: string;
  district: string;
  target_price_per_quintal: number;
  direction: 'above' | 'below';
  is_active: number;
  created_at: string;
}

interface NotificationItem {
  id: number;
  category: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  body: string;
  commodity_name: string;
  district: string;
  is_read: number;
  created_at: string;
}

export default function PriceAlertsManager() {
  const { showToast } = useToast();
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  // New alert form state
  const [commodity, setCommodity] = useState('Tomato');
  const [district, setDistrict] = useState('Mysuru');
  const [targetPrice, setTargetPrice] = useState('');
  const [direction, setDirection] = useState<'above' | 'below'>('above');
  const [submitting, setSubmitting] = useState(false);

  const loadAlertData = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ notifications: NotificationItem[]; rules: AlertRule[] }>('/notifications');
      setRules(res.data.rules || []);
      setNotifications(res.data.notifications || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load price alerts.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlertData();
  }, []);

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(targetPrice);
    if (Number.isNaN(priceNum) || priceNum <= 0) {
      showToast('Please enter a valid target price in ₹/quintal.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/notifications/rules', {
        commodity_name: commodity,
        district,
        target_price_per_quintal: priceNum,
        direction,
      });
      showToast('Price alert subscription created successfully!', 'success');
      setRules((prev) => [res.data.rule, ...prev]);
      if (res.data.notifications) {
        setNotifications(res.data.notifications);
      }
      setTargetPrice('');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to create price alert rule.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkRead = async (id: number) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
      );
    } catch {
      // Non-blocking
    }
  };

  return (
    <div className="space-y-8">
      {/* Create Rule Card */}
      <div className="rounded-2xl bg-[#10251C] border border-[#254434] p-6 space-y-5 shadow-[0_18px_48px_-20px_rgba(2,10,7,0.72)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#19C37D]/15 border border-[#19C37D]/35 text-[#19C37D]">
            <Bell className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-[#F3F8F4]">
              Subscribe to Real-Time Price Alerts
            </h2>
            <p className="text-xs text-[#A6B8AC]">
              Get notified immediately when APMC wholesale market prices cross your target thresholds.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateRule} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2">
          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A6B8AC] mb-1.5">
              Commodity
            </label>
            <select
              value={commodity}
              onChange={(e) => setCommodity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1D16] border border-[#254434] text-sm text-[#F3F8F4] focus:outline-none focus:border-[#19C37D]"
            >
              {['Tomato', 'Onion', 'Potato', 'Ragi', 'Paddy / Rice', 'Wheat', 'Banana', 'Mango', 'Turmeric', 'Coconut'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A6B8AC] mb-1.5">
              District / Mandi
            </label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1D16] border border-[#254434] text-sm text-[#F3F8F4] focus:outline-none focus:border-[#19C37D]"
            >
              {['Mysuru', 'Mandya', 'Bengaluru', 'Pune', 'Satara', 'Nashik', 'Jalandhar', 'Ratnagiri', 'All'].map((d) => (
                <option key={d} value={d}>
                  {d} {d !== 'All' ? 'District' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A6B8AC] mb-1.5">
              Condition
            </label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'above' | 'below')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1D16] border border-[#254434] text-sm text-[#F3F8F4] focus:outline-none focus:border-[#19C37D]"
            >
              <option value="above">Price Rises Above (≥)</option>
              <option value="below">Price Drops Below (≤)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A6B8AC] mb-1.5">
              Target Price (₹/quintal)
            </label>
            <input
              type="number"
              required
              min="1"
              step="10"
              placeholder="e.g. 2800"
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1D16] border border-[#254434] text-sm text-[#F3F8F4] focus:outline-none focus:border-[#19C37D] tabular-nums"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#19C37D] text-[#07130F] font-display font-semibold text-sm hover:bg-[#6EE7B7] transition-colors disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Setting...' : 'Create Alert'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Active Rules & Triggered Alerts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Rules List */}
        <div className="lg:col-span-5 rounded-2xl bg-[#10251C] border border-[#254434] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#F3F8F4]">
              Active Subscriptions ({rules.length})
            </h3>
            <span className="text-xs font-mono text-[#19C37D]">Live Watch</span>
          </div>

          {rules.length === 0 ? (
            <p className="text-xs text-[#A6B8AC] py-6 text-center">
              No price alert rules configured yet. Create one above to monitor APMC markets.
            </p>
          ) : (
            <div className="space-y-3">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl bg-[#0B1D16] border border-[#254434] p-4 flex items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#F3F8F4]">
                      {rule.commodity_name} <span className="text-xs text-[#19C37D] font-normal">({rule.district})</span>
                    </p>
                    <p className="text-xs text-[#A6B8AC]">
                      When modal price is <strong className="text-[#F3F8F4]">{rule.direction}</strong> ₹{rule.target_price_per_quintal}/qtl
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#19C37D]/15 text-[#19C37D] text-[11px] font-mono font-semibold uppercase">
                    Active
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Triggered Notifications Feed */}
        <div className="lg:col-span-7 rounded-2xl bg-[#10251C] border border-[#254434] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#F3F8F4]">
              Alert Feed & Opportunities ({notifications.filter((n) => n.is_read === 0).length} Unread)
            </h3>
            <span className="text-xs font-mono text-[#E8B44F]">Real-Time Radar</span>
          </div>

          {loading ? (
            <p className="text-xs text-[#A6B8AC] py-6 text-center">Loading notifications...</p>
          ) : notifications.length === 0 ? (
            <p className="text-xs text-[#A6B8AC] py-6 text-center">
              No alert triggers or market opportunities recorded yet.
            </p>
          ) : (
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {notifications.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 transition-colors space-y-2 ${
                    item.is_read === 0
                      ? 'bg-[#142D22] border-[#19C37D]/40'
                      : 'bg-[#0B1D16] border-[#254434] opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {item.severity === 'warning' || item.severity === 'critical' ? (
                        <AlertTriangle className="w-4 h-4 text-[#E8B44F] shrink-0" />
                      ) : (
                        <TrendingUp className="w-4 h-4 text-[#19C37D] shrink-0" />
                      )}
                      <h4 className="text-sm font-bold text-[#F3F8F4]">{item.title}</h4>
                    </div>
                    {item.is_read === 0 && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(item.id)}
                        className="text-[11px] text-[#19C37D] hover:underline shrink-0"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#A6B8AC] leading-relaxed">{item.body}</p>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#A6B8AC]/60 pt-1">
                    <span>District: {item.district}</span>
                    <span>{new Date(item.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
