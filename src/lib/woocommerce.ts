import { requestCatalogueJson } from '@/lib/catalogueRequest';
import {
  resolvePublicSellerAssetUrl,
} from '@/api/publicSellers';
import { deduplicateProductImages } from '@/lib/productGallery';
import { isTestCatalogueListing } from '../../shared/publicCataloguePolicy.js';
import { cleanCatalogueText, stripSupplierMarkers } from '../../shared/catalogueText.js';

const STORE_URL =
  import.meta.env.VITE_WOOCOMMERCE_STORE_URL || `https://${'digitalhood'}.info`;

const PAYMENTS_API_URL =
  import.meta.env.VITE_PAYMENTS_API_URL || 'https://payments.digitalhood.info';

const STORE_PRODUCTS_API = `${STORE_URL}/wp-json/wc/store/v1/products`;

const MARKETPLACE_PRODUCTS_API = `${PAYMENTS_API_URL}/api/products`;
const MARKETPLACE_SEARCH_API = `${PAYMENTS_API_URL}/api/search/products`;
const HOME_DISCOVERY_API = `${PAYMENTS_API_URL}/api/discovery/home`;
const FAST_HOME_DISCOVERY_API = '/api/public/home-discovery';

const PRODUCT_DETAIL_FRESH_MS = 30_000;
const PRODUCT_DETAIL_STALE_MS = 90_000;
const PRODUCT_DETAIL_TIMEOUT_MS = 10_000;
const PRODUCT_DETAIL_CACHE_PREFIX = 'digitalhood_product_detail_v2:';
const PRODUCT_DETAIL_CACHE_INDEX = `${PRODUCT_DETAIL_CACHE_PREFIX}index`;
const PRODUCT_DETAIL_CACHE_MAX = 12;
const productDetailCache = new Map<string, { data: unknown; storedAt: number }>();
const productDetailRequests = new Map<string, Promise<unknown>>();
const homeDiscoveryRequests = new Map<string, Promise<HomeDiscoveryResponse>>();

export type MarketplaceStockTone = 'success' | 'warning' | 'danger' | 'muted';

export type WooProductAttribute = {
  id: number;
  name: string;
  taxonomy: string | null;
  options: string[];
  variation?: boolean;
};

export type WooProductSpecification = {
  label: string;
  value: string;
};

export type WooProductVariation = {
  id: number;
  parentId: number;
  name: string;
  price: number;
  regularPrice?: number;
  salePrice?: number;
  onSale?: boolean;
  priceHtml: string;
  image: string;
  inStock: boolean;
  purchasable: boolean;
  stockStatus: string;
  stockQuantity: number | null;
  manageStock: boolean;
  stockManagedByParent?: boolean;
  stockLabel: string;
  stockTone: MarketplaceStockTone;
  canAddToCart: boolean;
  attributes: Record<string, string>;

  // Snake_case fields kept for shared stock helpers/cart compatibility
  stock_status?: string;
  stock_quantity?: number | null;
  manage_stock?: boolean;
  stock_label?: string;
  stock_tone?: MarketplaceStockTone;
  can_add_to_cart?: boolean;
};

export type WooProductImageVariant = {
  thumb?: string;
  card?: string;
  medium?: string;
  large?: string;
  original?: string;
};

export type WooProduct = {
  id: number;
  name: string;
  slug: string;
  type: string;
  permalink: string;
  price: number;
  regularPrice?: number;
  salePrice?: number;
  onSale?: boolean;
  priceHtml: string;
  image: string;
  imageThumb?: string;
  imageCard?: string;
  imageMedium?: string;
  imageLarge?: string;
  imageOriginal?: string;
  images: string[];
  imageVariants?: WooProductImageVariant[];
  description: string;
  descriptionHtml: string;
  shortDescription: string;
  shortDescriptionHtml: string;
  inStock: boolean;
  purchasable: boolean;
  hasOptions: boolean;
  addToCartText: string;

  stockStatus: string;
  stockQuantity: number | null;
  manageStock: boolean;
  stockLabel: string;
  stockTone: MarketplaceStockTone;
  canAddToCart: boolean;

  totalSales: number;
  averageRating: number;
  ratingCount: number;
  reviewCount: number;
  sku?: string;
  brand?: string;
  condition?: string;
  specifications: WooProductSpecification[];
  dateCreated?: string;
  discoveryBadge?: string;
  discoveryReason?: string;
  discoveryStrategy?: string;

  seller?: {
    id?: string;
    customerId?: string | number;
    storeName?: string;
    key?: string;
    url?: string;
    verified?: boolean;
    avatarUrl?: string;
    profilePhotoUrl?: string;
    logoUrl?: string;
    coverPhotoUrl?: string;
  } | null;
  sellerStoreName?: string;
  sellerKey?: string;
  sellerUrl?: string;
  sellerVerified?: boolean;
  sellerCustomerId?: string | number;
  sellerAvatarUrl?: string;
  sellerProfilePhotoUrl?: string;
  sellerCoverPhotoUrl?: string;

  categoryIds: number[];
  categories: {
    id: number;
    name: string;
    slug: string;
  }[];
  attributes: WooProductAttribute[];
  variations: WooProductVariation[];

  // Snake_case fields kept for shared stock helpers/cart compatibility
  stock_status?: string;
  stock_quantity?: number | null;
  manage_stock?: boolean;
  stock_label?: string;
  stock_tone?: MarketplaceStockTone;
  can_add_to_cart?: boolean;
  total_sales?: number;
  average_rating?: string;
  rating_count?: number;
  review_count?: number;
};

export type WooProductReview = {
  id: string | number;
  reviewer: string;
  review: string;
  title?: string;
  rating: number;
  verified: boolean;
  dateCreated?: string;
  tags?: string[];
  dimensions?: Record<string, number>;
  media?: Array<{
    id?: string;
    type: 'image' | 'video';
    url: string;
    thumbnailUrl?: string;
    mimeType?: string;
  }>;
  response?: {
    text?: string;
    responderRole?: string;
  } | null;
};

