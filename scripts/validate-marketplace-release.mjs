import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relativePath) =>
  fs.readFileSync(path.join(root, relativePath), 'utf8')
const readSourceTree = (directory) =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name)
    if (entry.isDirectory()) return readSourceTree(entryPath)
    return /\.(?:ts|tsx)$/.test(entry.name) ? fs.readFileSync(entryPath, 'utf8') : []
  })
const assert = (condition, message) => {
  if (!condition) throw new Error(`Marketplace release contract failed: ${message}`)
}

const feedbackFallbackPaths = [
  'src/store/cartStore.ts',
  'src/pages/CheckoutPage.tsx',
  'src/pages/CartPage.tsx',
  'src/pages/ShopPage.tsx',
  'src/sections/ProductShowcase.tsx',
  'src/features/cart/CartDrawer.tsx',
]
for (const sourcePath of feedbackFallbackPaths) {
  const content = read(sourcePath)
  assert(
    !content.includes("'100% positive'") && content.includes("'Feedback not available'"),
    `seller feedback in ${sourcePath} must not fabricate 100% positive ratings`
  )
}

const cartPage = read('src/pages/CartPage.tsx')
const productPage = read('src/pages/ProductPage.tsx')
const deliveryCalculator = read('src/lib/shipping.ts')
const checkout = read('src/pages/CheckoutPage.tsx')
assert(
  cartPage.includes('Calculated at checkout') &&
    cartPage.includes('Delivery charge and timing') &&
    cartPage.includes('<span>Items subtotal</span>') &&
    !cartPage.includes('getShippingDetails(') &&
    !cartPage.includes('shipping.countdown') &&
    !cartPage.includes('estimatedTotal') &&
    productPage.includes('Delivery charge calculated at checkout') &&
    productPage.includes('Delivery timing estimated at checkout') &&
    !productPage.includes('getShippingDetails(') &&
    !productPage.includes('shipping.countdown') &&
    deliveryCalculator.includes('subtotal >= 499 ? 0 : isLusaka ? 30 : 50;') &&
    checkout.includes('getShippingDetails({') &&
    checkout.includes('shippingLines: ['),
  'locationless product and cart must not promise the Lusaka delivery quote; authoritative checkout formula stays intact'
)
const overlay = read('src/components/checkout/CheckoutProgressOverlay.tsx')
const stripe = read('src/components/payments/StripeCheckoutForm.tsx')
const lencoApi = read('src/api/lenco.ts')
const confirmationWatch = read('src/lib/paymentConfirmationWatch.ts')
const paymentsApi = read('src/api/payments.ts')
const paymentRecoveryApi = read('src/api/paymentRecovery.ts')
const paymentRetryPage = read('src/pages/OrderPaymentRetryPage.tsx')
const product = read('src/pages/ProductPage.tsx')
const productDetails = read('src/lib/productDetails.ts')
const productGallery = read('src/lib/productGallery.ts')
const pointZoom = read('src/hooks/usePointZoom.ts')
const chatLightbox = read('src/components/chat/ChatImageLightbox.tsx')
const themeContext = read('src/context/ThemeContext.tsx')
const globalStyles = read('src/index.css')
const brandMark = read('src/components/DigitalHoodMark.tsx')
const homeHero = read('src/sections/Hero.tsx')
const homeCategories = read('src/sections/Categories.tsx')
const home = read('src/pages/Home.tsx')
const homeFeatures = read('src/sections/Features.tsx')
const aboutCopy = read('src/pages/seo/AboutUsPage.tsx')
const homeStaticData = read('src/data/products.ts')
const homeDiscovery = read('src/lib/homeDiscovery.ts')
const productShowcase = read('src/sections/ProductShowcase.tsx')
const flashSale = read('src/sections/FlashSale.tsx')
const recentlyViewed = read('src/sections/RecentlyViewed.tsx')
const recentlyViewedPage = read('src/pages/RecentlyViewedPage.tsx')
const recentlyViewedContext = read('src/context/RecentlyViewedContext.tsx')
const favicon = read('public/favicon.svg')
const woocommerce = read('src/lib/woocommerce.ts')
const shop = read('src/pages/ShopPage.tsx')
const searchAutocomplete = read('src/components/search/SearchAutocomplete.tsx')
const imageSearch = read('src/lib/imageSearch.ts')
const visualSearchResults = read('src/lib/visualSearchResults.ts')
const visualSearchResultsPage = read('src/pages/VisualSearchResultsPage.tsx')
const buyerChat = read('src/pages/AccountMessagesPage.tsx')
const buyerChatApi = read('src/api/chat.ts')
const chatMediaPreparation = read('src/lib/chatMediaPreparation.ts')
const chatMediaEditor = read('src/components/chat/ChatMediaEditor.tsx')
const notificationDrawer = read('src/components/notifications/NotificationDrawer.tsx')
const notificationPage = read('src/pages/AccountNotificationsPage.tsx')
const orders = read('src/pages/OrdersPage.tsx')
const accountApi = read('src/api/account.ts')
const cartDrawer = read('src/features/cart/CartDrawer.tsx')
const wishlistDrawer = read('src/components/wishlist/WishlistDrawer.tsx')
const sellerStore = read('src/pages/SellerStorePage.tsx')
const sellerDomainStore = read('src/pages/SellerDomainStorefrontPage.tsx')
const publicSellers = read('src/api/publicSellers.ts')
const sellerDomainCategories = read('src/pages/SellerDomainCategoriesPage.tsx')
const sellerCheckout = read('src/api/sellerCheckout.ts')
const sellerOrderComplete = read('src/pages/SellerOrderCompletePage.tsx')
const appRouter = read('src/App.tsx')
const sellerDomains = read('src/lib/sellerDomains.ts')
const storefrontServer = read('server.js')
const homeDiscoveryProxy = read('server/homeDiscovery.js')
const tracking = read('src/pages/OrderTrackingDetailsPage.tsx')
const trackOrder = read('src/pages/TrackOrderPage.tsx')
const accountOrderIssue = read('src/pages/AccountOrderIssuePage.tsx')
const supportLinks = read('src/lib/supportLinks.ts')
const html = read('index.html')
const sourceUi = readSourceTree(path.join(root, 'src')).join('\n')
const optimisticTextSend = buyerChat.slice(
  buyerChat.indexOf('const optimisticMessage: ChatMessage'),
  buyerChat.indexOf('async function retryOptimisticMessage')
)

