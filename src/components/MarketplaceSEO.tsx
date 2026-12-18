import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import SEO from '@/components/SEO'
import { fetchPublicSellerStore, type PublicSellerStore } from '@/api/publicSellers'
import { fetchSellerStorefrontDomain } from '@/api/storefrontDomains'
import { getSellerDomainSuffix, isSafeSellerDomainUrl } from '@/lib/sellerDomains'
import { getActiveSellerCanonical } from '../../shared/sellerCanonical.js'
import { fetchWooProductBySlug, type WooProduct } from '@/lib/woocommerce'
import {
  buildBreadcrumbSchema,
  buildOnlineStoreSchema,
  buildProductSchema,
  buildSellerProfileSchemas,
  buildWebPageSchema,
  buildWebsiteSchema,
} from '@/lib/structuredData'
import { SITE, type SeoConfig } from '@/lib/site'
import sellContent from '../../config/sell-page.json'
import { getStorefrontInitialPage } from '../../shared/storefrontInitialPages.js'
import { getPilotProductContent } from '../../shared/pilotProductContent.js'
import { isTestCatalogueListing } from '../../shared/publicCataloguePolicy.js'
import { isConfirmedNotFound } from '../../shared/responseStatus.js'
import { getBrowseQuerySeo } from '../../shared/browsePagination.js'

const API_BASE_URL =
  import.meta.env.VITE_PAYMENTS_API_URL || 'https://payments.digitalhood.info'

type StaticRoute = SeoConfig & {
  heading: string
  schemaType?: 'WebPage' | 'AboutPage' | 'ContactPage' | 'CollectionPage'
}

const STATIC_ROUTES: Record<string, StaticRoute> = {
  '/services/repair': { heading:'Gadget Repair',title:'Gadget Repair in Zambia',description:'Request a phone, tablet or computer repair assessment in Lusaka, with confirmed quotes and trackable DigitalHood support.',path:'/services/repair' },
  '/services/accessories': { heading:'Quality Accessories',title:'Quality Accessories in Zambia',description:'Browse live phone and computer accessories and ask DigitalHood for compatibility help.',path:'/services/accessories',schemaType:'CollectionPage' },
  '/services/swaps': { heading:'Swaps & Top Up',title:'Device Swaps & Top Up in Zambia',description:'Request a device swap assessment in Lusaka. Inspection, availability and an agreed upgrade difference come before any offer.',path:'/services/swaps' },
  '/sell': {
    heading: sellContent.heading,
    title: sellContent.title,
    description: sellContent.description,
    path: sellContent.path,
    schemaType: 'WebPage',
  },
  '/assistant': {
    heading: 'Shopping assistant',
    title: 'Shopping assistant',
    description: 'Find current DigitalHood products by brand, product type and budget.',
    path: '/assistant',
    schemaType: 'WebPage',
  },
  '/about': {
    heading: 'About DigitalHood',
    title: 'About DigitalHood Marketplace Zambia',
    description:
      'Learn about DigitalHood Creations Limited and our mission to build a trusted, secure and scalable online marketplace in Zambia.',
    path: '/about',
    schemaType: 'AboutPage',
  },
  '/contact': {
    heading: 'Contact',
    title: 'Contact DigitalHood Zambia',
    description:
      'Contact DigitalHood Marketplace for sales, customer service and marketplace support in Zambia.',
    path: '/contact',
    schemaType: 'ContactPage',
  },
  '/support': {
    heading: 'Support',
    title: 'DigitalHood Marketplace Support',
    description:
      'Get help with DigitalHood Marketplace orders, products, payments and account questions.',
    path: '/support',
  },
  '/help': {
    heading: 'Help Centre',
    title: 'DigitalHood Help Centre',
    description:
      'Find guidance for shopping, payments, delivery, returns and support on DigitalHood Marketplace.',
    path: '/help',
  },
  '/faqs': {
    heading: 'Frequently Asked Questions',
    title: 'DigitalHood Marketplace FAQs',
    description:
      'Read answers to common questions about DigitalHood Marketplace shopping, payments, delivery and support.',
    path: '/faqs',
  },
  '/shipping': {
    heading: 'Shipping',
    title: 'DigitalHood Shipping Information',
    description:
      'Read DigitalHood Marketplace shipping and delivery information for customers in Zambia.',
    path: '/shipping',
  },
  '/returns': {
    heading: 'Returns',
    title: 'DigitalHood Returns Information',
    description:
      'Read the applicable returns information for purchases made through DigitalHood Marketplace.',
    path: '/returns',
  },
  '/warranty': {
    heading: 'Warranty',
    title: 'DigitalHood Warranty Information',
    description:
      'Read warranty information for products sold through DigitalHood Marketplace.',
    path: '/warranty',
  },
  '/terms': {
    heading: 'Terms',
    title: 'DigitalHood Terms and Conditions',
    description:
      'Read the terms and conditions governing use of DigitalHood Marketplace.',
    path: '/terms',
  },
  '/privacy': {
    heading: 'Privacy',
    title: 'DigitalHood Privacy Policy',
    description:
      'Read how DigitalHood handles personal information and protects marketplace users.',
    path: '/privacy',
  },
  '/cookies': {
    heading: 'Cookies',
    title: 'DigitalHood Cookie Policy',
    description:
      'Read how DigitalHood uses cookies and related technologies.',
    path: '/cookies',
  },
  '/marketplace-terms': {
    heading: 'Marketplace Terms',
    title: 'DigitalHood Marketplace Terms',
    description:
      'Read the rules and responsibilities that apply to DigitalHood Marketplace users.',
    path: '/marketplace-terms',
  },
  '/seller-terms': {
    heading: 'Seller Terms',
    title: 'DigitalHood Seller Terms',
    description:
      'Read the terms and responsibilities that apply to sellers on DigitalHood Marketplace.',
    path: '/seller-terms',
  },
  '/prohibited-products': {
    heading: 'Prohibited Products',
    title: 'DigitalHood Prohibited Products Policy',
    description:
      'Review products and listings that are not permitted on DigitalHood Marketplace.',
    path: '/prohibited-products',
  },
  '/dispute-resolution': {
    heading: 'Dispute Resolution',
    title: 'DigitalHood Dispute Resolution Policy',
    description:
      'Read how marketplace disputes are reviewed and handled by DigitalHood.',
    path: '/dispute-resolution',
  },
  '/data-protection': {
    heading: 'Data Protection',
    title: 'DigitalHood Data Protection',
    description:
      'Read the DigitalHood Marketplace approach to privacy and data protection.',
    path: '/data-protection',
  },
  '/incident-response': {
    heading: 'Incident Response',
    title: 'DigitalHood Incident Response',
    description:
      'Read how DigitalHood responds to security and marketplace incidents.',
    path: '/incident-response',
  },
}