export type WooProductReviewSummary = {
  count: number;
  averageRating: number;
  positivePercent: number;
};

export type WooProductReviewsResponse = {
  reviews: WooProductReview[];
  summary: WooProductReviewSummary;
};

export type WooCategory = {
  id: number;
  name: string;
  slug: string;
  description: string;
  productCount: number;
  image: string;
};

export type WooProductsResponse = {
  products: WooProduct[];
  total: number;
  totalPages: number;
};

export type MarketplaceFacetOption = {
  value: string;
  label: string;
  count: number;
};

export type MarketplaceSearchFacets = {
  categories: MarketplaceFacetOption[];
  brands: MarketplaceFacetOption[];
  storage: MarketplaceFacetOption[];
  ram: MarketplaceFacetOption[];
  colours: MarketplaceFacetOption[];
  conditions: MarketplaceFacetOption[];
  connectivity: MarketplaceFacetOption[];
  sellers: MarketplaceFacetOption[];
  stock: MarketplaceFacetOption[];
  price: {
    min: number;
    max: number;
  };
};

export type MarketplaceSearchRequest = {
  query?: string;
  page?: number;
  perPage?: number;
  sort?: string;
  category?: string | string[];
  brand?: string | string[];
  storage?: string | string[];
  ram?: string | string[];
  colour?: string | string[];
  condition?: string | string[];
  connectivity?: string | string[];
  seller?: string | string[];
  minPrice?: number | null;
  maxPrice?: number | null;
  minRating?: number | null;
  onSale?: boolean;
};

export type MarketplaceSearchResponse = WooProductsResponse & {
  page: number;
  perPage: number;
  facets: MarketplaceSearchFacets;
  searchProvider: string;
  searchTimeMs: number | null;
};

export type HomeDiscoveryShelves = {
  hero: WooProduct[];
  newArrivals: WooProduct[];
  personalized: WooProduct[];
  deals: WooProduct[];
  bestSellers: WooProduct[];
  trending: WooProduct[];
  flashSales: WooProduct[];
};

export type HomeDiscoveryResponse = {
  shelves: HomeDiscoveryShelves;
  personalization: {
    active: boolean;
    interestCount: number;
  };
  strategyVersion: string;
  rotationKey: string;
  uniqueProductCount: number;
};

type RawHomeDiscoveryResponse = {
  shelves?: Partial<Record<keyof HomeDiscoveryShelves, unknown>>;
  personalization?: {
    active?: unknown;
    interestCount?: unknown;
  };
  strategyVersion?: unknown;
  rotationKey?: unknown;
  uniqueProductCount?: unknown;
};

function stripHtml(html = '') {
  return html.replace(/<[^>]*>/g, '').trim();
}

async function parseJsonResponse(response: Response) {
  const text = await response.text();

  let data: any;

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw Object.assign(new Error(
      `Server returned non-JSON response. Status: ${
        response.status
      }. Response started with: ${text.slice(0, 120)}`
    ), { status: response.status });
  }

  if (!response.ok) {
    throw Object.assign(new Error(
      data?.details ||
        data?.message ||
        data?.error ||
        `Request failed with status ${response.status}`
    ), { status: response.status });
  }

  return data;
}

function readProductDetailCache(key: string) {
  const memory = productDetailCache.get(key);
  if (memory) return memory;

  try {
    const raw = window.sessionStorage.getItem(`${PRODUCT_DETAIL_CACHE_PREFIX}${key}`);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || !parsed.storedAt) return null;
    productDetailCache.set(key, parsed);
    return parsed as { data: unknown; storedAt: number };
  } catch {
    return null;
  }
}

function rememberProductDetail(key: string, data: unknown) {
  const entry = { data, storedAt: Date.now() };
  productDetailCache.delete(key);
  productDetailCache.set(key, entry);

  while (productDetailCache.size > PRODUCT_DETAIL_CACHE_MAX) {
    const oldest = productDetailCache.keys().next().value;
    if (!oldest) break;
    productDetailCache.delete(oldest);
  }

  try {
    const storedIndex = JSON.parse(
      window.sessionStorage.getItem(PRODUCT_DETAIL_CACHE_INDEX) || '[]'
    );
    const index = Array.isArray(storedIndex)
      ? storedIndex.filter((item) => typeof item === 'string' && item !== key)
      : [];
    index.push(key);

    while (index.length > PRODUCT_DETAIL_CACHE_MAX) {
      const oldest = index.shift();
      if (oldest) window.sessionStorage.removeItem(`${PRODUCT_DETAIL_CACHE_PREFIX}${oldest}`);
    }

    window.sessionStorage.setItem(
      `${PRODUCT_DETAIL_CACHE_PREFIX}${key}`,
      JSON.stringify(entry)
    );
    window.sessionStorage.setItem(PRODUCT_DETAIL_CACHE_INDEX, JSON.stringify(index));
  } catch {
    // Memory cache remains available when browser storage is restricted.
  }
}

async function fetchProductDetailDocument(key: string, url: string, forceFresh = false) {
  const cached = forceFresh ? null : readProductDetailCache(key);
  if (cached && Date.now() - cached.storedAt <= PRODUCT_DETAIL_FRESH_MS) {
    return cached.data;
  }

  const pending = forceFresh ? undefined : productDetailRequests.get(key);
  if (pending) return pending;

  const request = (async () => {
    const controller = new AbortController();
    const timeoutId = globalThis.setTimeout(
      () => controller.abort(),
      PRODUCT_DETAIL_TIMEOUT_MS
    );

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        cache: 'no-store',
      });
      const data = await parseJsonResponse(response);
      rememberProductDetail(key, data);
      return data;
    } catch (error) {
      if (cached && Date.now() - cached.storedAt <= PRODUCT_DETAIL_STALE_MS) {
        return cached.data;
      }
      throw error;
    } finally {
      globalThis.clearTimeout(timeoutId);
    }
  })().finally(() => {
    if (productDetailRequests.get(key) === request) {
      productDetailRequests.delete(key);
    }
  });

  productDetailRequests.set(key, request);
  return request;
}

