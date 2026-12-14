export type UserRole = 'customer' | 'admin';

export interface DbProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface DbCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface DbProduct {
  id: string;
  category_id: string | null;
  category_name: string;
  name: string;
  slug: string;
  craft_style: string;
  subtitle: string;
  description: string;
  short_description: string;
  ritual_note: string;
  sku: string | null;
  price: number;
  sale_price: number | null;
  original_price: number | null;
  discount_percent: number;
  discount_label: string | null;
  tag: string | null;
  stock_quantity: number;
  product_images: string[];
  variants: {id: string; name: string; swatchHex: string; priceDelta?: number}[];
  specs: {label: string; value: string}[];
  featured: boolean;
  is_new_arrival: boolean;
  is_active: boolean;
  rating: number | null;
  review_count: number | null;
  created_at: string;
  updated_at: string;
}

export interface DbAddress {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  address_line: string;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
  created_at: string;
}

export interface DbInventoryLog {
  id: string;
  product_id: string;
  change_type: 'order_placed' | 'order_cancelled' | 'admin_adjustment' | 'initial_seed';
  quantity_changed: number;
  previous_quantity: number;
  new_quantity: number;
  reference_id: string | null;
  notes: string;
  created_by: string | null;
  created_at: string;
}

export interface DbPaymentRecord {
  id: string;
  order_id: string;
  user_id: string | null;
  payment_gateway: string;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  amount: number;
  refund_amount: number;
  payment_status: string;
  payment_method: string;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}