assert(
  !checkout.includes('Checking out as ') &&
    !checkout.includes('Manage account') &&
    !checkout.includes('Your account email is attached automatically'),
  'the obsolete signed-in checkout card must stay removed'
)
assert(
  chatLightbox.includes('usePointZoom') &&
    pointZoom.includes("mode: 'pinch'") &&
    pointZoom.includes("mode: 'single'"),
  'chat images must preserve focal pinch zoom and bounded panning'
)
assert(
  themeContext.includes("ThemePreference = 'system' | 'light' | 'dark'") &&
    themeContext.includes("matchMedia('(prefers-color-scheme: dark)')") &&
    html.includes('digitalhood-theme-preference-v1') &&
    globalStyles.includes("html[data-theme='dark']"),
  'system-aware light/dark appearance and the manual override must remain available'
)
assert(
  brandMark.includes('dh-brand-mark') &&
    globalStyles.includes("html[data-theme='dark'] .dh-brand-mark-image") &&
    html.includes('href="/favicon.svg"') &&
    favicon.includes('prefers-color-scheme: dark'),
  'the DigitalHood mark and browser icon must remain circular and appearance-aware'
)
assert(
  homeHero.includes('dh-home-hero') &&
    homeHero.includes('lg:text-[3.35rem]') &&
    !homeHero.includes('lg:text-[4.7rem]') &&
    !homeHero.includes('Secure marketplace checkout') &&
    !homeHero.includes('Protected payment flow') &&
    !homeHero.includes('Pay your way') &&
    !homeHero.includes('Cards and mobile money') &&
    !homeHero.includes('Delivery across Zambia') &&
    !homeHero.includes('Clear delivery details') &&
    globalStyles.includes('.dh-home-hero {') &&
    globalStyles.includes("html[data-theme='dark'] .dh-home-hero"),
  'the homepage hero must remain compact, theme-aware, and free of the obsolete feature strip'
)
assert(
  recentlyViewed.includes('dh-recently-viewed') &&
    recentlyViewed.includes('snap-mandatory') &&
    recentlyViewedPage.includes("viewMode === 'grid'") &&
    recentlyViewedPage.includes('Clear history') &&
    shop.includes('<RecentlyViewed />'),
  'recently viewed must retain one compact reusable rail and a compact history manager'
)
assert(
  home.includes('fetchFastHomeDiscovery(') &&
    home.includes('isLowDataConnection() ? 4 : 6') &&
    !home.includes('useMarketplaceStateReady') &&
    !home.includes('useRecentlyViewed') &&
    home.includes('title="Picked for You"') &&
    home.includes('analyticsStrategy="best-selling"') &&
    home.includes('products={discovery.shelves.flashSales}') &&
    !home.includes('fetchWooProducts(36, 1)') &&
    !flashSale.includes('fetchWooProducts') &&
    woocommerce.includes('/api/discovery/home') &&
    homeDiscovery.includes('if (interests.length >= 5) break') &&
    productShowcase.includes("eventKey: 'recommendation_impression'") &&
    productShowcase.includes("eventKey: 'recommendation_click'") &&
    flashSale.includes("strategy: 'flash-sale'"),
  'homepage shelves must come from one compact non-blocking discovery response with consent-aware recommendation measurements'
)