function getPrice(item: any): number {
  if (item?.price !== undefined && item?.price !== null && item?.price !== '') {
    const directPrice = Number(item.price);
    return Number.isNaN(directPrice) ? 0 : directPrice;
  }

  const rawPrice = Number(item?.prices?.price || 0);
  const minorUnit = Number(item?.prices?.currency_minor_unit || 2);

  if (Number.isNaN(rawPrice)) {
    return 0;
  }

  return rawPrice / Math.pow(10, minorUnit);
}

function getImageSrc(image: any): string {
  if (!image) return '/logo.jpg';

  if (typeof image === 'string') return image;

  return image.src || image.url || '/logo.jpg';
}

function getImages(item: any): string[] {
  if (!Array.isArray(item?.images)) {
    return item?.image ? [getImageSrc(item.image)] : ['/logo.jpg'];
  }

  const images = deduplicateProductImages(
    item.images.map(getImageSrc).filter(Boolean)
  );

  return images.length > 0 ? images : ['/logo.jpg'];
}


function getImageVariantSource(variant: any, key: keyof WooProductImageVariant): string {
  if (!variant || typeof variant !== 'object') return '';

  return String(variant[key] || '').trim();
}

function getImageVariants(input: any): WooProductImageVariant[] {
  return Array.isArray(input?.imageVariants)
    ? input.imageVariants
        .map((variant: any) => ({
          thumb: getImageVariantSource(variant, 'thumb'),
          card: getImageVariantSource(variant, 'card'),
          medium: getImageVariantSource(variant, 'medium'),
          large: getImageVariantSource(variant, 'large'),
          original: getImageVariantSource(variant, 'original'),
        }))
        .filter((variant: WooProductImageVariant) =>
          Boolean(variant.thumb || variant.card || variant.medium || variant.large || variant.original)
        )
    : [];
}

function getProductGalleryImages(product: any): string[] {
  const variants = getImageVariants(product);
  const variantOriginals = variants
    .map((variant) => variant.original || variant.large || variant.medium || variant.card || variant.thumb)
    .filter(Boolean) as string[];

  if (variantOriginals.length) {
    return deduplicateProductImages(variantOriginals);
  }

  const fallbackImages = getImages(product);
  return fallbackImages.length ? fallbackImages : ['/logo.jpg'];
}

function getPrimaryProductImage(product: any, images: string[] = []): string {
  return (
    product.imageCard ||
    product.imageThumb ||
    product.imageMedium ||
    product.image ||
    product.imageLarge ||
    product.imageOriginal ||
    images[0] ||
    '/logo.jpg'
  );
}


