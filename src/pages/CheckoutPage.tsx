import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {CheckCircle2, CreditCard, ShieldCheck, Smartphone, Sparkles, Truck} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {formatINR, usePageMeta} from '../hooks/usePageMeta';
import type {CartItem} from '../types';
import {BrandLogo} from '../components/BrandLogo';

type PaymentConcept = 'upi' | 'card' | 'cod';
type DeliveryOption = 'courier' | 'pickup';

export const CheckoutPage: React.FC = () => {
  usePageMeta(
    'Checkout | VILVAH BRIDAL JEWELLERY | SALEM',
    'Complete your jewellery order summary, delivery selection, and payment review at VILVAH BRIDAL JEWELLERY, Salem.'
  );

  const {
    cart,
    subtotal,
    comboSavingsTotal,
    discountAmount,
    total,
    couponCode,
    clearCart,
    validateCartWithServer,
    refreshCatalog,
  } = useStore();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Salem');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [pincode, setPincode] = useState('636001');
  const [instructions, setInstructions] = useState('');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>('courier');
  const [paymentMethod, setPaymentMethod] = useState<PaymentConcept>('upi');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoSubmitted, setDemoSubmitted] = useState<{
    orderRef: string;
    snapshotTotal: number;
    snapshotCount: number;
    snapshotSavings: number;
    snapshotItems: CartItem[];
    hasComboItems: boolean;
  } | null>(null);

  useEffect(() => {
    void validateCartWithServer();
  }, [validateCartWithServer]);

  const handleFillDemoCustomer = () => {
    setName('Ananya Ramesh (Sample)');
    setPhone('9629958833');
    setEmail('sample.client@example.com');
    setAddress('Salem, Tamil Nadu');
    setCity('Salem');
    setStateName('Tamil Nadu');
    setPincode('636001');
    setInstructions('Call prior to delivery.');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !email.trim() || !address.trim()) {
      setError('Please complete all required customer and delivery fields.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const productLines = cart.filter((c) => c.itemType !== 'combo');
      const comboLines = cart.filter((c) => c.itemType === 'combo');
      const comboSubtotal = comboLines.reduce(
        (sum, c) => sum + c.price * c.quantity,
        0
      );

      let confirmedProductTotal = 0;
      let orderRef = `VLV-CMB-${Math.floor(10000 + Math.random() * 90000)}`;

      if (productLines.length > 0) {
        const res = await fetch('/api/checkout', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            items: productLines.map((c) => ({
              productId: c.productId,
              variantId: c.variantId,
              quantity: c.quantity,
            })),
            couponCode,
            deliveryMethod: deliveryOption,
            paymentMethod,
            customer: {
              name: name.trim(),
              phone: phone.trim(),
              email: email.trim(),
              address: address.trim(),
              city: city.trim(),
              state: stateName.trim(),
              pincode: pincode.trim(),
              instructions: instructions.trim(),
            },
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          orderRef?: string;
          total?: number;
        };
        if (!res.ok || !data.ok) {
          setError(
            data.error ?? 'Unable to verify checkout pricing. Please review your bag.'
          );
          await validateCartWithServer();
          return;
        }
        orderRef = data.orderRef ?? orderRef;
        confirmedProductTotal =
          typeof data.total === 'number'
            ? data.total
            : Math.max(0, subtotal - comboSubtotal - discountAmount);
      }

      const finalTotal = confirmedProductTotal + comboSubtotal;
      const totalPieces = cart.reduce((sum, item) => {
        if (item.itemType === 'combo' && item.comboItems) {
          const perComboCount = item.comboItems.reduce(
            (s, sub) => s + sub.quantity,
            0
          );
          return sum + perComboCount * item.quantity;
        }
        return sum + item.quantity;
      }, 0);

      const snapshotItems = [...cart];
      const snapshotSavings = comboSavingsTotal + discountAmount;

      clearCart();
      await refreshCatalog();
      setDemoSubmitted({
        orderRef,
        snapshotTotal: finalTotal || total,
        snapshotCount: totalPieces,
        snapshotSavings,
        snapshotItems,
        hasComboItems: comboLines.length > 0,
      });
      window.scrollTo({top: 0, behavior: 'smooth'});
    } catch {
      setError('Network error while validating checkout totals. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (demoSubmitted) {
    return (
      <div className="bg-[#064E3B] text-[#242424] min-h-screen py-14 lg:py-24">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 bg-[#FFFFFF] border border-[#D4AF72]/40 p-8 sm:p-12 space-y-6">
          <div className="flex items-start gap-4">
            <CheckCircle2 className="w-8 h-8 text-[#0B6B50] shrink-0 mt-1" />
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#0B6B50]">
                Order Preview Confirmed · {demoSubmitted.orderRef}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#242424]">
                Thank You for Shopping With VILVAH BRIDAL JEWELLERY
              </h1>
            </div>
          </div>

          <div className="p-4 bg-[#FAF8F2] border border-[#D4AF72]/45 text-xs text-[#242424] leading-relaxed">
            <strong>Frontend Order Preview Notice:</strong>{' '}
            {demoSubmitted.hasComboItems
              ? 'Combo offer items are evaluated cleanly on the frontend while Supabase integration is pending; orders, inventory, and payments are not permanently stored for sample combos.'
              : 'No real transaction or payment was processed. Live payment gateway integration (such as Razorpay or UPI) can be connected in a production environment.'}
          </div>

          {demoSubmitted.snapshotItems.length > 0 && (
            <div className="p-4 bg-[#FAF8F2] border border-[#D4AF72]/35 space-y-2.5 text-xs">
              <p className="font-semibold text-[#064E3B] uppercase tracking-wider text-[11px]">
                Ordered Jewellery &amp; Combo Details
              </p>
              <ul className="divide-y divide-[#D4AF72]/20">
                {demoSubmitted.snapshotItems.map((line) => (
                  <li
                    key={`${line.productId}-${line.variantId}`}
                    className="py-2 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#242424]">
                        {line.name} × {line.quantity}
                        {line.itemType === 'combo' && (
                          <span className="ml-2 px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[9px] uppercase">
                            Combo
                          </span>
                        )}
                      </p>
                      <p className="text-[#242424]/70">{line.variantName}</p>
                      {line.itemType === 'combo' && line.comboItems && (
                        <p className="text-[11px] text-[#064E3B]">
                          Includes:{' '}
                          {line.comboItems
                            .map((s) => `${s.name} (×${s.quantity})`)
                            .join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-semibold text-[#064E3B] block">
                        {formatINR(line.price * line.quantity)}
                      </span>
                      {line.originalPrice && line.originalPrice > line.price && (
                        <span className="text-[10px] line-through text-[#242424]/55">
                          {formatINR(line.originalPrice * line.quantity)}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <dl className="grid grid-cols-2 gap-4 text-sm pt-2 border-t border-[#D4AF72]/25">
            <div>
              <dt className="text-xs text-[#242424]/70">Customer</dt>
              <dd className="font-medium text-[#242424] mt-0.5">{name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#242424]/70">Order Total</dt>
              <dd className="font-semibold tabular-nums text-[#242424] mt-0.5">
                {formatINR(demoSubmitted.snapshotTotal)} ({demoSubmitted.snapshotCount} pieces)
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#242424]/70">Delivery Option</dt>
              <dd className="text-[#242424] mt-0.5">
                {deliveryOption === 'pickup'
                  ? 'Salem Showroom Pickup'
                  : 'Insured Courier Delivery'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#242424]/70">Selected Payment UI</dt>
              <dd className="text-[#242424] mt-0.5 uppercase">{paymentMethod}</dd>
            </div>
          </dl>

          <div className="pt-4 flex flex-wrap gap-3">
            <Link
              to="/shop"
              className="px-6 py-3 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-medium tracking-wide transition-colors"
            >
              Continue Shopping Ornaments
            </Link>
            <Link
              to="/shop?category=Bridal%20Collection"
              className="px-6 py-3 border border-[#064E3B] text-[#064E3B] text-xs font-medium hover:bg-[#FAF8F2] transition-colors"
            >
              Explore Bridal Collection
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-12 lg:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="space-y-2 border-b border-[#D4AF72]/35 pb-6">
          <div className="flex items-center gap-3.5">
            <BrandLogo size="md" />
            <div>
              <p className="text-xs text-[#D4AF72] font-medium">
                VILVAH BRIDAL JEWELLERY | SALEM · Checkout Preview
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#FFFFFF]">
                Checkout
              </h1>
            </div>
          </div>
          <p className="text-sm text-[#FAF8F2]/85">
            Verify your delivery details and preferred payment option for your selected ornaments.
          </p>
        </div>

        {cart.length === 0 ? (
          <div className="bg-[#FFFFFF] text-[#242424] border border-[#D4AF72]/40 p-12 text-center space-y-4">
            <p className="font-serif text-2xl text-[#242424]">
              Add ornaments to your bag before checking out
            </p>
            <Link
              to="/shop"
              className="inline-flex items-center justify-center px-6 py-3 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-medium transition-colors"
            >
              Browse All Ornaments
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start text-[#242424]"
          >
            <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#D4AF72]/35 p-6 sm:p-8 space-y-8">
              {/* Customer Info */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-2xl text-[#242424]">
                    1. Customer &amp; Delivery Details
                  </h2>
                  <button
                    type="button"
                    onClick={handleFillDemoCustomer}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FAF8F2] border border-[#D4AF72]/55 text-[11px] font-medium text-[#064E3B] hover:border-[#064E3B] transition-colors"
                  >
                    <Sparkles className="w-3 h-3 text-[#D4AF72]" />
                    Fill Sample Client Data
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="chk-name" className="block text-xs text-[#242424]/75">
                      Full Name *
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="Customer full name"
                      className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="chk-phone" className="block text-xs text-[#242424]/75">
                      Phone Number *
                    </label>
                    <input
                      id="chk-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      placeholder="+91 98XXX XXXXX"
                      className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="chk-email" className="block text-xs text-[#242424]/75">
                    Email Address *
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="customer@example.com"
                    className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="chk-address" className="block text-xs text-[#242424]/75">
                    Street Address *
                  </label>
                  <input
                    id="chk-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                    placeholder="Apartment, street, landmark"
                    className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="chk-city" className="block text-xs text-[#242424]/75">
                      City
                    </label>
                    <input
                      id="chk-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="chk-state" className="block text-xs text-[#242424]/75">
                      State
                    </label>
                    <input
                      id="chk-state"
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="chk-pin" className="block text-xs text-[#242424]/75">
                      PIN Code
                    </label>
                    <input
                      id="chk-pin"
                      type="text"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] tabular-nums focus:border-[#064E3B] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="chk-instructions" className="block text-xs text-[#242424]/75">
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    id="chk-instructions"
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Landmark, call before arrival, or gift wrap preference"
                    className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                  />
                </div>
              </div>

              {/* Delivery Selection */}
              <div className="space-y-3 pt-4 border-t border-[#D4AF72]/25">
                <h2 className="font-serif text-2xl text-[#242424]">
                  2. Delivery Method
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryOption('courier')}
                    className={`p-4 text-left border transition-colors ${
                      deliveryOption === 'courier'
                        ? 'border-[#064E3B] bg-[#FAF8F2]'
                        : 'border-[#D4AF72]/35 hover:border-[#064E3B]/50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#064E3B]">
                      Insured Courier Delivery
                    </p>
                    <p className="text-xs text-[#242424]/70 mt-1">
                      2–4 business days · Complimentary
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryOption('pickup')}
                    className={`p-4 text-left border transition-colors ${
                      deliveryOption === 'pickup'
                        ? 'border-[#064E3B] bg-[#FAF8F2]'
                        : 'border-[#D4AF72]/35 hover:border-[#064E3B]/50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#064E3B]">
                      Salem Showroom Pickup
                    </p>
                    <p className="text-xs text-[#242424]/70 mt-1">
                      Collect at VILVAH BRIDAL JEWELLERY, Salem, Tamil Nadu
                    </p>
                  </button>
                </div>
              </div>

              {/* Payment Method UI */}
              <div className="space-y-3 pt-4 border-t border-[#D4AF72]/25">
                <h2 className="font-serif text-2xl text-[#242424]">
                  3. Payment Selection
                </h2>
                <div className="space-y-2.5">
                  {[
                    {
                      id: 'upi' as PaymentConcept,
                      title: 'UPI / QR Payment',
                      desc: 'Google Pay, PhonePe, or BHIM UPI',
                      icon: Smartphone,
                    },
                    {
                      id: 'card' as PaymentConcept,
                      title: 'Credit / Debit Card',
                      desc: 'Visa, Mastercard, RuPay',
                      icon: CreditCard,
                    },
                    {
                      id: 'cod' as PaymentConcept,
                      title: 'Pay on Delivery / Showroom Counter',
                      desc: 'Cash or UPI verification upon parcel receipt',
                      icon: Truck,
                    },
                  ].map((option) => {
                    const Icon = option.icon;
                    const active = paymentMethod === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setPaymentMethod(option.id)}
                        className={`w-full p-4 flex items-start gap-3.5 text-left border transition-colors ${
                          active
                            ? 'border-[#064E3B] bg-[#FAF8F2]'
                            : 'border-[#D4AF72]/35 hover:border-[#064E3B]/50'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-[#D4AF72] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-[#064E3B]">
                            {option.title}
                          </p>
                          <p className="text-xs text-[#242424]/70 mt-0.5">
                            {option.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-[#0B6B50]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-6 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors disabled:opacity-70"
              >
                {submitting ? 'Verifying Live Pricing...' : 'Place Order Preview'}
              </button>
            </div>

            {/* Summary */}
            <aside className="lg:col-span-5 bg-[#FFFFFF] border border-[#D4AF72]/35 p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
              <h2 className="font-serif text-2xl text-[#242424] border-b border-[#D4AF72]/25 pb-4">
                Bag Summary
              </h2>

              <ul className="divide-y divide-[#D4AF72]/20 max-h-80 overflow-y-auto">
                {cart.map((item) => (
                  <li
                    key={`${item.productId}-${item.variantId}`}
                    className="py-3 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium text-[#242424] truncate">
                        {item.name} × {item.quantity}
                      </p>
                      <p className="text-[#242424]/65 truncate">{item.variantName}</p>
                      {item.itemType === 'combo' && item.comboItems && (
                        <p className="text-[11px] text-[#064E3B]">
                          Includes: {item.comboItems.map((s) => s.name).join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="tabular-nums font-semibold text-[#064E3B] block">
                        {formatINR(item.price * item.quantity)}
                      </span>
                      {item.originalPrice && item.originalPrice > item.price && (
                        <span className="tabular-nums text-[10px] text-[#242424]/55 line-through block">
                          {formatINR(item.originalPrice * item.quantity)}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              <div className="space-y-2.5 pt-4 border-t border-[#D4AF72]/25 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#242424]/70">Bag Subtotal</span>
                  <span className="tabular-nums text-[#242424]">
                    {formatINR(subtotal)}
                  </span>
                </div>
                {comboSavingsTotal > 0 && (
                  <div className="flex justify-between text-[#064E3B] font-medium">
                    <span>Combo Bundle Savings</span>
                    <span className="tabular-nums">Saved {formatINR(comboSavingsTotal)}</span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#0B6B50] font-medium">
                    <span>Promo Savings (Eligible Items)</span>
                    <span className="tabular-nums">−{formatINR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#242424]/70">Insured Delivery</span>
                  <span className="text-[#064E3B] font-medium">Complimentary</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#D4AF72]/25 text-base font-semibold">
                  <span className="text-[#242424]">Order Total</span>
                  <span className="tabular-nums text-[#242424]">
                    {formatINR(total)}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-[11px] text-[#242424]/75">
                <ShieldCheck className="w-4 h-4 text-[#D4AF72] shrink-0 mt-0.5" />
                <span>
                  Every ornament is inspected and packed in velvet keepsake boxes prior to dispatch.
                </span>
              </div>
            </aside>
          </form>
        )}
      </div>
    </div>
  );
};
