export type ProductCategory =
  | 'Bangles'
  | 'Rings'
  | 'Earrings'
  | 'Necklaces'
  | 'Chains'
  | 'Bracelets'
  | 'Bridal Collection'
  | 'Traditional Collection';

export type ShopCategoryTab =
  | 'All Ornaments'
  | ProductCategory
  | 'Latest Arrivals';

export type ProductCraftStyle =
  | 'Jadau Kundan'
  | 'Victorian Polki'
  | 'Temple Gold'
  | 'Chandbali'
  | 'Jhumkas'
  | 'Studs'
  | 'Antique Kemp'
  | 'Fashion Gold';

export interface ProductVariant {
  id: string;
  name: string;
  swatchHex: string;
  priceDelta?: number;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductItem {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  category: ProductCategory;
  craftStyle: ProductCraftStyle;
  subtitle: string;
  description: string;
  ritualNote: string;
  price: number;
  originalPrice?: number;
  discountLabel?: string;
  tag?: string;
  image: string;
  secondaryImage: string;
  imageFocus?: string;
  variants: ProductVariant[];
  specs?: ProductSpec[];
  rating?: number;
  reviewCount?: number;
  inStock: boolean;
  isNewArrival?: boolean;
  featured?: boolean;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  image: string;
  variantId: string;
  variantName: string;
  swatchHex: string;
  quantity: number;
}

export type GalleryCategory =
  | 'Bridal Ornaments'
  | 'Traditional'
  | 'Bangles & Rings'
  | 'Earrings & Necklaces';

export interface GalleryItem {
  id: string;
  title: string;
  category: GalleryCategory;
  caption: string;
  lookNotes: string;
  image: string;
  imageFocus?: string;
  shopTo?: string;
}

export interface SignatureCollectionCard {
  id: string;
  title: string;
  eyebrow: string;
  tagline: string;
  startingPriceLabel: string;
  image: string;
  imageFocus?: string;
  to: string;
}

export interface TestimonialItem {
  id: string;
  clientName: string;
  occasion: string;
  location: string;
  collectionName: string;
  quote: string;
}