function normalizeAttributeName(name = '') {
  return name
    .replace(/^pa_/, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function normalizeTone(tone?: string): MarketplaceStockTone {
  if (
    tone === 'success' ||
    tone === 'warning' ||
    tone === 'danger' ||
    tone === 'muted'
  ) {
    return tone;
  }

  return 'muted';
}

function getStockStatus(item: any): string {
  return (
    item?.stock_status ||
    item?.stockStatus ||
    (item?.is_in_stock === false ? 'outofstock' : 'instock')
  );
}

function getStockQuantity(item: any): number | null {
  const value = item?.stock_quantity ?? item?.stockQuantity;

  if (value === null || value === undefined || value === '') {
    return null;
  }

  const quantity = Number(value);

  return Number.isNaN(quantity) ? null : quantity;
}

function getManageStock(item: any): boolean {
  return Boolean(item?.manage_stock ?? item?.manageStock ?? false);
}

function getPurchasable(item: any): boolean {
  if (item?.purchasable !== undefined) return Boolean(item.purchasable);
  if (item?.is_purchasable !== undefined) return Boolean(item.is_purchasable);
  return true;
}

function getMarketplaceStockLabel(item: any): {
  label: string;
  tone: MarketplaceStockTone;
  canAddToCart: boolean;
} {
  if (!item) {
    return {
      label: 'Unavailable',
      tone: 'muted',
      canAddToCart: false,
    };
  }

  if (item.stock_label || item.stockLabel) {
    return {
      label: item.stock_label || item.stockLabel,
      tone: normalizeTone(item.stock_tone || item.stockTone),
      canAddToCart: item.can_add_to_cart ?? item.canAddToCart ?? true,
    };
  }

  const stockStatus = getStockStatus(item);
  const stockQuantity = getStockQuantity(item);
  const manageStock = getManageStock(item);
  const purchasable = getPurchasable(item);

  if (!purchasable) {
    return {
      label: 'Unavailable',
      tone: 'muted',
      canAddToCart: false,
    };
  }

  if (stockStatus === 'outofstock') {
    return {
      label: 'Out of stock',
      tone: 'danger',
      canAddToCart: false,
    };
  }

  if (stockStatus === 'onbackorder') {
    return {
      label: 'Available on backorder',
      tone: 'warning',
      canAddToCart: true,
    };
  }

  if (manageStock && stockQuantity !== null) {
    if (stockQuantity <= 0) {
      return {
        label: 'Out of stock',
        tone: 'danger',
        canAddToCart: false,
      };
    }

    if (stockQuantity <= 3) {
      return {
        label: `Almost sold out - ${stockQuantity} left`,
        tone: 'warning',
        canAddToCart: true,
      };
    }

    if (stockQuantity <= 10) {
      return {
        label: `Only ${stockQuantity} left`,
        tone: 'warning',
        canAddToCart: true,
      };
    }
  }

  return {
    label: 'In stock',
    tone: 'success',
    canAddToCart: true,
  };
}

function mapWooAttributes(product: any): WooProductAttribute[] {
  const rawAttributes = Array.isArray(product.attributes)
    ? product.attributes
    : [];

  return rawAttributes
    .map((attribute: any) => {
      const rawOptions = Array.isArray(attribute.terms)
        ? attribute.terms.map((term: any) => term?.name || term?.value || term)
        : Array.isArray(attribute.options)
          ? attribute.options
          : attribute.value !== undefined && attribute.value !== null
            ? [attribute.value]
            : [];
      const options = rawOptions
        .map((option: unknown) => String(option || '').trim())
        .filter(Boolean);

      return {
        id: attribute.id || 0,
        name: normalizeAttributeName(attribute.name || attribute.taxonomy || ''),
        taxonomy: attribute.taxonomy || attribute.name || null,
        options,
        variation: typeof attribute.variation === 'boolean' ? attribute.variation : undefined,
      };
    })
    .filter((attribute: WooProductAttribute) => attribute.options.length > 0);
}

function mapWooSpecifications(product: any): WooProductSpecification[] {
  const specifications = Array.isArray(product?.specifications)
    ? product.specifications
    : [];
  const seen = new Set<string>();

  return specifications
    .map((item: any) => ({
      label: String(item?.label || item?.name || '').trim(),
      value: String(item?.value || '').trim(),
    }))
    .filter((item: WooProductSpecification) => {
      const key = item.label.toLowerCase();

      if (!item.label || !item.value || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 80);
}

function mapVariationAttributes(variation: any): Record<string, string> {
  const attributes: Record<string, string> = {};

  const rawAttributes = variation.attributes || [];

  rawAttributes.forEach((attribute: any) => {
    const key = normalizeAttributeName(
      attribute.name || attribute.taxonomy || attribute.attribute || ''
    );

    const value = attribute.option ?? attribute.value ?? attribute.term ?? '';

    if (key && typeof value === 'string') {
      attributes[key] = value;
    }
  });

  return attributes;
}

function mapCategories(product: any) {
  return (
    product.categories?.map((category: any) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
    })) || []
  );
}

function mapPublicSellerBranding(
  product: any
) {
  const rawSeller =
    product?.seller &&
    typeof product.seller ===
      'object'
      ? product.seller
      : null

  const profilePhotoUrl =
    resolvePublicSellerAssetUrl(
      product
        ?.sellerProfilePhotoUrl ||
        product
          ?.seller_profile_photo_url ||
        rawSeller
          ?.profilePhotoUrl ||
        rawSeller?.avatarUrl ||
        rawSeller?.logoUrl ||
        ''
    )

  const avatarUrl =
    resolvePublicSellerAssetUrl(
      product
        ?.sellerAvatarUrl ||
        product
          ?.seller_avatar_url ||
        rawSeller?.avatarUrl ||
        profilePhotoUrl
    )

  const logoUrl =
    resolvePublicSellerAssetUrl(
      rawSeller?.logoUrl ||
        profilePhotoUrl ||
        avatarUrl
    )

  const coverPhotoUrl =
    resolvePublicSellerAssetUrl(
      product
        ?.sellerCoverPhotoUrl ||
        product
          ?.seller_cover_photo_url ||
        rawSeller
          ?.coverPhotoUrl ||
        ''
    )

  return {
    seller:
      rawSeller
        ? {
            ...rawSeller,
            avatarUrl,
            profilePhotoUrl,
            logoUrl,
            coverPhotoUrl,
          }
        : null,
    avatarUrl,
    profilePhotoUrl,
    coverPhotoUrl,
  }
}

export function mapWooVariation(variation: any): WooProductVariation {
  const stockStatus = getStockStatus(variation);
  const stockQuantity = getStockQuantity(variation);
  const manageStock = getManageStock(variation);
  const purchasable = getPurchasable(variation);
  const stock = getMarketplaceStockLabel(variation);
  const image = getImageSrc(variation.image || variation.images?.[0]);

  return {
    id: variation.id,
    parentId: variation.parent || variation.parent_id || variation.parentId || 0,
    name: variation.name || '',
    price: getPrice(variation),
    priceHtml: variation.price_html || variation.priceHtml || '',
    image,
    inStock: stockStatus !== 'outofstock',
    purchasable,
    stockStatus,
    stockQuantity,
    manageStock,
    stockManagedByParent: variation.manage_stock === 'parent' || variation.stockManagedByParent === true,
    stockLabel: stock.label,
    stockTone: stock.tone,
    canAddToCart: stock.canAddToCart,
    attributes: Array.isArray(variation.attributes)
      ? mapVariationAttributes(variation)
      : variation.attributes || {},

    stock_status: stockStatus,
    stock_quantity: stockQuantity,
    manage_stock: manageStock,
    stock_label: stock.label,
    stock_tone: stock.tone,
    can_add_to_cart: stock.canAddToCart,
  };
}

export function mapWooProduct(product: any): WooProduct {
  const sellerBranding =
    mapPublicSellerBranding(
      product
    );

  const categories = mapCategories(product);
  const mappedAttributes = mapWooAttributes(product);
  const specifications = mapWooSpecifications(product);
  const getAttributeValue = (name: string) =>
    mappedAttributes.find(
      (attribute) => attribute.name.toLowerCase() === name.toLowerCase()
    )?.options?.[0] || '';
  const images = getProductGalleryImages(product);
  const primaryImage = getPrimaryProductImage(product, images);
  const stockStatus = getStockStatus(product);
  const stockQuantity = getStockQuantity(product);
  const manageStock = getManageStock(product);
  const purchasable = getPurchasable(product);
  const stock = getMarketplaceStockLabel(product);

  const type = product.type || 'simple';
  const variations = Array.isArray(product.variations)
    ? product.variations.map((variation: any) =>
        typeof variation === 'object'
          ? mapWooVariation(variation)
          : variation
      )
    : [];

  const hasOptions =
    Boolean(product.has_options) ||
    Boolean(product.hasOptions) ||
    type === 'variable' ||
    variations.length > 0;

  const averageRating = Number(
    product.average_rating || product.averageRating || 0
  );

  const ratingCount = Number(
    product.rating_count || product.ratingCount || product.review_count || 0
  );

  const totalSales = Number(product.total_sales || product.totalSales || 0);

  return {
    id: product.id,
    name: cleanCatalogueText(product.name, 240),
    slug: product.slug,
    type,
    permalink: product.permalink || '',
    price: getPrice(product),
    regularPrice: Number(product.regularPrice || product.regular_price || product.price || 0),
    salePrice: Number(product.salePrice || product.sale_price || 0),
    onSale: Boolean(product.onSale || product.on_sale),
    priceHtml: product.price_html || product.priceHtml || '',
    image: primaryImage,
    imageThumb: product.imageThumb,
    imageCard: product.imageCard,
    imageMedium: product.imageMedium,
    imageLarge: product.imageLarge,
    imageOriginal: product.imageOriginal,
    images,
    imageVariants: getImageVariants(product),
    description: cleanCatalogueText(product.description || product.descriptionHtml, 10000),
    descriptionHtml: stripSupplierMarkers(product.description || product.descriptionHtml || ''),
    shortDescription: cleanCatalogueText(product.short_description || product.shortDescription || product.shortDescriptionHtml, 1200),
    shortDescriptionHtml: stripSupplierMarkers(
      product.short_description || product.shortDescriptionHtml || product.shortDescription || ''
    ),
    inStock: stockStatus !== 'outofstock',
    purchasable,
    hasOptions,
    addToCartText: product.add_to_cart?.text || product.addToCartText || 'View product',

    stockStatus,
    stockQuantity,
    manageStock,
    stockLabel: stock.label,
    stockTone: stock.tone,
    canAddToCart: stock.canAddToCart,

    totalSales,
    averageRating,
    ratingCount,
    reviewCount: Number(product.review_count || product.reviewCount || ratingCount),
    sku: String(product.sku || ''),
    brand: String(product.brand || getAttributeValue('Brand') || ''),
    condition: String(product.condition || getAttributeValue('Condition') || ''),
    specifications,
    dateCreated: product.dateCreated || product.date_created || '',
    discoveryBadge: String(product.discoveryBadge || ''),
    discoveryReason: String(product.discoveryReason || ''),
    discoveryStrategy: String(product.discoveryStrategy || ''),

    categoryIds: categories.map((category: any) => category.id),
    categories,
    attributes: mappedAttributes,
    variations: variations.filter(
      (variation: any) => typeof variation === 'object'
    ) as WooProductVariation[],

    stock_status: stockStatus,
    stock_quantity: stockQuantity,
    manage_stock: manageStock,
    stock_label: stock.label,
    stock_tone: stock.tone,
    can_add_to_cart: stock.canAddToCart,
    total_sales: totalSales,
    average_rating: String(averageRating || 0),
    rating_count: ratingCount,
    review_count: Number(product.review_count || product.reviewCount || ratingCount),
    seller:
      sellerBranding.seller,
    sellerStoreName: product.sellerStoreName || product.seller_store_name || product.seller?.storeName || '',
    sellerKey: product.sellerKey || product.seller_key || product.seller?.key || '',
    sellerUrl: product.sellerUrl || product.seller_url || product.seller?.url || '',
    sellerVerified: Boolean(product.sellerVerified || product.seller_verified || product.seller?.verified),
    sellerCustomerId: product.sellerCustomerId || product.seller_customer_id || product.seller?.customerId || '',
    sellerAvatarUrl:
      sellerBranding.avatarUrl,
    sellerProfilePhotoUrl:
      sellerBranding.profilePhotoUrl,
    sellerCoverPhotoUrl:
      sellerBranding.coverPhotoUrl,
  };
}

function isPublicBrowseProduct(product: WooProduct) {
  return isMarketplaceProductAvailable(product) && !isTestCatalogueListing(product);
}

function mapHomeDiscoveryShelf(value: unknown) {
  return Array.isArray(value)
    ? value.map(mapWooProduct).filter(isPublicBrowseProduct)
    : [];
}

function mapHomeDiscoveryResponse(data: RawHomeDiscoveryResponse): HomeDiscoveryResponse {
  const shelves = data.shelves || {};

  return {
    shelves: {
      hero: mapHomeDiscoveryShelf(shelves.hero),
      newArrivals: mapHomeDiscoveryShelf(shelves.newArrivals),
      personalized: mapHomeDiscoveryShelf(shelves.personalized),
      deals: mapHomeDiscoveryShelf(shelves.deals),
      bestSellers: mapHomeDiscoveryShelf(shelves.bestSellers),
      trending: mapHomeDiscoveryShelf(shelves.trending),
      flashSales: mapHomeDiscoveryShelf(shelves.flashSales),
    },
    personalization: {
      active: Boolean(data.personalization?.active),
      interestCount: Number(data.personalization?.interestCount || 0),
    },
    strategyVersion: String(data.strategyVersion || 'home-discovery-v1'),
    rotationKey: String(data.rotationKey || ''),
    uniqueProductCount: Number(data.uniqueProductCount || 0),
  };
}

async function requestHomeDiscovery(
  requestUrl: string,
  cache: RequestCache
): Promise<HomeDiscoveryResponse> {
  const existingRequest = homeDiscoveryRequests.get(requestUrl);

  if (existingRequest) return existingRequest;

  const request = requestCatalogueJson<RawHomeDiscoveryResponse>(
    requestUrl, parseJsonResponse, { cache }
  ).then(mapHomeDiscoveryResponse);

  homeDiscoveryRequests.set(requestUrl, request);

  try {
    return await request;
  } finally {
    if (homeDiscoveryRequests.get(requestUrl) === request) {
      homeDiscoveryRequests.delete(requestUrl);
    }
  }
}

export function fetchFastHomeDiscovery(limit = 6): Promise<HomeDiscoveryResponse> {
  const safeLimit = Math.max(4, Math.min(6, Math.trunc(Number(limit) || 6)));
  return requestHomeDiscovery(
    `${FAST_HOME_DISCOVERY_API}?limit=${safeLimit}`,
    'default'
  );
}

export async function fetchHomeDiscovery(
  interests: string[] = [],
  limit = 12
): Promise<HomeDiscoveryResponse> {
  const params = new URLSearchParams({
    limit: String(Math.max(4, Math.min(12, Math.trunc(Number(limit) || 12)))),
  });

  for (const interest of interests.slice(0, 5)) {
    const value = String(interest || '').trim().slice(0, 60);
    if (value) params.append('interest', value);
  }

  const requestUrl = `${HOME_DISCOVERY_API}?${params.toString()}`;
  return requestHomeDiscovery(requestUrl, 'no-store');
}

export function isMarketplaceProductAvailable(product: WooProduct | null | undefined) {
  if (!product) return false;

  if (product.stockStatus !== 'instock' || product.stock_status === 'outofstock') {
    return false;
  }

  if (product.purchasable === false || product.canAddToCart === false) {
    return false;
  }

  if (
    product.manageStock &&
    product.stockQuantity !== null &&
    product.stockQuantity !== undefined &&
    product.stockQuantity <= 0
  ) {
    return false;
  }

  return true;
}

export function mapWooCategory(category: any): WooCategory {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: stripHtml(category.description),
    productCount: category.count || category.productCount || 0,
    image: category.image?.src || category.image || '/logo.jpg',
  };
}

function normalizeMarketplaceFacetOptions(
  value: unknown
): MarketplaceFacetOption[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((option: unknown) => {
      const record =
        typeof option === 'object' && option !== null
          ? (option as Record<string, unknown>)
          : {};

      return {
        value: String(record.value || '').trim(),
        label: String(record.label || record.value || '').trim(),
        count: Number(record.count || 0),
      };
    })
    .filter((option) => option.value);
}

export async function fetchMarketplaceProducts(
  request: MarketplaceSearchRequest = {}
): Promise<MarketplaceSearchResponse> {
  const params = new URLSearchParams({
    page: String(request.page || 1),
    per_page: String(request.perPage || 48),
    sort: request.sort || 'featured',
  });

  const setList = (
    key: string,
    value?: string | string[]
  ) => {
    const values = Array.isArray(value)
      ? value
      : value
        ? [value]
        : [];

    for (const item of values) {
      if (String(item || '').trim()) {
        params.append(key, String(item).trim());
      }
    }
  };

  if (request.query?.trim()) {
    params.set('q', request.query.trim());
  }

  setList('category', request.category);
  setList('brand', request.brand);
  setList('storage', request.storage);
  setList('ram', request.ram);
  setList('colour', request.colour);
  setList('condition', request.condition);
  setList('connectivity', request.connectivity);
  setList('seller', request.seller);

  if (request.minPrice !== null && request.minPrice !== undefined) {
    params.set('min_price', String(request.minPrice));
  }

  if (request.maxPrice !== null && request.maxPrice !== undefined) {
    params.set('max_price', String(request.maxPrice));
  }

  if (request.minRating !== null && request.minRating !== undefined) {
    params.set('min_rating', String(request.minRating));
  }

  if (request.onSale !== undefined) {
    params.set('on_sale', String(request.onSale));
  }

  const data = await requestCatalogueJson(
    `${MARKETPLACE_SEARCH_API}?${params.toString()}`, parseJsonResponse, { cache: 'no-store' }
  );
  const rawProducts = Array.isArray(data.products)
    ? data.products
    : [];
  const availableProducts = rawProducts
    .map(mapWooProduct)
    .filter(isPublicBrowseProduct);
  const facets = data.facets || {};

  return {
    products: availableProducts,
    total: Number(data.total || availableProducts.length),
    totalPages: Math.max(1, Number(data.totalPages || 1)),
    page: Math.max(1, Number(data.page || request.page || 1)),
    perPage: Math.max(
      1,
      Number(data.perPage || request.perPage || 48)
    ),
    facets: {
      categories: normalizeMarketplaceFacetOptions(facets.categories),
      brands: normalizeMarketplaceFacetOptions(facets.brands),
      storage: normalizeMarketplaceFacetOptions(facets.storage),
      ram: normalizeMarketplaceFacetOptions(facets.ram),
      colours: normalizeMarketplaceFacetOptions(facets.colours),
      conditions: normalizeMarketplaceFacetOptions(facets.conditions),
      connectivity: normalizeMarketplaceFacetOptions(facets.connectivity),
      sellers: normalizeMarketplaceFacetOptions(facets.sellers),
      stock: normalizeMarketplaceFacetOptions(facets.stock),
      price: {
        min: Number(facets.price?.min || 0),
        max: Number(facets.price?.max || 0),
      },
    },
    searchProvider: String(
      data.searchProvider || 'woocommerce'
    ),
    searchTimeMs:
      data.searchTimeMs === null ||
      data.searchTimeMs === undefined
        ? null
        : Number(data.searchTimeMs),
  };
}

export async function fetchWooProducts(
  limit = 24,
  page = 1,
  search = '',
  categoryId?: number | null
): Promise<WooProductsResponse> {
  const params = new URLSearchParams({
    per_page: String(limit),
    page: String(page),
  });

  if (search.trim()) {
    params.set('search', search.trim());
  }

  if (categoryId) {
    params.set('category', String(categoryId));
  }

  const data = await requestCatalogueJson(
    `${MARKETPLACE_PRODUCTS_API}?${params.toString()}`, parseJsonResponse
  );

  const rawProducts = Array.isArray(data.products) ? data.products : [];
  const availableProducts = rawProducts
    .map(mapWooProduct)
    .filter(isPublicBrowseProduct);

  return {
    products: availableProducts,
    total: Number(data.total || availableProducts.length),
    totalPages: Number(data.totalPages || 1),
  };
}

export async function fetchWooProductVariations(
  productId: number
): Promise<WooProductVariation[]> {
  const response = await fetch(`${MARKETPLACE_PRODUCTS_API}/${productId}/variations`);
  const data = await parseJsonResponse(response);

  const variations = Array.isArray(data.variations) ? data.variations : [];

  return variations.map(mapWooVariation);
}

export async function fetchWooProductById(
  productId: number
): Promise<WooProduct | null> {
  if (!productId) return null;

  const detailResponse = await fetch(`${MARKETPLACE_PRODUCTS_API}/${productId}`);
  const detailData = await parseJsonResponse(detailResponse);

  const foundProduct = detailData.product || detailData;

  if (!foundProduct || !foundProduct.id) {
    return null;
  }

  const product = mapWooProduct(foundProduct);

  // Public product-detail routes must obey the same visibility policy as browse and feeds.
  if (isTestCatalogueListing(product)) return null;

  if (!isMarketplaceProductAvailable(product)) {
    throw new Error(
      'This product is out of stock and is no longer available on the marketplace.'
    );
  }

  const variations = Array.isArray(detailData.variations)
    ? detailData.variations.map(mapWooVariation)
    : [];

  return {
    ...product,
    variations,
    hasOptions: product.hasOptions || product.type === 'variable' || variations.length > 0,
  };
}

function mapWooProductDetailResponse(detailData: any): WooProduct | null {
  const foundProduct = detailData?.product || detailData;

  if (!foundProduct || !foundProduct.id) return null;

  const product = mapWooProduct(foundProduct);

  // Keep numeric and alternate-slug product routes aligned with public browse visibility.
  if (isTestCatalogueListing(product)) return null;

  if (!isMarketplaceProductAvailable(product)) {
    throw new Error(
      'This product is out of stock and is no longer available on the marketplace.'
    );
  }

  const variations = Array.isArray(detailData?.variations)
    ? detailData.variations.map(mapWooVariation)
    : [];

  return {
    ...product,
    variations,
    hasOptions:
      product.hasOptions ||
      product.type === 'variable' ||
      variations.length > 0,
  };
}

export async function fetchWooProductBySlug(
  slug: string, forceFresh = false
): Promise<WooProduct | null> {
  if (isTestCatalogueListing({ id: slug, slug })) return null;

  const numericProductId = Number(slug);

  if (Number.isFinite(numericProductId) && numericProductId > 0) {
    const detailData = await fetchProductDetailDocument(
      `id:${numericProductId}:lean`,
      `${MARKETPLACE_PRODUCTS_API}/${numericProductId}?include_variations=0`, forceFresh
    );
    return mapWooProductDetailResponse(detailData);
  }

  const detailData = await fetchProductDetailDocument(
    `slug:${slug}:lean`,
    `${MARKETPLACE_PRODUCTS_API}/slug/${encodeURIComponent(slug)}?include_variations=0`, forceFresh
  );

  return mapWooProductDetailResponse(detailData);
}

export async function fetchSellerWooProductBySlug(
  sellerKey: string,
  slug: string
): Promise<WooProduct | null> {
  const normalizedSellerKey = String(sellerKey || '').trim();
  const normalizedSlug = String(slug || '').trim();

  if (!normalizedSellerKey || !normalizedSlug) return null;

  const detailData = await fetchProductDetailDocument(
    `seller:${normalizedSellerKey}:${normalizedSlug}`,
    `${PAYMENTS_API_URL}/api/public/sellers/${encodeURIComponent(normalizedSellerKey)}/products/${encodeURIComponent(normalizedSlug)}`
  );

  return mapWooProductDetailResponse(detailData);
}

export async function fetchWooProductReviews(
  productId: number,
  limit = 20
): Promise<WooProductReviewsResponse> {
  if (!productId) {
    return {
      reviews: [],
      summary: { count: 0, averageRating: 0, positivePercent: 0 },
    };
  }

  const params = new URLSearchParams({
    per_page: String(Math.max(1, Math.min(50, limit))),
  });
  const response = await fetch(
    `${MARKETPLACE_PRODUCTS_API}/${productId}/reviews?${params.toString()}`
  );
  const data = await parseJsonResponse(response);
  const reviews = Array.isArray(data.reviews) ? data.reviews : [];

  const mappedReviews: WooProductReview[] = reviews.map((review: any) => ({
    id: String(review.id || ''),
    reviewer: String(review.reviewer || 'Marketplace buyer'),
    review: stripHtml(String(review.review || '')),
    title: stripHtml(String(review.title || '')),
    rating: Math.max(0, Math.min(5, Number(review.rating || 0))),
    verified: Boolean(review.verified),
    dateCreated: review.dateCreated || review.date_created || '',
    tags: Array.isArray(review.tags) ? review.tags.map(String) : [],
    dimensions:
      review.dimensions && typeof review.dimensions === 'object'
        ? review.dimensions
        : {},
    media: Array.isArray(review.media)
      ? review.media
          .filter((item: { url?: unknown }) => typeof item?.url === 'string' && item.url)
          .slice(0, 5)
      : [],
    response:
      review.response && typeof review.response === 'object'
        ? review.response
        : null,
  }));

  const verifiedReviews = mappedReviews.filter(
    (review: WooProductReview) => review.verified
  );
  const fallbackAverage = verifiedReviews.length
    ? verifiedReviews.reduce(
        (total: number, review: WooProductReview) => total + review.rating,
        0
      ) / verifiedReviews.length
    : 0;
  const summaryCount = Math.max(
    0,
    Number(data?.summary?.count ?? data?.count ?? verifiedReviews.length) || 0
  );
  const summaryAverage = Math.max(
    0,
    Math.min(5, Number(data?.summary?.averageRating ?? fallbackAverage) || 0)
  );
  const summaryPositivePercent = Math.max(
    0,
    Math.min(100, Number(data?.summary?.positivePercent ?? 0) || 0)
  );

  return {
    reviews: mappedReviews,
    summary: {
      count: summaryCount,
      averageRating: summaryAverage,
      positivePercent: summaryPositivePercent,
    },
  };
}

export async function fetchWooCategories(): Promise<WooCategory[]> {
  const data = await requestCatalogueJson(
    `${PAYMENTS_API_URL}/api/categories`, parseJsonResponse
  );

  const categories = Array.isArray(data?.categories)
    ? data.categories
    : Array.isArray(data)
      ? data
      : [];

  return categories
    .map(mapWooCategory)
    .filter((category: WooCategory) => category.productCount > 0);
}

// Optional fallback helper in case you need direct Store API products later.
export async function fetchWooProductsDirectFromStoreApi(
  limit = 24,
  page = 1,
  search = '',
  categoryId?: number | null
): Promise<WooProductsResponse> {
  const params = new URLSearchParams({
    per_page: String(limit),
    page: String(page),
  });

  if (search.trim()) {
    params.set('search', search.trim());
  }

  if (categoryId) {
    params.set('category', String(categoryId));
  }

  const response = await fetch(`${STORE_PRODUCTS_API}?${params.toString()}`);
  const products = await parseJsonResponse(response);

  if (!Array.isArray(products)) {
    return {
      products: [],
      total: 0,
      totalPages: 1,
    };
  }

  return {
    products: products.map(mapWooProduct).filter(isPublicBrowseProduct),
    total: Number(response.headers.get('X-WP-Total') || products.length),
    totalPages: Number(response.headers.get('X-WP-TotalPages') || 1),
  };
}

export type SearchSuggestionProduct = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: string | number;
  regular_price: string;
  sale_price: string;
  image: string;
  stock_status: string;
  stock_label: string;
  stock_tone: MarketplaceStockTone;
  can_add_to_cart: boolean;
  category: {
    id: number;
    name: string;
    slug: string;
  } | null;
  visual_similarity?: number;
  visual_match_tier?: 'exact' | 'strong' | 'similar';
  visual_match_method?: 'local-visual' | 'learned-embedding';
  visual_match_reason?: string;
  visual_matched_image?: string;
  visual_matched_gallery_index?: number;
  recommendation_method?: 'recognized-catalogue';
  recommendation_reason?: string;
};

