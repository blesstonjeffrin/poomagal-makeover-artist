import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {CheckCircle2, Package, Search, ShieldCheck, Truck} from 'lucide-react';
import {formatINR, usePageMeta} from '../hooks/usePageMeta';
import {isSupabaseConfigured} from '../lib/supabase';
import {
  trackPublicOrder,
  type PublicTrackedOrder,
} from '../services/orderService';
import {BrandLogo} from '../components/BrandLogo';

export const TrackOrderPage: React.FC = () => {
  usePageMeta(
    'Track Order | VILVAH BRIDAL JEWELLERY | SALEM',
    'Track your VILVAH BRIDAL JEWELLERY order status, dispatch details, and courier tracking number.'
  );

  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicTrackedOrder | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!isSupabaseConfigured) {
      setError(
        'Public live tracking activates once Supabase credentials are configured. For immediate order assistance, call or WhatsApp +91 9629958833.'
      );
      return;
    }

    setLoading(true);
    try {
      const found = await trackPublicOrder(orderNumber, phone);
      if (!found) {
        setError(
          'No matching order found. Please check your Order ID (e.g. VLV-XXXXXX) and the exact 10-digit phone number used during checkout.'
        );
        return;
      }
      setResult(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to track order.');
    } finally {
      setLoading(false);
    }
  };

  const stages = result
    ? [
        {label: 'Payment Received', ts: result.payment_received_at, icon: ShieldCheck},
        {label: 'Order Packed', ts: result.packed_at, icon: Package},
        {label: 'Order Dispatched', ts: result.dispatched_at, icon: Truck},
        {label: 'Order Delivered', ts: result.delivered_at, icon: CheckCircle2},
      ]
    : [];

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-12 lg:py-20 px-4">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center gap-3.5 border-b border-[#D4AF72]/35 pb-6">
          <BrandLogo size="md" />
          <div>
            <p className="text-xs text-[#D4AF72] font-medium">
              VILVAH BRIDAL JEWELLERY | SALEM · Live Order Tracking
            </p>
            <h1 className="font-serif text-4xl text-[#FFFFFF]">Track Your Order</h1>
          </div>
        </div>

        <form
          onSubmit={handleTrack}
          className="bg-[#FFFFFF] text-[#242424] border border-[#D4AF72]/40 p-6 sm:p-8 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="trk-ord" className="block text-xs font-medium">
                Order ID *
              </label>
              <input
                id="trk-ord"
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. VLV-104829"
                className="w-full h-11 px-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm uppercase focus:border-[#064E3B] focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="trk-phone" className="block text-xs font-medium">
                Registered Phone Number *
              </label>
              <input
                id="trk-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full h-11 px-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm focus:border-[#064E3B] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-3">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wide inline-flex items-center gap-2 disabled:opacity-65"
            >
              <Search className="w-4 h-4 text-[#D4AF72]" />
              {loading ? 'Checking Status...' : 'Track Order'}
            </button>

            <Link to="/login" className="text-xs text-[#064E3B] hover:underline">
              Signed-in customer? View Order History →
            </Link>
          </div>
        </form>

        {result && (
          <div className="bg-[#FFFFFF] text-[#242424] border border-[#D4AF72]/45 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1EDE3] pb-4">
              <div>
                <p className="text-sm font-bold text-[#064E3B]">
                  Order #{result.order_number}
                </p>
                <p className="text-xs text-[#77766F]">
                  Placed {new Date(result.created_at).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-3 py-1 rounded-full bg-[#FAF8F2] border border-[#C6A15B]/60 font-semibold text-[#064E3B]">
                  {result.order_status}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] font-semibold text-[#065F46]">
                  Payment: {result.payment_status}
                </span>
                <strong className="text-sm text-[#064E3B] tabular-nums ml-2">
                  {formatINR(result.total_amount)}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {stages.map((st) => {
                const Icon = st.icon;
                const done = Boolean(st.ts);
                return (
                  <div
                    key={st.label}
                    className={`p-3.5 border rounded-lg space-y-1 ${
                      done
                        ? 'bg-[#FAF8F2] border-[#C6A15B]'
                        : 'bg-[#FFFFFF] border-[#E6E1D6] opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#064E3B]">
                      <Icon className="w-4 h-4" />
                      <span>{st.label}</span>
                    </div>
                    <p className="text-[11px] text-[#77766F]">
                      {done && st.ts
                        ? new Date(st.ts).toLocaleString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Pending'}
                    </p>
                  </div>
                );
              })}
            </div>

            {result.tracking_number && (
              <div className="p-3 bg-[#FAF8F2] border border-[#C6A15B]/50 text-xs text-[#064E3B] font-medium">
                Courier Tracking: {result.tracking_number}
                {result.courier_name ? ` · ${result.courier_name}` : ''}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