assert(
  !home.includes('<Testimonials />') &&
    !homeFeatures.includes("title: 'Free Delivery'") &&
    !homeFeatures.includes('100% authentic products or money back') &&
    !homeFeatures.includes('24/7 Support') &&
    !homeStaticData.includes("title: 'Free Delivery'") &&
    !aboutCopy.includes('10K+') &&
    !aboutCopy.includes('Free delivery on orders over K500 nationwide') &&
    !aboutCopy.includes('All products come with manufacturer warranty'),
  'public marketing pages must not claim unverified testimonials, universal delivery, warranties or customer counts'
)

const summaryIndex = checkout.indexOf('Order Summary')
const addressIndex = checkout.indexOf('checkout-delivery-address')
const totalsIndex = checkout.indexOf('Subtotal')
const paymentIndex = checkout.indexOf('Payment Method')
assert(summaryIndex >= 0, 'order summary is missing')
assert(
  summaryIndex < addressIndex && addressIndex < totalsIndex && totalsIndex < paymentIndex,
  'the compact address must remain inside Summary before totals and Payment'
)
assert(
  !checkout.includes('3\n                    </div>') &&
    checkout.includes('Choose how you want to pay.'),
  'payment must remain the compact second checkout step'
)
assert(
  checkout.includes('Place order · '),
  'the final order action must remain inside the payment step'
)
assert(
  checkout.includes("setCheckoutProgressStage('failed')") &&
    checkout.includes("setCheckoutProgressStage('delayed')"),
  'failed and delayed payment outcomes must use the unified checkout overlay'
)
assert(
  overlay.includes("| 'confirmed'") &&
    overlay.includes("| 'failed'") &&
    overlay.includes("| 'delayed'") &&
    overlay.includes('What happens next') &&
    overlay.includes('Try payment again'),
  'the overlay must retain confirmed, failed, delayed, and retry states'
)
assert(
  !checkout.includes('Prepare Card Payment') &&
    checkout.includes("mode: 'payment'") &&
    checkout.includes("paymentMethodTypes: ['card', 'link']") &&
    paymentRetryPage.includes("paymentMethodTypes: ['card', 'link']") &&
    checkout.includes('onCreatePayment={createCardPaymentOnSubmit}') &&
    checkout.includes('onConfirming={handleCardPaymentConfirming}'),
  'card fields must render immediately with one explicit card and Link method contract'
)
const stripeSubmitIndex = stripe.indexOf('await elements.submit()')
const stripeOverlayIndex = stripe.indexOf('onProcessing?.()')
const stripeIntentIndex = stripe.indexOf('await onCreatePayment?.()')
const stripeConfirmIndex = stripe.indexOf('await stripe.confirmPayment')
assert(
  stripeSubmitIndex >= 0 &&
    stripeSubmitIndex < stripeOverlayIndex &&
    stripeOverlayIndex < stripeIntentIndex &&
    stripeIntentIndex < stripeConfirmIndex &&
    stripe.includes("await onFailure?.(") &&
    stripe.includes('getCustomerCardErrorMessage') &&
    stripe.includes("'confirmation',") &&
    stripe.includes('preparedPayment?.paymentIntentId') &&
    stripe.includes('await onSuccess('),
  'card details must validate before pay-time order creation and shared blocking confirmation'
)
assert(
  paymentRetryPage.includes("setSelectedMethod(response.order.paymentRetry.method)") &&
    paymentRetryPage.includes("paymentMethod: 'card'") &&
    paymentRetryPage.includes("paymentMethod: 'mobile'") &&
    paymentRetryPage.includes('onCreatePayment={createPayNowCardPayment}') &&
    paymentRecoveryApi.includes("paymentMethod?: 'card' | 'mobile'"),
  'Pay Now must offer Card and Mobile Money on the same order with deferred card preparation'
)
assert(
  checkout.includes('startPaymentConfirmationWatch({') &&
    paymentRetryPage.includes('startPaymentConfirmationWatch<ConfirmationState>({') &&
    confirmationWatch.includes('10_000') &&
    confirmationWatch.includes('5 * 60_000') &&
    confirmationWatch.includes('void poll()') &&
    confirmationWatch.includes('new AbortController()') &&
    lencoApi.includes("cache: 'no-store'") &&
    paymentsApi.includes("cache: 'no-store'") &&
    paymentsApi.includes("'/api/payments/stripe/intents'") &&
    paymentsApi.includes("'/api/payments/stripe/verify'") &&
    paymentsApi.includes("clientOutcome: 'failed' | 'unknown'"),
  'payment checks must use gateway-safe routes, a ten-second blocking budget, a bounded same-reference live watch, and no-store responses'
)
assert(
  paymentRetryPage.includes("{ paymentIntentId, clientOutcome: 'failed' }") &&
    paymentRetryPage.includes("const handleCardPaymentFailure = async") &&
    paymentRetryPage.includes("lifecycle: 'pay-now'") &&
    paymentRetryPage.includes('switchAllowed: true'),
  'a terminal card failure must immediately reopen Card and Mobile Money on the same order'
)