export type SearchSuggestionsResponse = {
  success: boolean;
  query: string;
  correctedQuery: string;
  didYouMean: string;
  suggestions: SearchSuggestionProduct[];
};

export type ImageSearchResponse = SearchSuggestionsResponse & {
  imageSearchMode?: string;
  message?: string;
  isFallback?: boolean;
  visualMatchCount?: number;
  visualMatchConfidence?: number;
  visualComparedProducts?: number;
  visualComparedImages?: number;
  visualIndexedProducts?: number;
  visualIndexedImages?: number;
  visualIndexWarming?: boolean;
  visualEmbeddingUsed?: boolean;
  recognition?: {
    query?: string;
    object?: string;
    category?: string;
    brand?: string;
    model?: string;
    colour?: string;
    confidence?: number;
    source?: string;
    family?: string;
  };
  recommendations?: SearchSuggestionProduct[];
};

export async function fetchSearchSuggestions(
  query: string,
  limit = 8
): Promise<SearchSuggestionsResponse> {
  const params = new URLSearchParams({
    q: query.trim(),
    limit: String(limit),
  });

  const response = await fetch(`${PAYMENTS_API_URL}/api/search/suggestions?${params.toString()}`);
  const data = await parseJsonResponse(response);

  return {
    success: Boolean(data.success),
    query: data.query || query,
    correctedQuery: data.correctedQuery || '',
    didYouMean: data.didYouMean || '',
    suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
  };
}

