import React, {useCallback, useEffect, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  CheckCircle2,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {useAuth} from '../hooks/useAuth';
import {useStore} from '../context/StoreContext';
import {formatINR, usePageMeta} from '../hooks/usePageMeta';
import {updateUserProfile} from '../services/authService';
import {
  createUserAddress,
  deleteUserAddress,
  listUserAddresses,
  setDefaultUserAddress,
} from '../services/addressService';
import {listCustomerOrders} from '../services/orderService';
import type {DbAddress} from '../types/database.types';
import type {OrderRecord} from '../types';
import {BrandLogo} from '../components/BrandLogo';
import {ProductMedia} from '../components/ProductMedia';

type AccountTab = 'orders' | 'profile' | 'addresses' | 'wishlist';

export const AccountPage: React.FC = () => {
  usePageMeta(
    'My Account | VILVAH BRIDAL JEWELLERY | SALEM',
    'Manage your VILVAH customer profile, saved delivery addresses, wishlist ornaments, and live order history.'
  );

  const navigate = useNavigate();
  const {user, profile, loading: authLoading, refreshProfile, signOut} = useAuth();
  const {products, wishlistIds, toggleWishlist, moveWishlistToCart} = useStore();

  const [tab, setTab] = useState<AccountTab>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [addresses, setAddresses] = useState<DbAddress[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(
    null
  );

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [pincode, setPincode] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // New Address form state
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrCity, setAddrCity] = useState('Salem');
  const [addrState, setAddrState] = useState('Tamil Nadu');
  const [addrPin, setAddrPin] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login?redirect=/account', {replace: true});
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setPhone(profile.phone || '');
      setCity(profile.city || 'Salem');
      setStateName(profile.state || 'Tamil Nadu');
      setPincode(profile.pincode || '');
      setAddrName((prev) => prev || profile.full_name || '');
      setAddrPhone((prev) => prev || profile.phone || '');
    }
  }, [profile]);

  const loadCustomerResources = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const [ordList, addrList] = await Promise.all([
        listCustomerOrders(user.id),
        listUserAddresses(user.id),
      ]);
      setOrders(ordList);
      setAddresses(addrList);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load account records.',
      });
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    void loadCustomerResources();
  }, [loadCustomerResources]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setFeedback(null);
    try {
      await updateUserProfile(user.id, {
        full_name: fullName,
        phone,
        city,
        state: stateName,
        pincode,
      });
      await refreshProfile();
      setFeedback({type: 'ok', text: 'Profile updated cleanly.'});
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingAddr(true);
    setFeedback(null);
    try {
      await createUserAddress(user.id, {
        full_name: addrName,
        phone: addrPhone,
        address_line: addrLine,
        landmark: addrLandmark,
        city: addrCity,
        state: addrState,
        pincode: addrPin,
        is_default: addresses.length === 0,
      });
      setAddrLine('');
      setAddrLandmark('');
      setAddrPin('');
      await loadCustomerResources();
      setFeedback({type: 'ok', text: 'Saved new delivery address.'});
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save address.',
      });
    } finally {
      setSavingAddr(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/', {replace: true});
  };

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  if (authLoading || !user) {
    return (
      <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen flex items-center justify-center p-8 text-sm">
        Loading your account...
      </div>
    );
  }

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-12 lg:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D4AF72]/35 pb-6">
          <div className="flex items-center gap-3.5">
            <BrandLogo size="md" />
            <div>
              <p className="text-xs text-[#D4AF72] font-medium">
                VILVAH BRIDAL JEWELLERY · Customer Portal
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#FFFFFF]">
                Welcome, {profile?.full_name || user.email}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#033D2E] hover:bg-[#0B6B50] border border-[#D4AF72]/50 text-xs font-medium text-[#FFFFFF] transition-colors self-start"
          >
            <LogOut className="w-3.5 h-3.5 text-[#D4AF72]" />
            Logout
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              {id: 'orders' as const, label: `My Orders (${orders.length})`, icon: Package},
              {id: 'profile' as const, label: 'Profile Settings', icon: UserIcon},
              {id: 'addresses' as const, label: `Addresses (${addresses.length})`, icon: MapPin},
              {id: 'wishlist' as const, label: `Wishlist (${wishlistProducts.length})`, icon: Heart},
            ]
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2.5 text-xs font-medium inline-flex items-center gap-2 border transition-colors ${
                  active
                    ? 'bg-[#FFFFFF] text-[#064E3B] border-[#FFFFFF] font-semibold'
                    : 'bg-[#033D2E] text-[#FAF8F2] border-[#D4AF72]/40 hover:bg-[#0B6B50]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            role="status"
            className={`p-3.5 text-xs border flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* TAB 1: ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4 text-[#242424]">
            {loadingData ? (
              <div className="bg-[#FFFFFF] p-10 text-center text-xs text-[#77766F]">
                Loading your orders...
              </div>
            ) : orders.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#D4AF72]/35 p-12 text-center space-y-4">
                <p className="font-serif text-2xl">You have not placed any orders yet</p>
                <Link
                  to="/shop"
                  className="inline-flex items-center justify-center px-6 py-3 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium hover:bg-[#0B6B50]"
                >
                  Browse Bridal &amp; Traditional Jewellery
                </Link>
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-[#FFFFFF] border border-[#D4AF72]/40 p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1EDE3] pb-3">
                    <div>
                      <p className="text-sm font-bold text-[#064E3B] tabular-nums">
                        Order #{ord.id}
                      </p>
                      <p className="text-xs text-[#77766F]">
                        Placed {new Date(ord.createdAt).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 rounded-full bg-[#FAF8F2] border border-[#D4AF72]/50 font-medium text-[#064E3B]">
                        Order: {ord.orderStatus}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] font-medium text-[#065F46]">
                        Payment: {ord.payment.status}
                      </span>
                      <span className="font-bold text-[#064E3B] text-sm tabular-nums ml-2">
                        {formatINR(ord.summary.finalOrderAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {ord.items.map((it, idx) => (
                      <div key={idx} className="flex items-center gap-3 p-2.5 bg-[#FAF8F2] border border-[#E6E1D6]">
                        {it.productImage && (
                          <img
                            src={it.productImage}
                            alt={it.productName}
                            className="w-12 h-12 object-contain bg-[#FFFFFF] border border-[#E6E1D6]"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium truncate">{it.productName}</p>
                          <p className="text-[#77766F]">
                            {it.variantName} · Qty {it.quantity}
                          </p>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {formatINR(it.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {ord.fulfillment?.trackingNumber && (
                    <p className="text-xs text-[#064E3B] font-medium">
                      Tracking: {ord.fulfillment.trackingNumber}
                      {ord.fulfillment.courierName ? ` (${ord.fulfillment.courierName})` : ''}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: PROFILE */}
        {tab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-[#FFFFFF] text-[#242424] border border-[#D4AF72]/35 p-6 sm:p-8 max-w-xl space-y-4"
          >
            <h2 className="font-serif text-2xl border-b border-[#F1EDE3] pb-3">
              Customer Profile Details
            </h2>
            <div className="space-y-1.5">
              <label className="block text-xs text-[#77766F]">Email Address</label>
              <input
                type="email"
                disabled
                value={user.email ?? ''}
                className="w-full h-10 px-3 bg-[#F1EDE3] border border-[#E6E1D6] text-xs text-[#77766F]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs">Phone Number *</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm"
              />
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="State"
                className="h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm"
              />
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="PIN Code"
                className="h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/40 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-3 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wide"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}

        {/* TAB 3: ADDRESSES */}
        {tab === 'addresses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-[#242424]">
            <form
              onSubmit={handleCreateAddress}
              className="lg:col-span-5 bg-[#FFFFFF] border border-[#D4AF72]/35 p-6 space-y-3.5 self-start"
            >
              <h2 className="font-serif text-2xl border-b border-[#F1EDE3] pb-2.5 inline-flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#064E3B]" />
                Add Delivery Address
              </h2>
              <input
                type="text"
                required
                value={addrName}
                onChange={(e) => setAddrName(e.target.value)}
                placeholder="Recipient Full Name *"
                className="w-full h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs"
              />
              <input
                type="tel"
                required
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                placeholder="Recipient Mobile Number *"
                className="w-full h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs"
              />
              <input
                type="text"
                required
                value={addrLine}
                onChange={(e) => setAddrLine(e.target.value)}
                placeholder="House / Street / Locality *"
                className="w-full h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs"
              />
              <input
                type="text"
                value={addrLandmark}
                onChange={(e) => setAddrLandmark(e.target.value)}
                placeholder="Landmark (Optional)"
                className="w-full h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="City *"
                  className="h-10 px-2.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  placeholder="State *"
                  className="h-10 px-2.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrPin}
                  onChange={(e) => setAddrPin(e.target.value)}
                  placeholder="PIN *"
                  className="h-10 px-2.5 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={savingAddr}
                className="w-full py-2.5 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-semibold"
              >
                {savingAddr ? 'Saving...' : 'Save Address'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {addresses.length === 0 ? (
                <div className="bg-[#FFFFFF] border border-[#D4AF72]/35 p-8 text-center text-xs text-[#77766F]">
                  No saved addresses yet. Add one for faster checkout.
                </div>
              ) : (
                addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-[#FFFFFF] border border-[#D4AF72]/35 p-5 flex items-start justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <strong className="text-sm text-[#064E3B]">{addr.full_name}</strong>
                        {addr.is_default && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] text-[10px] font-semibold">
                            Default
                          </span>
                        )}
                      </div>
                      <p>{addr.address_line}</p>
                      {addr.landmark && <p className="text-[#77766F]">Landmark: {addr.landmark}</p>}
                      <p>
                        {addr.city}, {addr.state} - {addr.pincode}
                      </p>
                      <p className="text-[#77766F]">Phone: {addr.phone}</p>
                    </div>
                    <div className="flex flex-col gap-2 shrink-0">
                      {!addr.is_default && (
                        <button
                          type="button"
                          onClick={async () => {
                            await setDefaultUserAddress(addr.id, user.id);
                            await loadCustomerResources();
                          }}
                          className="px-3 py-1.5 border border-[#064E3B] text-[#064E3B] text-[11px] hover:bg-[#FAF8F2]"
                        >
                          Set Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteUserAddress(addr.id, user.id);
                          await loadCustomerResources();
                        }}
                        className="p-2 text-[#991B1B] hover:bg-[#FEF2F2] self-end"
                        aria-label="Delete address"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: WISHLIST */}
        {tab === 'wishlist' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-[#242424]">
            {wishlistProducts.length === 0 ? (
              <div className="sm:col-span-2 lg:col-span-3 bg-[#FFFFFF] border border-[#D4AF72]/35 p-10 text-center space-y-3">
                <p className="font-serif text-2xl">Your wishlist is empty</p>
                <Link
                  to="/shop"
                  className="inline-flex px-6 py-2.5 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium"
                >
                  Explore Ornaments
                </Link>
              </div>
            ) : (
              wishlistProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-[#FFFFFF] border border-[#D4AF72]/35 p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex gap-3.5">
                    <Link to={`/shop/${prod.slug}`} className="w-20 h-20 bg-[#FAF8F2] p-1 border border-[#D4AF72]/25 shrink-0">
                      <ProductMedia image={prod.image} name={prod.name} className="w-full h-full object-contain" />
                    </Link>
                    <div className="min-w-0">
                      <Link to={`/shop/${prod.slug}`} className="font-serif text-lg hover:text-[#064E3B] line-clamp-2">
                        {prod.name}
                      </Link>
                      <p className="text-sm font-semibold text-[#064E3B] mt-1 tabular-nums">
                        {formatINR(prod.price)}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!prod.inStock}
                      onClick={() => void moveWishlistToCart(prod)}
                      className="flex-1 py-2 bg-[#064E3B] hover:bg-[#0B6B50] text-[#FFFFFF] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Move to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(prod.id, prod.name)}
                      className="px-3 py-2 border border-[#FECACA] text-[#991B1B] text-xs hover:bg-[#FEF2F2]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