assert(
  buyerChat.includes("import ChatImageLightbox") &&
    buyerChat.includes('onOpenImage={setSelectedChatImage}') &&
    buyerChat.includes('<video') &&
    buyerChat.includes('playsInline'),
  'chat images must use the in-app lightbox while videos remain inline'
)
assert(
  buyerChat.includes('handleSendMedia(text)') &&
    buyerChat.includes("caption: index === 0 && normalizedCaption") &&
    buyerChat.includes("aria-label={pendingMediaItems.length > 0 ? 'Send media and caption' : 'Send message'}") &&
    !buyerChat.includes('`Send ${pendingMediaItems.length}`') &&
    buyerChatApi.includes("request.setRequestHeader('X-DigitalHood-Media-Caption'") &&
    buyerChat.includes('getMediaCaption(message)'),
  'media and its optional caption must be sent and rendered as one message through one send control'
)
assert(
  buyerChat.includes('jumpToMessage(message.replyToMessageId') &&
    buyerChat.includes("element.scrollIntoView({") &&
    buyerChat.includes('getChatMessageElementId(messageId)') &&
    buyerChat.includes('highlightedMessageId === messageId'),
  'reply previews must locate, scroll to, and highlight the original message'
)
assert(
  chatMediaPreparation.includes('image/heic') &&
    chatMediaPreparation.includes("extensionOf(file) === 'webm'") &&
    chatMediaPreparation.includes('cropChatVideoFile') &&
    chatMediaEditor.includes('exportChatImageCanvas') &&
    chatMediaEditor.includes('addEmoji') &&
    chatMediaEditor.includes('startDrawing') &&
    buyerChat.includes('<ChatMediaEditor'),
  'chat media must accept common phone formats and retain photo markup and video crop editing'
)
assert(
    buyerChat.includes('dh-chat-shell') &&
    buyerChat.includes('dh-chat-canvas') &&
    buyerChat.includes('dh-chat-bubble-incoming') &&
    buyerChat.includes('dh-chat-bubble-outgoing') &&
    buyerChat.includes('dh-chat-composer') &&
    globalStyles.includes('--dh-chat-canvas: #08111e') &&
    globalStyles.includes("html[data-theme='dark'] .dh-chat-canvas") &&
    globalStyles.includes('.dh-chat-bubble-incoming'),
  'conversations must retain a dark canvas and explicit readable surfaces, bubbles, and composer'
)
assert(
  notificationDrawer.includes('dh-notification-panel') &&
    notificationDrawer.includes('dh-notification-title') &&
    notificationDrawer.includes('dark:bg-indigo-950/70') &&
    notificationPage.includes('dh-notifications-page') &&
    notificationPage.includes('dh-notification-surface') &&
    notificationPage.includes('dh-notification-filter') &&
    globalStyles.includes('--dh-ui-text: #f8fafc') &&
    globalStyles.includes('.dh-notification-item-unread'),
  'notification drawer and feed must retain shared high-contrast light and dark tokens'
)
assert(
    optimisticTextSend.includes('mergeChatMessages(current, [optimisticMessage])') &&
    optimisticTextSend.indexOf('mergeChatMessages(current, [optimisticMessage])') <
      optimisticTextSend.indexOf('await sendBuyerMessage(') &&
    optimisticTextSend.includes("localStatus: 'sending'") &&
    optimisticTextSend.includes("localStatus: 'failed'") &&
    optimisticTextSend.includes('clientMessageId'),
  'buyer chat must remain optimistic, retryable, and reconcilable'
)