export async function searchProductsByImage(
  imageFile: File,
  hint = '', signal?: AbortSignal
): Promise<ImageSearchResponse> {
  const formData = new FormData();

  formData.append('image', imageFile);
  if (hint.trim()) {
    formData.append('hint', hint.trim());
  }

  const response = await fetch(`${PAYMENTS_API_URL}/api/search/image`, {
    method: 'POST',
    body: formData, signal,
  });

  const data = await parseJsonResponse(response);

  return {
    success: Boolean(data.success),
    query: data.query || hint,
    correctedQuery: data.correctedQuery || '',
    didYouMean: data.didYouMean || '',
    suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
    imageSearchMode: data.imageSearchMode || '',
    message: data.message || '',
    isFallback: Boolean(data.isFallback),
    visualMatchCount: Number(data.visualMatchCount || 0),
    visualMatchConfidence: Number(data.visualMatchConfidence || 0),
    visualComparedProducts: Number(data.visualComparedProducts || 0),
    visualComparedImages: Number(data.visualComparedImages || 0),
    visualIndexedProducts: Number(data.visualIndexedProducts || 0),
    visualIndexedImages: Number(data.visualIndexedImages || 0),
    visualIndexWarming: Boolean(data.visualIndexWarming),
    visualEmbeddingUsed: Boolean(data.visualEmbeddingUsed),
    recognition: data.recognition && typeof data.recognition === 'object'
      ? {
          query: String(data.recognition.query || ''),
          object: String(data.recognition.object || ''),
          category: String(data.recognition.category || ''),
          brand: String(data.recognition.brand || ''),
          model: String(data.recognition.model || ''),
          colour: String(data.recognition.colour || ''),
          confidence: Number(data.recognition.confidence || 0),
          source: String(data.recognition.source || ''),
          family: String(data.recognition.family || ''),
        }
      : undefined,
    recommendations: Array.isArray(data.recommendations)
      ? data.recommendations
      : [],
  };
}