const CANONICAL_ALIASES: Record<string, string> = {
  '/faqs': '/help',
  '/terms': '/marketplace-terms',
  '/privacy': '/data-protection',
  '/buy-iphone-zambia': '/iphone-zambia',
  '/buy-samsung-zambia': '/samsung-phones-zambia',
  '/buy-laptop-zambia': '/laptops-zambia',
  '/phone-repair-lusaka': '/screen-repair-zambia',
}

const NOINDEX_PREFIXES = [
  '/services/repair/request',
  '/services/accessories/request',
  '/services/swaps/request',
  '/cart',
  '/checkout',
  '/wishlist',
  '/recently-viewed',
  '/track-order',
  '/account',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/order-complete',
  '/seller-feedback',
  '/seller-resolutions',
  '/visual-search',
  '/orders',
  '/support/track',
  '/sitemap',
  '/blog',
]

const normalizePath = (pathname: string) =>
  pathname === '/' ? '/' : pathname.replace(/\/+$/, '') || '/'

function decodeSegment(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

async function fetchRawProduct(productId: number) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/products/${productId}`)
    if (!response.ok) return null
    const data = await response.json()
    return (data?.product || data) as Record<string, any>
  } catch {
    return null
  }
}

export default function MarketplaceSEO() {
  const location = useLocation()
  const pathname = normalizePath(location.pathname)
  const productMatch = pathname.match(/^\/product\/([^/]+)$/)
  const sellerMatch = pathname.match(/^\/(?:seller|stores)\/([^/]+)$/)
  const productSlug = productMatch ? decodeSegment(productMatch[1]) : ''
  const sellerKey = sellerMatch ? decodeSegment(sellerMatch[1]) : ''

  const [product, setProduct] = useState<WooProduct | null>(null)
  const [rawProduct, setRawProduct] = useState<Record<string, any> | null>(null)
  const [productFailed, setProductFailed] = useState(false)
  const [sellerLookup, setSellerLookup] = useState<{
    requestedKey: string
    store: PublicSellerStore | null
    canonical: string
    missing: boolean
  } | null>(null)
  // Never reuse another seller's canonical when navigating between stores.
  const currentSellerLookup = sellerLookup?.requestedKey === sellerKey ? sellerLookup : null
  const sellerStore = currentSellerLookup?.store ?? null
  const sellerFailed = currentSellerLookup?.missing ?? false
  const sellerCanonical = currentSellerLookup?.canonical ?? ''

  useEffect(() => {
    let cancelled = false
    setProduct(null)
    setRawProduct(null)
    setProductFailed(false)
    if (!productSlug || isTestCatalogueListing({ id: productSlug, slug: productSlug })) {
      return () => undefined
    }

    fetchWooProductBySlug(productSlug)
      .then(async (loadedProduct) => {
        if (cancelled) return
        if (!loadedProduct) {
          setProductFailed(true)
          return
        }
        setProduct(loadedProduct)
        const raw = await fetchRawProduct(Number(loadedProduct.id))
        if (!cancelled) setRawProduct(raw)
      })
      .catch((error) => {
        // A timeout, rate limit or Cloudflare challenge is not a deleted product.
        // Preserve valid server-rendered SEO instead of changing robots to noindex.
        if (!cancelled) setProductFailed(isConfirmedNotFound(error))
      })

    return () => {
      cancelled = true
    }
  }, [productSlug])

  useEffect(() => {
    let cancelled = false
    setSellerLookup(null)
    if (!sellerKey) return () => undefined

    // Preserve the initial server canonical through a transient browser-side
    // mapping failure, but never read metadata from a different route.
    const expectedPath = `/seller/${encodeURIComponent(sellerKey)}`
    const serverGraph = document.head.querySelector<HTMLScriptElement>('script[data-digitalhood-ssr-path]')
    const initial = serverGraph?.dataset.digitalhoodSsrPath === expectedPath
      ? document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href || ''
      : ''
    const initialCanonical = isSafeSellerDomainUrl(initial) && new URL(initial).pathname === '/' &&
      !new URL(initial).search && !new URL(initial).hash ? initial : ''

    fetchPublicSellerStore(sellerKey)
      .then(async (store) => {
        if (cancelled) return
        let canonical = ''
        try {
          const mapping = await fetchSellerStorefrontDomain(store.seller.key)
          canonical = getActiveSellerCanonical(mapping, store.seller.key, getSellerDomainSuffix())
        } catch (error) {
          // A confirmed missing/suspended mapping falls back to the central
          // profile. Transient errors retain only a same-route server result.
          if (!isConfirmedNotFound(error) && store.seller.key === sellerKey) canonical = initialCanonical
        }
        if (!cancelled) setSellerLookup({ requestedKey: sellerKey, store, canonical, missing: false })
      })
      .catch((error) => {
        // Only a verified 404/410 should become a missing seller for SEO.
        if (!cancelled) setSellerLookup({
          requestedKey: sellerKey, store: null, canonical: '', missing: isConfirmedNotFound(error),
        })
      })

    return () => {
      cancelled = true
    }
  }, [sellerKey])

  const routeSeo = useMemo<SeoConfig>(() => {
    if (pathname === '/') {
      const home = getStorefrontInitialPage(pathname)
      return {
        path: '/',
        title: home?.title,
        description: home?.description,
        structuredData: [buildOnlineStoreSchema(), buildWebsiteSchema()],
      }
    }

    if (productSlug) {
      if (
        isTestCatalogueListing({ id: productSlug, slug: productSlug }) ||
        (product && isTestCatalogueListing(product))
      ) {
        return {
          title: 'Marketplace product',
          path: `/product/${encodeURIComponent(productSlug)}`,
          noindex: true,
        }
      }

      if (product) {
        const path = `/product/${encodeURIComponent(product.slug || productSlug)}`
        const pilotContent = getPilotProductContent(product.slug)
        const seoProduct = pilotContent
          ? { ...product, name: pilotContent.title, shortDescription: pilotContent.description }
          : product
        return {
          title: seoProduct.name,
          description:
            seoProduct.shortDescription ||
            seoProduct.description ||
            `Buy ${seoProduct.name} from trusted sellers on DigitalHood Marketplace Zambia.`,
          path,
          image: product.image,
          ogType: 'product',
          structuredData: [
            buildProductSchema(seoProduct, rawProduct),
            buildBreadcrumbSchema(
              [
                { name: 'Home', path: '/' },
                { name: 'Shop', path: '/shop' },
                ...(product.categories?.[0]
                  ? [
                      {
                        name: product.categories[0].name,
                        path: `/shop?category=${product.categories[0].slug}`,
                      },
                    ]
                  : []),
                { name: seoProduct.name },
              ],
              path
            ),
          ],
        }
      }

      const pilotContent = getPilotProductContent(productSlug)
      return {
        title: productFailed ? 'Product unavailable' : pilotContent?.title || 'Marketplace product',
        description: productFailed
          ? 'This DigitalHood Marketplace product is not currently available.'
          : pilotContent?.description || 'View product details, price and availability on DigitalHood Marketplace Zambia.',
        path: `/product/${encodeURIComponent(productSlug)}`,
        noindex: productFailed,
        ogType: 'product',
      }
    }

    if (sellerKey) {
      if (sellerStore) {
        const seller = sellerStore.seller
        const path = sellerCanonical || `/seller/${encodeURIComponent(seller.key)}`
        return {
          title: seller.storeName,
          description:
            seller.tagline ||
            seller.description ||
            `Shop products from ${seller.storeName} on DigitalHood Marketplace Zambia.`,
          path,
          image: seller.profilePhotoUrl || SITE.socialImage,
          ogType: 'profile',
          structuredData: [
            ...buildSellerProfileSchemas(sellerStore, path),
            buildBreadcrumbSchema(
              [
                { name: 'Home', path: '/' },
                { name: 'Shop', path: '/shop' },
                { name: seller.storeName },
              ],
              path
            ),
          ],
        }
      }

      return {
        title: sellerFailed ? 'Seller store unavailable' : 'DigitalHood seller store',
        description: sellerFailed
          ? 'This seller store is not currently available.'
          : 'Shop products from a DigitalHood Marketplace seller in Zambia.',
        path: `/seller/${encodeURIComponent(sellerKey)}`,
        noindex: sellerFailed,
        ogType: 'profile',
      }
    }

    if (pathname === '/search') {
      return {
        title: 'Search DigitalHood products',
        description: 'Search the DigitalHood marketplace for technology in Zambia.',
        path: '/search',
        noindex: true,
      }
    }

    if (
      NOINDEX_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      )
    ) {
      return {
        title: 'Secure marketplace page',
        description: 'Secure DigitalHood Marketplace customer page.',
        path: pathname,
        noindex: true,
      }
    }

    const path = CANONICAL_ALIASES[pathname] || pathname
    const storefrontPage = getStorefrontInitialPage(path)
    if (storefrontPage) {
      const browseSeo = getBrowseQuerySeo(path, location.search)
      const confirmedMissingPage =
        document.head.querySelector<HTMLMetaElement>('meta[name="dh-initial-catalogue-missing"]')
          ?.content === pathname + location.search
      const indexablePage = browseSeo?.indexablePage === true && !confirmedMissingPage
      const browsePageNumber = browseSeo?.page ?? 1
      const canonicalPath = browseSeo?.canonicalPath || path
      const pageName = indexablePage
        ? `${storefrontPage.heading} — Page ${browsePageNumber}`
        : storefrontPage.heading
      return {
        title: confirmedMissingPage
          ? 'Catalogue page unavailable'
          : indexablePage
            ? `${storefrontPage.title} — Page ${browsePageNumber}`
            : storefrontPage.title,
        description: confirmedMissingPage
          ? 'The requested catalogue page does not currently exist.'
          : indexablePage
            ? `${storefrontPage.description} Browse page ${browsePageNumber} of the catalogue.`
            : storefrontPage.description,
        path: canonicalPath,
        noindex: Boolean(browseSeo?.noindex || confirmedMissingPage),
        structuredData: browseSeo?.noindex || confirmedMissingPage ? [] : [
          buildWebPageSchema({
            type: path === '/screen-repair-zambia' ? 'WebPage' : 'CollectionPage',
            name: pageName,
            description: storefrontPage.description,
            path: canonicalPath,
          }),
          buildBreadcrumbSchema([{ name: 'Home', path: '/' }, { name: pageName }], canonicalPath),
        ],
      }
    }

    const route = STATIC_ROUTES[path]
    if (route) {
      return {
        title: route.title,
        description: route.description,
        path,
        structuredData: [
          buildWebPageSchema({
            type: route.schemaType,
            name: route.heading,
            description: route.description || SITE.description,
            path,
          }),
          buildBreadcrumbSchema(
            [
              { name: 'Home', path: '/' },
              { name: route.heading },
            ],
            path
          ),
        ],
      }
    }

    return {
      title: 'Page not found',
      description: 'The requested DigitalHood Marketplace page could not be found.',
      path: pathname,
      noindex: true,
    }
  }, [
    pathname,
    location.search,
    productSlug,
    sellerKey,
    product,
    rawProduct,
    productFailed,
    sellerStore,
    sellerFailed,
    sellerCanonical,
  ])

  const serverGraph = document.head.querySelector<HTMLScriptElement>('script[data-digitalhood-ssr-path]')
  if (productSlug && !product && serverGraph?.dataset.digitalhoodSsrPath === pathname) return null
  // SellerStorePage no longer publishes a competing head. Keep valid initial
  // metadata until the matching public seller and its hostname are resolved.
  if (sellerKey && !sellerStore && !sellerFailed &&
      serverGraph?.dataset.digitalhoodSsrPath === `/seller/${encodeURIComponent(sellerKey)}`) return null

  return <SEO priority={routeSeo.noindex ? 1000 : 1} {...routeSeo} />
}
