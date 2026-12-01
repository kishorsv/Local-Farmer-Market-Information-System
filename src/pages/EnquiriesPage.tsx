import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Enquiry, EnquiryStatus } from '../types';

export default function EnquiriesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    api
      .get<{ enquiries: Enquiry[] }>('/enquiries')
      .then((res) => {
        if (active) setEnquiries(res.data.enquiries);
      })
      .catch((err) => showToast(extractApiError(err), 'error'))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, showToast]);

  const handleUpdate = async (enq: Enquiry, status: EnquiryStatus) => {
    try {
      const reply = replyDrafts[enq.id] ?? enq.farmer_reply;
      await api.put(`/enquiries/${enq.id}`, { status, farmer_reply: reply });
      setEnquiries((prev) =>
        prev.map((item) =>
          item.id === enq.id ? { ...item, status, farmer_reply: reply } : item
        )
      );
      showToast('Enquiry updated.', 'success');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F4] text-[#17251D]">
      <Navbar />

      <div className="bg-[#123B2A] text-white border-b border-[#075B42]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="font-display text-3xl font-bold tracking-tight">Customer Enquiries</h1>
          <p className="text-sm text-[#E8F0E8]/85 mt-1">
            Direct communication between consumers and local farmers.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {!user ? (
          <div className="bg-white rounded-xl border border-[#E3EAE3] p-10 text-center space-y-4">
            <MessageSquare className="w-10 h-10 text-[#075B42] mx-auto" />
            <h2 className="font-display text-xl font-bold text-[#17251D]">
              Sign In to View Enquiries
            </h2>
            <p className="text-sm text-[#66756B]">
              Authenticate as a Consumer or Farmer to view and manage direct crop enquiries.
            </p>
            <Link
              to="/login"
              className="inline-block px-5 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold"
            >
              Sign In
            </Link>
          </div>
        ) : loading ? (
          <div className="h-48 rounded-xl border border-[#E3EAE3] bg-white animate-pulse" />
        ) : enquiries.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E3EAE3] p-12 text-center space-y-3">
            <MessageSquare className="w-9 h-9 text-[#075B42] mx-auto" />
            <p className="text-sm text-[#66756B]">No enquiries found for your account yet.</p>
            <Link
              to="/marketplace"
              className="inline-block px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold"
            >
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {enquiries.map((enq) => (
              <div
                key={enq.id}
                className="bg-white rounded-xl border border-[#E3EAE3] p-6 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E3EAE3]">
                  <div>
                    <Link
                      to={`/crops/${enq.crop_id}`}
                      className="font-display text-base font-semibold text-[#123B2A] hover:underline"
                    >
                      {enq.crop_name}
                    </Link>
                    <p className="text-xs text-[#66756B] mt-0.5">
                      {user.role === 'farmer'
                        ? `Buyer: ${enq.consumer_name} (${enq.consumer_phone})`
                        : `Farmer: ${enq.farm_name || enq.farmer_name} (${enq.farmer_phone})`}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold uppercase text-[#075B42]">
                    {enq.requested_quantity} {enq.quantity_unit} · {enq.status}
                  </span>
                </div>

                <p className="text-sm text-[#17251D]">{enq.message}</p>

                {enq.farmer_reply && (
                  <div className="rounded-lg bg-[#E8F0E8]/60 p-3 text-sm text-[#123B2A]">
                    <span className="font-semibold">Farmer Reply: </span>
                    {enq.farmer_reply}
                  </div>
                )}

                {user.role === 'farmer' && (
                  <div className="pt-2 space-y-2">
                    <textarea
                      rows={2}
                      value={replyDrafts[enq.id] ?? enq.farmer_reply}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                      }
                      placeholder="Write a response..."
                      className="w-full px-3.5 py-2 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleUpdate(enq, 'responded')}
                        className="px-4 py-1.5 rounded-lg bg-[#123B2A] text-white text-xs font-semibold"
                      >
                        Respond
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdate(enq, 'resolved')}
                        className="px-4 py-1.5 rounded-lg border border-[#E3EAE3] text-xs font-semibold text-[#075B42]"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
