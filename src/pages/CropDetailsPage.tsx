import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Phone, Mail, Calendar, Award, Send, CheckCircle2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CropImage from '../components/CropImage';
import { AvailabilityText } from '../components/CropCard';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Crop } from '../types';

export default function CropDetailsPage() {
  const { id } = useParams();
  const { user, recordViewedCrop } = useAuth();
  const { showToast } = useToast();

  const [crop, setCrop] = useState<Crop | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [requestedQty, setRequestedQty] = useState('10');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [enquirySent, setEnquirySent] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadCrop() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get<{ crop: Crop }>(`/crops/${id}`);
        if (!active) return;
        setCrop(res.data.crop);
        recordViewedCrop(res.data.crop);
      } catch (err) {
        if (active) setError(extractApiError(err, 'Unable to load crop details.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCrop();
    return () => {
      active = false;
    };
  }, [id, recordViewedCrop]);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crop) return;
    if (!user) {
      showToast('Please sign in or register to send an enquiry to this farmer.', 'info');
      return;
    }

    const qty = Number(requestedQty);
    if (Number.isNaN(qty) || qty <= 0) {
      showToast('Please enter a valid requested quantity.', 'error');
      return;
    }
    if (!message.trim()) {
      showToast('Please write a brief message regarding pickup or delivery.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/enquiries', {
        crop_id: crop.id,
        requested_quantity: qty,
        message: message.trim(),
      });
      setEnquirySent(true);
      setMessage('');
      showToast('Enquiry sent directly to the farmer.', 'success');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F4] text-[#17251D]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#075B42] hover:text-[#123B2A] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Marketplace</span>
        </Link>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 aspect-[4/3] rounded-xl bg-white border border-[#E3EAE3] animate-pulse" />
            <div className="lg:col-span-5 h-96 rounded-xl bg-white border border-[#E3EAE3] animate-pulse" />
          </div>
        ) : error || !crop ? (
          <div className="bg-white rounded-xl border border-[#E3EAE3] p-12 text-center space-y-3">
            <h1 className="font-display text-xl font-bold text-[#17251D]">Crop Listing Unavailable</h1>
            <p className="text-sm text-[#66756B]">{error || 'The requested crop was not found.'}</p>
            <Link
              to="/marketplace"
              className="inline-block mt-2 px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold"
            >
              Return to Marketplace
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Gallery & Description */}
            <div className="lg:col-span-7 space-y-6 lg:sticky lg:top-24">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E3EAE3] bg-white">
                <CropImage
                  src={crop.image_path}
                  alt={crop.crop_name}
                  title={crop.crop_name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="bg-white rounded-xl border border-[#E3EAE3] p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold text-[#17251D]">
                  Harvest Description & Quality Notes
                </h2>
                <p className="text-sm sm:text-base text-[#66756B] leading-relaxed">
                  {crop.description}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E3EAE3]">
                  <div>
                    <p className="text-xs text-[#66756B] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Harvest Date</span>
                    </p>
                    <p className="font-mono tabular-nums text-sm font-medium text-[#17251D] mt-1">
                      {crop.harvest_date}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#66756B] flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5" />
                      <span>Quality Grade</span>
                    </p>
                    <p className="text-sm font-medium text-[#17251D] mt-1">{crop.quality}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#66756B] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Origin</span>
                    </p>
                    <p className="text-sm font-medium text-[#17251D] mt-1">
                      {crop.village}, {crop.district}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Contiguous Purchase / Enquiry & Farmer Details */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-xl border border-[#E3EAE3] p-6 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#66756B]">
                    <span>{crop.category}</span>
                    <AvailabilityText status={crop.availability_status} />
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D] tracking-tight">
                    {crop.crop_name}
                  </h1>
                </div>

                <div className="py-4 border-y border-[#E3EAE3] flex items-baseline justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#66756B]">Farmer Listed Price</p>
                    <p className="font-mono tabular-nums text-3xl font-bold text-[#123B2A] mt-0.5">
                      ₹{Number(crop.price).toLocaleString('en-IN')}
                      <span className="text-sm font-sans font-normal text-[#66756B]">
                        {' '}
                        / {crop.price_unit}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#66756B]">Available Stock</p>
                    <p className="font-mono tabular-nums text-lg font-semibold text-[#17251D] mt-0.5">
                      {Number(crop.quantity).toLocaleString('en-IN')} {crop.quantity_unit}
                    </p>
                  </div>
                </div>

                {/* Farmer Details */}
                <div className="space-y-3">
                  <h2 className="font-display text-sm font-semibold text-[#17251D]">
                    Grower Contact Information
                  </h2>
                  <div className="text-sm space-y-1.5 text-[#66756B]">
                    <p className="font-medium text-[#17251D]">
                      {crop.farm_name ? `${crop.farm_name} (${crop.farmer_name})` : crop.farmer_name}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#075B42] shrink-0" />
                      <span>
                        {crop.village}, {crop.district}, {crop.state}
                      </span>
                    </p>
                    {crop.farmer_phone && (
                      <p className="flex items-center gap-2 font-mono tabular-nums text-xs">
                        <Phone className="w-4 h-4 text-[#075B42] shrink-0" />
                        <span>{crop.farmer_phone}</span>
                      </p>
                    )}
                    {crop.farmer_email && (
                      <p className="flex items-center gap-2 text-xs">
                        <Mail className="w-4 h-4 text-[#075B42] shrink-0" />
                        <span>{crop.farmer_email}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Direct Enquiry Form */}
                <div className="pt-4 border-t border-[#E3EAE3]">
                  <h2 className="font-display text-base font-semibold text-[#17251D] mb-3">
                    Contact Farmer / Request Quantity
                  </h2>

                  {enquirySent ? (
                    <div className="rounded-lg bg-[#E8F0E8] p-4 space-y-2">
                      <div className="flex items-center gap-2 text-[#123B2A] font-semibold text-sm">
                        <CheckCircle2 className="w-4 h-4 text-[#075B42]" />
                        <span>Enquiry Delivered to Farmer</span>
                      </div>
                      <p className="text-xs text-[#17251D]">
                        You can track responses and updates in your dashboard enquiries tab.
                      </p>
                      <button
                        type="button"
                        onClick={() => setEnquirySent(false)}
                        className="text-xs font-semibold text-[#075B42] hover:underline"
                      >
                        Send Another Enquiry
                      </button>
                    </div>
                  ) : !user ? (
                    <div className="rounded-lg bg-[#FAF9F4] border border-[#E3EAE3] p-4 space-y-3">
                      <p className="text-xs text-[#66756B] leading-relaxed">
                        Sign in as a Consumer to send quantity enquiries directly to{' '}
                        {crop.farmer_name} and track farmer responses.
                      </p>
                      <div className="flex items-center gap-3">
                        <Link
                          to="/login"
                          className="px-4 py-2 rounded-lg bg-[#123B2A] text-white text-xs font-semibold hover:bg-[#075B42] transition-colors"
                        >
                          Sign In to Enquire
                        </Link>
                        <Link
                          to="/register?role=consumer"
                          className="px-4 py-2 rounded-lg border border-[#E3EAE3] bg-white text-[#17251D] text-xs font-semibold hover:bg-[#E8F0E8] transition-colors"
                        >
                          Register
                        </Link>
                      </div>
                    </div>
                  ) : user.id === crop.farmer_id ? (
                    <p className="text-xs text-[#66756B]">
                      This is your own crop listing. Manage price and inventory from your Farmer
                      Portal.
                    </p>
                  ) : (
                    <form onSubmit={handleEnquirySubmit} className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-[#17251D] mb-1">
                          Requested Quantity ({crop.quantity_unit})
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="0.5"
                          required
                          value={requestedQty}
                          onChange={(e) => setRequestedQty(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums text-[#17251D] focus:outline-none focus:border-[#075B42]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#17251D] mb-1">
                          Message to {crop.farmer_name}
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Share preferred pickup date, packaging needs, or delivery district..."
                          className="w-full px-3.5 py-2 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm text-[#17251D] placeholder:text-[#66756B] focus:outline-none focus:border-[#075B42]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting || crop.availability_status === 'unavailable'}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-50"
                      >
                        <Send className="w-4 h-4" />
                        <span>{submitting ? 'Sending Enquiry...' : 'Contact Farmer'}</span>
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
