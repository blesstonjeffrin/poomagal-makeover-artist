import {BrowserRouter, Navigate, Route, Routes, useLocation} from 'react-router-dom';
import {MessageCircle} from 'lucide-react';
import {StoreProvider} from './context/StoreContext';
import {AuthProvider} from './context/AuthContext';
import {BUSINESS_INFO} from './data/siteData';
import {ScrollToTop} from './components/ScrollToTop';
import {ScrollProgressBar} from './components/ScrollProgressBar';
import {BackToTopButton} from './components/BackToTopButton';
import {Navbar} from './components/Navbar';
import {Footer} from './components/Footer';
import {CartDrawer} from './components/CartDrawer';
import {SearchOverlay} from './components/SearchOverlay';
import {QuickViewModal} from './components/QuickViewModal';
import {ToastFeedback} from './components/ToastFeedback';
import {HomePage} from './pages/HomePage';
import {ShopPage} from './pages/ShopPage';
import {ProductDetailPage} from './pages/ProductDetailPage';
import {CartPage} from './pages/CartPage';
import {CheckoutPage} from './pages/CheckoutPage';
import {AboutPage} from './pages/AboutPage';
import {GalleryPage} from './pages/GalleryPage';
import {ContactPage} from './pages/ContactPage';
import {LoginPage} from './pages/LoginPage';
import {AccountPage} from './pages/AccountPage';
import {TrackOrderPage} from './pages/TrackOrderPage';
import {AdminLoginPage} from './pages/admin/AdminLoginPage';
import {AdminDashboardPage} from './pages/admin/AdminDashboardPage';

function AppShell() {
  const {pathname} = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  if (isAdminRoute) {
    return (
      <Routes>
        <Route path="/admin" element={<AdminLoginPage />} />
        <Route path="/admin/forgot-password" element={<AdminLoginPage />} />
        <Route path="/admin/reset-password" element={<AdminLoginPage />} />
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/settings" element={<AdminDashboardPage />} />
        <Route path="/admin/settings/profile" element={<AdminDashboardPage />} />
        <Route path="/admin/settings/security" element={<AdminDashboardPage />} />
        <Route path="/admin/settings/account" element={<AdminDashboardPage />} />
        <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
      </Routes>
    );
  }

  return (
    <>
      <ScrollProgressBar />
      <div className="min-h-screen flex flex-col bg-[#064E3B] text-[#FAF8F2]">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/shop/:slug" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<LoginPage />} />
            <Route path="/forgot-password" element={<LoginPage />} />
            <Route path="/reset-password" element={<LoginPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/track-order" element={<TrackOrderPage />} />
            <Route path="/services/*" element={<Navigate to="/shop" replace />} />
            <Route path="/book" element={<Navigate to="/shop?category=Bridal%20Collection" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
        <CartDrawer />
        <SearchOverlay />
        <QuickViewModal />
        <ToastFeedback />

        {/* Floating Back to Top Action */}
        <BackToTopButton />

        {/* Sleek WhatsApp Showroom Concierge Action */}
        <a
          href={BUSINESS_INFO.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contact VILVAH BRIDAL JEWELLERY on WhatsApp"
          className="fixed bottom-4 right-4 z-30 h-10 px-4 bg-[#033D2E] text-[#FFFFFF] border border-[#D4AF72]/65 shadow-lg inline-flex items-center gap-2 text-xs font-medium hover:bg-[#0B6B50] transition-colors"
        >
          <MessageCircle className="w-4 h-4 text-[#D4AF72]" />
          <span>Contact us</span>
        </a>
      </div>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <StoreProvider>
          <ScrollToTop />
          <AppShell />
        </StoreProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
