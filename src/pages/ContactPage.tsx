import { useState } from 'react';
import { Mail, MapPin, Phone, Send, CheckCircle2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { api, extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ContactPage() {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setError('Please complete all fields before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/contact', {
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast('Message saved. Our team will respond shortly.', 'success');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F4] text-[#17251D]">
      <Navbar />

      <section className="bg-[#123B2A] text-white border-b border-[#075B42]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Contact Us</h1>
          <p className="text-sm sm:text-base text-[#E8F0E8]/85 mt-2 max-w-2xl">
            Questions about onboarding your farm, cooperative partnerships, or buyer support? Reach
            our agricultural exchange desk directly.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-6 space-y-5">
              <h2 className="font-display text-lg font-bold text-[#17251D]">
                Regional Agricultural Support Desk
              </h2>
              <div className="space-y-4 text-sm text-[#66756B]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#075B42] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-[#17251D]">Central Exchange Office</p>
                    <p>AgriTech Market Commons, Sector 4, Pune, Maharashtra 411001</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#075B42] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-[#17251D]">Email Support</p>
                    <p>support@localfarmermarket.org</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#075B42] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-[#17251D]">Grower Helpline</p>
                    <p className="font-mono tabular-nums">+91 20 2550 8840</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-6 sm:p-8">
              {submitted ? (
                <div className="py-8 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-[#075B42] mx-auto" />
                  <h2 className="font-display text-xl font-bold text-[#17251D]">
                    Message Recorded Successfully
                  </h2>
                  <p className="text-sm text-[#66756B] max-w-md mx-auto">
                    Thank you for contacting the Local Farmer Market Information System. Your
                    message has been stored for review by our team.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-2 px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h2 className="font-display text-xl font-bold text-[#17251D]">Send a Message</h2>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
                    >
                      {error}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full name"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                      Subject *
                    </label>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. Farmer onboarding assistance"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                      Message *
                    </label>
                    <textarea
                      rows={5}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Write your question or feedback..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Submitting...' : 'Submit Message'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