assert(
  product.includes('suppressGalleryTapRef') &&
    product.includes('onTouchMove={handleTouchMove}') &&
    product.includes('handleProductImageClick') &&
    product.includes('touch-pan-y'),
  'product scrolling and swiping must suppress accidental gallery taps'
)
assert(
  product.includes('openGallery(selectedImage)') &&
    product.includes('productTouchGestureRef') &&
    product.includes('usePointZoom') &&
    product.includes('touch-none') &&
    pointZoom.includes('worldX: (focalX - current.x) / current.scale') &&
    pointZoom.includes('x: focalX - worldX * nextScale') &&
    productGallery.includes('deduplicateProductImages'),
  'product galleries must support one-tap iOS opening, point-centred pinch/pan zoom, and duplicate-image removal'
)
assert(
  product.includes('Item specifications') &&
    product.includes('product.specifications') &&
    product.includes('MarketplaceProductTabs') &&
    read('src/components/product/marketplace-product.css').includes("[aria-selected='true']") &&
    productDetails.includes('extractDescriptionSpecificationRows') &&
    woocommerce.includes('/slug/${encodeURIComponent(slug)}'),
  'product details must show imported specifications, visible active tabs, and use the direct detail endpoint'
)
assert(
  woocommerce.includes('data?.summary?.averageRating') &&
    product.includes('averageRating: summary.averageRating') &&
    product.includes('ratingCount: summary.count') &&
    product.includes('getPublicFeedback(\'sellers\', sellerKey)') &&
    product.includes('% positive feedback'),
  'product ratings and seller reputation must come from their independent verified-feedback summaries'
)
assert(
  home.includes('totalSales: Number(product.totalSales || 0)') &&
    productShowcase.includes('safeNumber(product.totalSales)') &&
    homeHero.includes('featuredProduct.averageRating') &&
    homeHero.includes('featuredProduct.totalSales') &&
    flashSale.includes('product.averageRating') &&
    flashSale.includes('product.totalSales') &&
    recentlyViewedContext.includes('averageRating || product.average_rating') &&
    recentlyViewedContext.includes('totalSales || product.total_sales') &&
    recentlyViewed.includes('product.totalSales') &&
    recentlyViewedPage.includes('product.totalSales') &&
    shop.includes('getRatingText(product)') &&
    shop.includes('getSoldText(product)') &&
    sellerStore.includes('product.averageRating') &&
    sellerStore.includes('product.totalSales') &&
    sellerDomainStore.includes('product.averageRating') &&
    sellerDomainStore.includes('product.totalSales') &&
    publicSellers.includes('60 * 1000') &&
    homeDiscoveryProxy.includes('DEFAULT_FRESH_MS = 30_000'),
  'verified ratings and live sold totals must remain visible and refresh promptly across marketplace cards and stores'
)
assert(
  searchAutocomplete.includes('cameraInputRef') &&
    searchAutocomplete.includes('galleryInputRef') &&
    searchAutocomplete.includes('capture="environment"') &&
    searchAutocomplete.includes('Take photo') &&
    searchAutocomplete.includes('Gallery') &&
    searchAutocomplete.includes('prepareImageSearchFile') &&
    searchAutocomplete.includes('Finding similar products') &&
    searchAutocomplete.includes('suggestionContextMessage') &&
    searchAutocomplete.includes('visual_matched_image') &&
    searchAutocomplete.includes('visual_match_tier') &&
    imageSearch.includes('MAX_IMAGE_EDGE = 1600') &&
    imageSearch.includes("'image/avif'") &&
    imageSearch.includes("'image/heic'") &&
    imageSearch.includes("canvas.toBlob") &&
    imageSearch.includes("'image/jpeg'") &&
    woocommerce.includes('visual_matched_gallery_index') &&
    woocommerce.includes('isFallback: Boolean(data.isFallback)'),
  'image search must retain mobile camera/gallery actions, modern image formats, matched-gallery evidence, client compression, and useful result context'
)
assert(
  searchAutocomplete.includes('saveVisualSearchResult(response)') &&
    searchAutocomplete.includes('See full image results') &&
    searchAutocomplete.includes("navigate(`/visual-search/${encodeURIComponent(visualSearchResult.id)}`") &&
    !searchAutocomplete.includes('Choose a product photo') &&
    appRouter.includes('path="/visual-search/:searchId"') &&
    visualSearchResults.includes('window.sessionStorage') &&
    visualSearchResults.includes('RESULT_TTL_MS = 30 * 60 * 1000') &&
    visualSearchResults.includes('Boolean(product.visual_match_tier)') &&
    visualSearchResults.includes('getRecommendedProducts(response, products)') &&
    visualSearchResults.includes("version: 2") &&
    visualSearchResults.includes('const resultFloor = bestScore >= 0.96') &&
    visualSearchResultsPage.includes('Ranked by image similarity') &&
    visualSearchResultsPage.includes('Recognized-product recommendations') &&
    visualSearchResultsPage.includes('DigitalHood will not fill image results with unrelated products.'),
  'image search must preserve bounded visual and recognized-product results on a dedicated page without falling through to text search'
)
assert(
  !shop.includes("import SearchAutocomplete") &&
    !shop.includes('Search products, brands, parts, accessories...') &&
    shop.includes('dh-shop-category-rail') &&
    shop.includes('dh-shop-control-bar') &&
    shop.includes('aria-label="Active filters"') &&
    !shop.includes('Filters and sorting are applied across the full marketplace catalogue.') &&
    !shop.includes('Filters are active. Clear them anytime to return to the full marketplace.') &&
    searchAutocomplete.includes('suggestionRequestIdRef') &&
    searchAutocomplete.includes('setIsTextFocused(false)') &&
    searchAutocomplete.includes('textInputRef.current?.blur()') &&
    searchAutocomplete.includes('setSuggestions([])') &&
    searchAutocomplete.includes('flex-1 bg-transparent px-1 text-[16px]') &&
    globalStyles.includes(':is(input, select, textarea)') &&
    globalStyles.includes('font-size: 16px !important') &&
    globalStyles.includes('-webkit-text-size-adjust: 100%'),
  'shop and search pages must keep one iOS-safe search, dismiss submitted suggestions, and use one compact catalogue control surface'
)
assert(
  homeCategories.includes('dh-home-categories') &&
    homeCategories.includes('dh-home-category-card') &&
    homeCategories.includes('dh-home-category-count') &&
    globalStyles.includes("html[data-theme='dark'] .dh-home-categories") &&
    globalStyles.includes("html[data-theme='dark'] .dh-home-category-card") &&
    globalStyles.includes("html[data-theme='dark'] .dh-home-category-error"),
  'homepage categories must retain explicit readable light and dark surfaces'
)
assert(
  product.includes('<MarketplaceProductLayout') &&
    read('src/components/product/marketplace-product.css').includes('align-items: start') &&
    !product.includes('lg:sticky lg:top-24 lg:self-start'),
  'desktop product media and purchase cards must remain top-aligned'
)
assert(
  shop.includes('grid-cols-[104px_minmax(0,1fr)]') &&
    shop.includes("'grid-cols-1 gap-2 sm:gap-3'") &&
    shop.includes("'mb-1 hidden sm:flex'") &&
    !shop.includes('flex flex-col min-h-[220px]'),
  'shop list mode must keep one compact horizontal product row per mobile row'
)
assert(
  buyerChat.includes("size?: 'xs' | 'sm' | 'md'") &&
    buyerChat.includes('h-[calc(100dvh-7.25rem)]') &&
    buyerChat.includes('text-[12px] font-medium leading-[17px]') &&
    buyerChat.includes('mb-0.5 w-full rounded-xl px-2 py-1.5'),
  'chat inbox rows and message bubbles must retain the compact responsive density'
)
assert(
  html.includes('maximum-scale=5.0') &&
    html.includes('user-scalable=yes') &&
    html.includes('viewport-fit=cover'),
  'browser zoom must remain accessible while product gestures suppress accidental gallery opening'
)

