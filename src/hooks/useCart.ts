import {useStore} from '../context/StoreContext';

export function useCart() {
  const {
    cart,
    cartCount,
    subtotal,
    comboSavingsTotal,
    discountAmount,
    total,
    couponCode,
    couponLabel,
    isCartOpen,
    setCartOpen,
    addToCart,
    addComboToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    applyCoupon,
    removeCoupon,
    validateCartWithServer,
  } = useStore();

  return {
    cart,
    cartCount,
    subtotal,
    comboSavingsTotal,
    discountAmount,
    total,
    couponCode,
    couponLabel,
    isCartOpen,
    setCartOpen,
    addToCart,
    addComboToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    applyCoupon,
    removeCoupon,
    validateCartWithServer,
  };
}
