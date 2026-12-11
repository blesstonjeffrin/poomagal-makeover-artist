import React, {useState} from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  Video,
} from 'lucide-react';
import {BUSINESS_INFO} from '../data/siteData';
import {usePageMeta} from '../hooks/usePageMeta';
import {Reveal} from '../components/Reveal';

export const ContactPage: React.FC = () => {
  usePageMeta(
    'Contact Us | VILVAH BRIDAL JEWELLERY | SALEM',
    'Contact VILVAH BRIDAL JEWELLERY in Salem, Tamil Nadu, India. Call 9629958833, connect on WhatsApp, book a video call, or get Google Maps directions.'
  );

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Video Call Booking Request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !message.trim()) {
      setError('Please enter your name, phone number, and message.');
      return;
    }
    setError(null);
    setSubmitted(true);
  };

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-12 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        <Reveal className="max-w-3xl space-y-4">
          <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF72] font-medium">
            {BUSINESS_INFO.brandFullHeader}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#FFFFFF]">
            Contact Us &amp; Video Call Booking
          </h1>
          <p className="text-base text-[#FAF8F2]/85 leading-relaxed">
            {BUSINESS_INFO.tagline} Reach us directly by phone or WhatsApp for bridal jewellery inquiries and remote video call browsing.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start text-[#242424]">
          {/* Official Contact Card */}
          <div className="lg:col-span-5 space-y-6">
            <Reveal className="bg-[#FFFFFF] border border-[#D4AF72]/35 p-6 sm:p-8 space-y-6">
              <div className="space-y-2 border-b border-[#D4AF72]/25 pb-4">
                <p className="text-xs text-[#0B6B50] font-medium">
                  Official Showroom Details
                </p>
                <h2 className="font-serif text-2xl text-[#242424]">
                  {BUSINESS_INFO.brandName}
                </h2>
                <p className="text-xs text-[#242424]/70">
                  {BUSINESS_INFO.tagline}
                </p>
              </div>

              <div className="space-y-4 text-sm text-[#242424]/80">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#D4AF72] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-[#242424]">Location</p>
                    <p className="leading-relaxed mt-0.5">
                      {BUSINESS_INFO.locationLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#D4AF72] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-[#242424]">Phone Number</p>
                    <a
                      href={BUSINESS_INFO.phoneHref}
                      className="text-[#064E3B] hover:text-[#0B6B50] underline underline-offset-4 tabular-nums mt-0.5 inline-block font-semibold"
                    >
                      {BUSINESS_INFO.phoneDisplay}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Video className="w-4 h-4 text-[#D4AF72] shrink-0 mt-1" />
                  <div>
                    <p className="font-medium text-[#242424]">Service</p>
                    <p className="text-[#064E3B] font-medium mt-0.5">
                      {BUSINESS_INFO.videoCallLabel}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={BUSINESS_INFO.phoneHref}
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call Now
                </a>
                <a
                  href={BUSINESS_INFO.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 border border-[#064E3B] text-[#064E3B] text-xs font-medium hover:bg-[#FAF8F2] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              </div>
              <a
                href={BUSINESS_INFO.mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#FAF8F2] border border-[#D4AF72] text-[#064E3B] text-xs font-semibold hover:bg-[#064E3B] hover:text-[#FFFFFF] transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#D4AF72]" />
                Get Directions
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </Reveal>

            {/* Dedicated Video Call Booking Card */}
            <Reveal
              delayMs={80}
              className="bg-[#033D2E] text-[#FAF8F2] border border-[#D4AF72]/50 p-6 sm:p-7 space-y-4"
            >
              <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#D4AF72] font-medium">
                <Video className="w-4 h-4" />
                <span>{BUSINESS_INFO.videoCallLabel}</span>
              </div>
              <h3 className="font-serif text-2xl text-[#FFFFFF] leading-snug">
                Can&apos;t Visit Our Showroom? Discover Your Favourite Bridal Jewellery Through a Video Call!
              </h3>
              <p className="text-xs text-[#FAF8F2]/80 leading-relaxed">
                Call {BUSINESS_INFO.phoneDisplay} or message us on WhatsApp to request a live video call view of our bridal and traditional jewellery collections.
              </p>
              <a
                href={BUSINESS_INFO.phoneHref}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#FFFFFF] text-[#064E3B] text-xs font-semibold tracking-wider uppercase hover:bg-[#FAF8F2] transition-colors"
              >
                <Video className="w-4 h-4" />
                Book a Video Call
              </a>
            </Reveal>
          </div>

          {/* Inquiry Form + Google Maps Directions Card */}
          <div className="lg:col-span-7 space-y-6">
            <Reveal className="bg-[#FFFFFF] border border-[#D4AF72]/35 p-6 sm:p-8">
              {submitted ? (
                <div className="py-8 space-y-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[#0B6B50] shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#0B6B50]">
                        Inquiry Ready
                      </p>
                      <h2 className="font-serif text-3xl text-[#242424]">
                        Thank You, {name}
                      </h2>
                      <p className="text-sm text-[#242424]/75">
                        Your message details are ready. Connect with {BUSINESS_INFO.brandName} via WhatsApp or call {BUSINESS_INFO.phoneDisplay} directly.
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap gap-3">
                    <a
                      href={`${BUSINESS_INFO.whatsappHref}?text=${encodeURIComponent(
                        `Hello ${BUSINESS_INFO.brandName}, ${subject} from ${name} (${phone}): ${message}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-6 py-3 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-medium transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Send Inquiry on WhatsApp
                    </a>
                    <a
                      href={BUSINESS_INFO.phoneHref}
                      className="inline-flex items-center gap-2 px-6 py-3 border border-[#064E3B] text-[#064E3B] text-xs font-medium hover:bg-[#FAF8F2]"
                    >
                      <Phone className="w-4 h-4" />
                      Call {BUSINESS_INFO.phoneDisplay}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setMessage('');
                      }}
                      className="px-6 py-3 border border-[#D4AF72] text-xs font-medium text-[#242424] hover:bg-[#FAF8F2]"
                    >
                      New Inquiry
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-serif text-2xl text-[#242424]">
                      Send an Inquiry or Video Call Request
                    </h2>
                    <p className="text-xs text-[#242424]/70">
                      Ask about bridal sets, traditional collections, bangle sizes, or video call jewellery browsing.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="cnt-name" className="block text-xs text-[#242424]/75">
                        Your Name *
                      </label>
                      <input
                        id="cnt-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        placeholder="Full name"
                        className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="cnt-phone" className="block text-xs text-[#242424]/75">
                        Phone / WhatsApp *
                      </label>
                      <input
                        id="cnt-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        placeholder="Phone number"
                        className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="cnt-email" className="block text-xs text-[#242424]/75">
                        Email (Optional)
                      </label>
                      <input
                        id="cnt-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="cnt-subject" className="block text-xs text-[#242424]/75">
                        Inquiry Topic
                      </label>
                      <select
                        id="cnt-subject"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full h-11 px-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                      >
                        <option>Video Call Booking Request</option>
                        <option>Bridal Jewellery Inquiry</option>
                        <option>Bangles &amp; Ring Sizing</option>
                        <option>Traditional &amp; New Arrivals</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cnt-message" className="block text-xs text-[#242424]/75">
                      Message &amp; Jewellery Details *
                    </label>
                    <textarea
                      id="cnt-message"
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      required
                      placeholder="Share the jewellery styles, bridal sets, or bangles you wish to see..."
                      className="w-full p-3.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-sm text-[#242424] focus:border-[#064E3B] focus:outline-none"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="text-xs font-medium text-[#991B1B]">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="px-8 py-3.5 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
                  >
                    Submit Inquiry
                  </button>
                </form>
              )}
            </Reveal>

            {/* Google Maps Showroom Location Card */}
            <Reveal
              delayMs={90}
              className="bg-[#FFFFFF] border border-[#D4AF72]/35 p-6 sm:p-8 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-[#0B6B50] font-medium">
                    Showroom Location
                  </p>
                  <h3 className="font-serif text-2xl text-[#242424]">
                    {BUSINESS_INFO.brandFullHeader}
                  </h3>
                  <p className="text-xs text-[#242424]/75">
                    {BUSINESS_INFO.locationLabel}
                  </p>
                </div>
                <a
                  href={BUSINESS_INFO.mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-semibold whitespace-nowrap self-start sm:self-auto transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[#D4AF72]" />
                  Get Directions
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-xs text-[#242424]/70 border-t border-[#D4AF72]/25 pt-4">
                Tap <strong>Get Directions</strong> above to open our verified showroom pin directly in Google Maps or the Maps application on your phone.
              </p>
            </Reveal>
          </div>
        </div>
      </div>
    </div>
  );
};