assert(
  !orders.includes('Your order history') &&
    orders.includes("{ value: 'pending', label: 'Pending' }") &&
    orders.includes("{ value: 'processing', label: 'Processing' }") &&
    orders.includes("{ value: 'out-for-delivery', label: 'Out for delivery' }") &&
    orders.includes('filterCounts[filter.value]') &&
    orders.includes('View order'),
  'orders must retain compact cards and live filter counts without the old hero'
)
assert(
  orders.includes('perPage: 10') &&
    orders.includes('status: statusFilter') &&
    orders.includes('debouncedSearch') &&
    orders.includes('Page <strong') &&
    accountApi.includes('customerOrderMemoryCache') &&
    accountApi.includes('customerOrderInflight') &&
    accountApi.includes('CUSTOMER_ORDER_MEMORY_CACHE_MAX_ENTRIES = 60') &&
    accountApi.includes('clearCustomerOrderMemoryCache()'),
  'signed-in orders must stay paginated, debounced, account-scoped, and request-coalesced'
)
assert(
  cartDrawer.includes('grid-cols-[68px_minmax(0,1fr)]') &&
    cartDrawer.includes('divide-y divide-slate-100') &&
    cartDrawer.includes("storeGroups.length === 1 ? 'seller' : 'sellers'") &&
    !cartDrawer.includes('grid-cols-[96px_minmax(0,1fr)]') &&
    wishlistDrawer.includes('grid-cols-[68px_minmax(0,1fr)]') &&
    wishlistDrawer.includes('View full wishlist') &&
    !wishlistDrawer.includes('grid-cols-[96px_minmax(0,1fr)]'),
  'cart and wishlist drawer products must remain compact without losing their actions'
)
assert(
  sellerStore.includes('data-store-product-id') &&
    sellerStore.includes('loadMoreAnchorRef') &&
    sellerStore.includes('keepExistingProductInPlace') &&
    sellerStore.includes("root.style.scrollBehavior = 'auto'") &&
    sellerStore.includes('currentStore.products.concat(appendedProducts)') &&
    sellerStore.includes('filterRequestId !== filterRequestIdRef.current'),
  'seller-store pagination must append downward and preserve the last existing product viewport anchor'
)
assert(
  sellerDomainStore.includes('SellerDomainCommerceFooter') &&
    sellerDomainStore.includes('/product/${encodeURIComponent') &&
    sellerDomains.includes("label.includes('.')") &&
    sellerDomains.includes("label.startsWith('xn--')") &&
    storefrontServer.includes("res.status(421)") &&
    storefrontServer.includes('resolveSellerDomainHostname'),
  'seller domains must remain isolated branded storefronts with central secure transactions'
)
assert(
  sellerDomainStore.includes('SellerDomainCommerceHeader') &&
    sellerDomainStore.includes("type StoreViewMode = 'grid' | 'list'") &&
    sellerDomainStore.includes('aria-label="Grid view"') &&
    sellerDomainStore.includes('aria-label="List view"') &&
    sellerDomainStore.includes('<option value="popular">Popular</option>') &&
    sellerDomainStore.includes('<option value="price_asc">Price: low</option>') &&
    sellerDomainStore.includes('xl:grid-cols-5 2xl:grid-cols-6') &&
    sellerDomainStore.includes('aspect-[4/3]') &&
    sellerDomainStore.includes('filterRequestIdRef') &&
    !sellerDomainStore.includes('lg:grid-cols-[220px_minmax(0,1fr)]') &&
    !sellerDomainStore.includes('min-h-[170px]'),
  'seller personal stores must remain compact, product-first, sortable, and usable in grid or list view'
)
assert(
  sellerDomainStore.includes('lg:max-w-[640px]') &&
    sellerDomainStore.includes('handleAddToCart(product)') &&
    sellerDomainStore.includes('product.averageRating') &&
    sellerDomainStore.includes('product.ratingCount') &&
    sellerDomainStore.includes('toggleWishlist(product as unknown as Product)') &&
    sellerDomainStore.includes('sellerFeedbackText') &&
    sellerDomainStore.includes('<ShoppingCart className="h-3 w-3" /> Add') &&
    !sellerDomainStore.includes('Products by {seller.storeName}') &&
    !sellerDomainStore.includes('Accounts, messaging and payments remain protected'),
  'seller-domain landing pages must keep one compact commerce toolbar and marketplace-grade product actions without duplicate panels'
)
assert(
  sellerDomainStore.includes('SellerStoreSearchAutocomplete') &&
    sellerDomainStore.includes('fetchPublicSellerStoreSuggestions') === false &&
    sellerDomainStore.includes('minPrice') &&
    sellerDomainStore.includes('maxPrice') &&
    sellerDomainStore.includes('availability') &&
    sellerDomainStore.includes('Minimum price') &&
    sellerDomainStore.includes('Maximum price') &&
    sellerDomainStore.includes('snap-x snap-mandatory') &&
    sellerDomainStore.includes('href="/categories"') &&
    sellerDomainCategories.includes('Shop by category') &&
    sellerDomainCategories.includes('/?store_category=') &&
    appRouter.includes('path="/categories"'),
  'seller domains must retain seller-scoped autocomplete, compact price filters, a swipeable category rail, and category folders'
)
assert(
  appRouter.includes('sellerDomainHostname={sellerDomain.hostname}') &&
    appRouter.includes('path="/cart"') &&
    appRouter.includes('path="/order-complete"') &&
    product.includes('fetchSellerWooProductBySlug') &&
    product.includes('fetchPublicSellerStore(sellerDomainResolution.seller.key') &&
    sellerCheckout.includes('createSellerCheckoutHandoff') &&
    sellerCheckout.includes("form.method = 'POST'") &&
    sellerCheckout.includes("new URL('/checkout/store-handoff'") &&
    checkout.includes('consumeSellerCheckoutHandoff') &&
    checkout.includes("checkoutProgressStage !== 'confirmed'") &&
    sellerOrderComplete.includes('removeItem(itemId)') &&
    storefrontServer.includes("app.post('/checkout/store-handoff'") &&
    storefrontServer.includes("app.get('/api/checkout/store-handoff'") &&
    storefrontServer.includes('httpOnly: true') &&
    storefrontServer.includes("sameSite: 'lax'"),
  'seller-domain commerce must keep seller products/cart local and use the server-bound secure checkout handoff'
)
// The public seller-domain resolver is permitted for sitemap/canonical
// metadata, but must never cause automatic shopper navigation. The SEO
// validator and HTTP smoke tests also enforce a central 200/no-Location.
const centralSellerResponseStart = storefrontServer.indexOf('const seo = await buildServerSeo(req.path, { search: requestedSearch });')
const centralSellerResponseEnd = storefrontServer.indexOf("console.error('HTML SEO rendering failed:'", centralSellerResponseStart)
const centralSellerResponse = storefrontServer.slice(centralSellerResponseStart, centralSellerResponseEnd)
assert(
  sellerStore.includes('Visit our store') &&
    sellerStore.includes('target="_blank"') &&
    sellerStore.includes('setStorefrontUrl') &&
    !sellerStore.includes('window.location.replace(destination.toString())') &&
    !storefrontServer.includes('const sellerMatch = req.path.match') &&
    centralSellerResponseStart >= 0 &&
    centralSellerResponseEnd > centralSellerResponseStart &&
    centralSellerResponse.includes("return res.type('html').send(html)") &&
    !/res\s*\.\s*redirect\s*\(/.test(centralSellerResponse) &&
    !/resolveSellerDomainForKey\s*\(/.test(centralSellerResponse),
  'central seller pages must remain in the marketplace and expose the branded domain only as a new-tab link'
)
assert(
  tracking.includes('Coupon ') &&
    tracking.includes('Discount') &&
    tracking.includes('Shipping') &&
    tracking.includes("shippingTotal === 0 ? 'Free'") &&
    tracking.includes('taxTotal'),
  'full order detail must retain its transparent cost breakdown'
)
assert(
  tracking.includes('lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.75fr)]') &&
    tracking.indexOf('Items and sellers') < tracking.indexOf('<OrderSummary') &&
    tracking.indexOf('<OrderSummary') < tracking.indexOf('dh-order-delivery-card') &&
    tracking.indexOf('dh-order-delivery-card') < tracking.lastIndexOf('Delivery address') &&
    !tracking.includes('Stock reservation'),
  'order details must use the compact items/summary left column and delivery/address right column without exposing stock-reservation internals'
)
assert(
  tracking.includes('dh-order-delivery-card--delayed') &&
    tracking.includes('dh-order-delivery-copy') &&
    tracking.includes('dh-order-card-copy') &&
    trackOrder.includes('dh-order-tracking-page') &&
    trackOrder.includes('dh-order-filter--active') &&
    globalStyles.includes("html[data-theme='dark'] .dh-order-delivery-card--delayed") &&
    globalStyles.includes("html[data-theme='dark'] .dh-order-alert--warning") &&
    globalStyles.includes("html[data-theme='dark'] .dh-order-filter--active"),
  'tracking lists, delivery states, alerts, and filters must retain explicit readable light and dark surfaces'
)

assert(
  accountOrderIssue.includes('createCustomerOrderCase') &&
    accountOrderIssue.includes('replyToCustomerOrderCase') &&
    accountOrderIssue.includes('MAX_EVIDENCE_FILES = 5') &&
    accountOrderIssue.includes('compressEvidenceImage') &&
    accountOrderIssue.includes('video/mp4') &&
    supportLinks.includes('/account/orders/${encodeURIComponent(orderId)}/report'),
  'signed-in order reports must remain account-linked with controlled photo/video evidence'
)

assert(
  !paymentRetryPage.includes('inventoryReservation') &&
    !/stock (?:is )?reserved|reserved items/i.test(sourceUi),
  'stock-reservation mechanics must remain hidden from storefront users'
)
assert(
  !/(?:will appear|refresh|detected) automatically|reconciling this order securely in the background|provider has not returned a final result/i.test(sourceUi),
  'storefront copy must not narrate polling, detection, or background-processing mechanics'
)

console.log('Marketplace release validation passed')
