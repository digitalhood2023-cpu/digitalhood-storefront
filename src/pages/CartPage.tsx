import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react'

import Header from '@/sections/Header'
import Footer from '@/sections/Footer'
import StockBadge from '@/components/StockBadge'
import { Button } from '@/components/ui/button'

import { useCartStore } from '@/store/cartStore'
import { createSellerCheckoutHandoff, submitSellerCheckoutHandoff } from '@/api/sellerCheckout'
import {
  SellerDomainCommerceFooter,
  SellerDomainCommerceHeader,
} from '@/components/seller/SellerDomainCommerceChrome'

type CartPageItem = {
  id: number
  productId?: number
  variationId?: number
  variationLabel?: string
  name: string
  slug?: string
  price: number
  regularPrice?: number
  image: string
  quantity: number
  stockStatus?: string
  stockQuantity?: number | null
  stockLabel?: string
  stockTone?: string
  canAddToCart?: boolean
  sellerStoreName?: string
  sellerKey?: string
  sellerUrl?: string
  sellerVerified?: boolean
  sellerCustomerId?: string | number
  sellerAvatarUrl?: string
  sellerFeedbackText?: string
}

function formatPrice(price: number) {
  return `K${Number(price || 0).toLocaleString('en-ZM', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function getCartItemStockObject(item: CartPageItem) {
  return {
    stockStatus: item.stockStatus,
    stock_status: item.stockStatus,
    stockQuantity: item.stockQuantity,
    stock_quantity: item.stockQuantity,
    stockLabel: item.stockLabel,
    stock_label: item.stockLabel,
    stockTone: item.stockTone,
    stock_tone: item.stockTone,
    canAddToCart: item.canAddToCart,
    can_add_to_cart: item.canAddToCart,
  }
}

function isUnavailable(item: CartPageItem) {
  if (item.canAddToCart === false) return true
  if (item.stockStatus === 'outofstock') return true

  if (
    item.stockQuantity !== null &&
    item.stockQuantity !== undefined &&
    item.stockQuantity <= 0
  ) {
    return true
  }

  if (
    item.stockStatus !== 'onbackorder' &&
    item.stockQuantity !== null &&
    item.stockQuantity !== undefined &&
    item.quantity > item.stockQuantity
  ) return true

  return false
}

function getVariationText(item: CartPageItem) {
  if (item.variationLabel) return item.variationLabel
  if (!item.variationId) return ''

  return `Variation ID: ${item.variationId}`
}

function getStoreInitials(storeName = '') {
  const words = String(storeName || 'DigitalHood')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('') || 'DH'
}

function getCartStoreInfo(item: CartPageItem) {
  const storeName = item.sellerStoreName || 'DigitalHood'
  const sellerKey =
    item.sellerKey ||
    (storeName.toLowerCase() === 'digitalhood' ? 'digitalhood' : '')
  const sellerUrl =
    item.sellerUrl ||
    (sellerKey ? `/seller/${encodeURIComponent(sellerKey)}` : '/seller/digitalhood')
  const isDigitalHood =
    sellerKey === 'digitalhood' ||
    storeName.toLowerCase() === 'digitalhood'

  return {
    key: sellerKey || storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    storeName,
    sellerUrl,
    verified: Boolean(item.sellerVerified || isDigitalHood),
    avatarUrl: item.sellerAvatarUrl || (isDigitalHood ? '/logo.jpg' : ''),
    initials: getStoreInitials(storeName),
    feedbackText: item.sellerFeedbackText || 'Feedback not available',
  }
}

function groupCartItemsByStore(items: CartPageItem[]) {
  const groups = new Map<
    string,
    ReturnType<typeof getCartStoreInfo> & {
      items: CartPageItem[]
      subtotal: number
    }
  >()

  for (const item of items) {
    const store = getCartStoreInfo(item)
    const current =
      groups.get(store.key) ||
      {
        ...store,
        items: [],
        subtotal: 0,
      }

    current.items.push(item)
    current.subtotal += Number(item.price || 0) * Number(item.quantity || 1)
    groups.set(store.key, current)
  }

  return Array.from(groups.values())
}


export default function CartPage({
  sellerDomainHostname = '',
}: {
  sellerDomainHostname?: string
}) {
  const navigate = useNavigate()
  const isSellerDomain = Boolean(sellerDomainHostname)

  const items = useCartStore((state) => state.items)
  const removeItem = useCartStore((state) => state.removeItem)
  const increaseQuantity = useCartStore((state) => state.increaseQuantity)
  const decreaseQuantity = useCartStore((state) => state.decreaseQuantity)
  const clearCart = useCartStore((state) => state.clearCart)
  const getSubtotal = useCartStore((state) => state.getSubtotal)

  const subtotal = getSubtotal()
  const totalQuantity = items.reduce((total, item) => total + item.quantity, 0)
  const cartHasUnavailableItems = items.some((item) =>
    isUnavailable(item as CartPageItem)
  )
  const storeGroups = groupCartItemsByStore(items as CartPageItem[])
  const [excludedItemIds, setExcludedItemIds] = useState<Set<number>>(
    () => new Set()
  )
  const [isOpeningSecureCheckout, setIsOpeningSecureCheckout] = useState(false)

  const selectedItems = useMemo(
    () =>
      (items as CartPageItem[]).filter((item) =>
        !excludedItemIds.has(Number(item.id))
      ),
    [excludedItemIds, items]
  )
  const selectedSubtotal = selectedItems.reduce(
    (total, item) => total + Number(item.price || 0) * Number(item.quantity || 1),
    0
  )
  const selectedQuantity = selectedItems.reduce(
    (total, item) => total + Number(item.quantity || 1),
    0
  )
  const hasUnavailableItems = selectedItems.some(isUnavailable)
  // The cart has not collected a delivery location yet. Do not present the
  // default Lusaka fee or delivery cutoff as a nationwide checkout promise.
  // Order creation independently validates item prices and the destination.
  const allItemsSelected =
    items.length > 0 &&
    items.every((item) => !excludedItemIds.has(Number(item.id)))

  const toggleItem = (itemId: number) => {
    setExcludedItemIds((previous) => {
      const next = new Set(previous)

      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)

      return next
    })
  }

  const toggleStore = (itemIds: number[]) => {
    setExcludedItemIds((previous) => {
      const next = new Set(previous)
      const everySelected = itemIds.every((itemId) => !next.has(itemId))

      for (const itemId of itemIds) {
        if (everySelected) next.add(itemId)
        else next.delete(itemId)
      }

      return next
    })
  }

  const handleCheckout = async (requestedItemIds?: number[]) => {
    const requestedItems = items.filter((item) =>
      requestedItemIds
        ? requestedItemIds.includes(Number(item.id))
        : !excludedItemIds.has(Number(item.id))
    )

    if (requestedItems.length === 0) {
      alert('Select at least one item to checkout.')
      return
    }

    if (requestedItems.some(isUnavailable)) {
      alert('Please remove unavailable items before checkout.')
      return
    }

    if (isSellerDomain) {
      setIsOpeningSecureCheckout(true)

      try {
        const handoff = await createSellerCheckoutHandoff(requestedItems)
        submitSellerCheckoutHandoff(handoff.handoffId)
      } catch (error) {
        setIsOpeningSecureCheckout(false)
        window.alert(
          error instanceof Error
            ? error.message
            : 'Checkout could not be opened.'
        )
      }

      return
    }

    navigate(`/checkout?items=${requestedItems.map((item) => Number(item.id)).join(',')}`)
  }

  const sellerStoreName = storeGroups[0]?.storeName || 'Marketplace store'
  const sellerAvatarUrl = storeGroups[0]?.avatarUrl || ''

  return (
    <div className="flex min-h-[100svh] flex-col bg-dh-gray">
      {isSellerDomain ? (
        <SellerDomainCommerceHeader
          storeName={sellerStoreName}
          profilePhotoUrl={sellerAvatarUrl}
        />
      ) : (
        <Header />
      )}

      <main className="py-4 lg:py-6">
        <div className="mx-auto w-full max-w-[1500px] px-4 sm:px-6 lg:px-8 xl:px-12">
          <Link
            to={isSellerDomain ? '/' : '/shop'}
            className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-dh-primary hover:text-dh-secondary"
          >
            <ArrowLeft className="h-4 w-4" />
            Continue shopping
          </Link>

          <section className="mb-4 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-dh-light-gray/70">
            <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-dh-secondary/15 text-dh-primary">
                  <ShoppingBag className="h-5 w-5" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-xl font-black leading-tight text-dh-primary sm:text-2xl">
                      Cart
                    </h1>

                    {items.length > 0 && (
                      <span className="rounded-full bg-dh-gray px-3 py-1 text-xs font-black text-dh-primary">
                        {totalQuantity} {totalQuantity === 1 ? 'item' : 'items'}
                      </span>
                    )}
                  </div>

                  <p className="mt-0.5 text-xs font-medium text-dh-dark-gray sm:text-sm">
                    {items.length === 0
                      ? 'Your selected products will appear here.'
                      : 'Review your items by store before checkout.'}
                  </p>
                </div>
              </div>

              {items.length > 0 && (
                <div className="flex items-center justify-between gap-3 border-t border-dh-light-gray pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-sm">
                    <p className="text-[11px] font-black uppercase tracking-wide text-dh-dark-gray">
                      Cart total
                    </p>
                    <p className="font-display text-lg font-black text-dh-primary">
                      {formatPrice(subtotal)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={clearCart}
                    className="inline-flex h-9 items-center justify-center rounded-full border border-red-200 px-3 text-xs font-black text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>
              )}
            </div>
          </section>

          {items.length === 0 ? (
            <section className="mx-auto max-w-xl rounded-3xl bg-white p-10 text-center shadow-sm">
              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-dh-gray text-dh-primary">
                <ShoppingBag className="h-10 w-10" />
              </div>

              <h2 className="font-display text-xl font-black text-dh-primary">
                Your cart is empty
              </h2>

              <p className="mx-auto mt-2 max-w-md text-sm text-dh-dark-gray">
                Add products from DigitalHood Marketplace to get started.
              </p>

              <Button
                onClick={() => navigate('/shop')}
                className="mt-6 rounded-full bg-dh-primary px-8 text-white hover:bg-dh-secondary"
              >
                Start shopping
              </Button>
            </section>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_400px]">
              <section className="grid gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-dh-light-gray/70 sm:px-4">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-black text-dh-primary">
                    <input
                      type="checkbox"
                      checked={allItemsSelected}
                      onChange={() =>
                        setExcludedItemIds(
                          allItemsSelected
                            ? new Set(items.map((item) => Number(item.id)))
                            : new Set()
                        )
                      }
                      className="h-4 w-4 rounded border-dh-light-gray accent-dh-primary"
                    />
                    Select all items
                  </label>

                  <p className="text-xs font-bold text-dh-dark-gray">
                    {selectedQuantity} selected · {formatPrice(selectedSubtotal)}
                  </p>
                </div>

                {cartHasUnavailableItems && (
                  <div className="rounded-3xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                      <div>
                        <p className="font-semibold">
                          Some cart items need attention
                        </p>
                        <p>
                          Remove unavailable items or select another option before checkout.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {storeGroups.map((group) => (
                  <div key={group.key} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-dh-light-gray/70">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dh-light-gray bg-white px-3 py-2.5 sm:px-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={group.items.every((item) =>
                            !excludedItemIds.has(Number(item.id))
                          )}
                          onChange={() =>
                            toggleStore(group.items.map((item) => Number(item.id)))
                          }
                          aria-label={`Select all items from ${group.storeName}`}
                          className="h-4 w-4 rounded border-dh-light-gray accent-dh-primary"
                        />

                        <Link
                          to={group.sellerUrl}
                          className="flex min-w-0 items-center gap-3 rounded-xl transition hover:opacity-80"
                        >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-dh-gray text-[11px] font-black text-dh-primary">
                          {group.avatarUrl ? (
                            <img
                              src={group.avatarUrl}
                              alt={group.storeName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            group.initials
                          )}
                        </span>

                        <span className="min-w-0">
                          <span className="block truncate text-sm font-black text-dh-primary">
                            {group.storeName}
                          </span>
                          <span className="block truncate text-xs font-bold text-green-700">
                            {group.feedbackText}
                          </span>
                        </span>
                        </Link>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="shrink-0 rounded-full bg-dh-gray px-3 py-1 text-xs font-black text-dh-primary">
                          {formatPrice(group.subtotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCheckout(group.items.map((item) => Number(item.id)))
                          }
                          disabled={isOpeningSecureCheckout}
                          className="rounded-full bg-dh-primary px-3 py-1.5 text-xs font-black text-white transition hover:bg-dh-secondary"
                        >
                          Checkout this store
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-2.5 p-2.5 sm:p-3">
                      {group.items.map((rawItem) => {
                  const item = rawItem as CartPageItem
                  const unavailable = isUnavailable(item)
                  const variationText = getVariationText(item)

                  return (
                    <article
                      key={item.id}
                      className={`relative overflow-hidden rounded-xl bg-white ring-1 transition ${
                        unavailable
                          ? 'ring-red-200'
                          : !excludedItemIds.has(Number(item.id))
                            ? 'ring-dh-primary/40'
                            : 'opacity-70 ring-dh-light-gray/80'
                      }`}
                    >
                      <label className="absolute left-2 top-2 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-dh-light-gray">
                        <input
                          type="checkbox"
                          checked={!excludedItemIds.has(Number(item.id))}
                          onChange={() => toggleItem(Number(item.id))}
                          aria-label={`Select ${item.name} for checkout`}
                          className="h-4 w-4 rounded border-dh-light-gray accent-dh-primary"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-red-100 bg-white text-red-500 shadow-sm transition hover:bg-red-50"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-0 sm:grid-cols-[88px_minmax(0,1fr)_132px] xl:grid-cols-[92px_minmax(0,1fr)_140px]">
                        <Link
                          to={item.slug ? `/product/${item.slug}` : isSellerDomain ? '/' : '/shop'}
                          className="block h-full min-h-[92px] overflow-hidden bg-dh-gray sm:min-h-[104px]"
                        >
                          <img
                            src={item.image || '/logo.jpg'}
                            alt={item.name}
                            className="h-full w-full object-contain p-2"
                            onError={(event) => {
                              event.currentTarget.src = '/logo.jpg'
                            }}
                          />
                        </Link>

                        <div className="min-w-0 p-3 pr-10 sm:p-3 sm:pr-4">
                          <div className="mb-1.5 flex flex-wrap gap-1.5">
                            <StockBadge item={getCartItemStockObject(item)} />

                            {unavailable && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                                <AlertTriangle className="h-3 w-3" />
                                Review
                              </span>
                            )}
                          </div>

                          <Link to={item.slug ? `/product/${item.slug}` : isSellerDomain ? '/' : '/shop'}>
                            <h2 className="line-clamp-2 max-w-[42rem] font-display text-sm font-black leading-tight text-dh-primary hover:text-dh-secondary">
                              {item.name}
                            </h2>
                          </Link>

                          {variationText && (
                            <p className="mt-1 line-clamp-1 text-[11px] font-medium text-dh-dark-gray">
                              {variationText}
                            </p>
                          )}

                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <p className="font-display text-sm font-black text-dh-primary">
                              {formatPrice(item.price)}
                            </p>

                            <span className="text-[11px] font-semibold text-dh-dark-gray">
                              each
                            </span>
                          </div>

                          {unavailable && (
                            <div className="mt-2 rounded-xl border border-red-100 bg-red-50 p-2 text-xs text-red-700">
                              This item is no longer available.
                            </div>
                          )}
                        </div>

                        <div className="col-span-2 flex items-center justify-between gap-3 border-t border-dh-light-gray bg-dh-gray px-3 py-2 sm:col-span-1 sm:flex-col sm:items-stretch sm:justify-center sm:border-l sm:border-t-0 sm:px-3">
                          <div>
                            <p className="mb-1 text-[10px] font-black uppercase tracking-wide text-dh-dark-gray">
                              Qty
                            </p>

                            <div className="inline-flex items-center overflow-hidden rounded-full border border-dh-light-gray bg-white">
                              <button
                                type="button"
                                onClick={() => decreaseQuantity(item.id)}
                                className="flex h-7 w-7 items-center justify-center hover:bg-dh-gray"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3 w-3" />
                              </button>

                              <span className="w-7 text-center text-sm font-black">
                                {item.quantity}
                              </span>

                              <button
                                type="button"
                                onClick={() => increaseQuantity(item.id)}
                                disabled={unavailable || (item.stockStatus !== 'onbackorder' && item.stockQuantity !== null && item.stockQuantity !== undefined && item.quantity >= item.stockQuantity)}
                                className={`flex h-7 w-7 items-center justify-center ${
                                  unavailable || (item.stockStatus !== 'onbackorder' && item.stockQuantity !== null && item.stockQuantity !== undefined && item.quantity >= item.stockQuantity)
                                    ? 'cursor-not-allowed text-gray-300'
                                    : 'hover:bg-dh-gray'
                                }`}
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <div className="text-right sm:text-left">
                            <p className="text-[10px] font-black uppercase tracking-wide text-dh-dark-gray">
                              Total
                            </p>
                            <p className="font-display text-sm font-black text-dh-primary sm:text-base">
                              {formatPrice(item.price * item.quantity)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </article>
                  )
                      })}
                    </div>
                  </div>
                ))}
              </section>

              <aside>
                <div className="sticky top-24 rounded-2xl bg-white p-4 shadow-sm sm:p-5">
                    <h2 className="font-display text-xl font-black text-dh-primary">
                    Selected order
                    </h2>

                  <div className="mt-4 space-y-3 border-b border-dh-light-gray pb-4">
                    <div className="flex justify-between text-sm text-dh-dark-gray">
                      <span>{selectedQuantity} selected</span>
                      <span className="font-semibold text-dh-primary">
                        {formatPrice(selectedSubtotal)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-4 text-sm text-dh-dark-gray">
                      <span>Delivery</span>
                      <span className="text-right font-semibold text-dh-primary">
                        Calculated at checkout
                      </span>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-3 text-xs text-slate-700">
                      <div className="flex items-start gap-2">
                        <Truck className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-black text-slate-800">
                            Delivery charge and timing
                          </p>
                          <p className="mt-0.5">
                            Enter your city and province at checkout to review the
                            delivery estimate. Product prices and delivery charges
                            are confirmed before you complete your order.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="font-display flex justify-between pt-4 text-lg font-black text-dh-primary">
                    <span>Items subtotal</span>
                    <span>{formatPrice(selectedSubtotal)}</span>
                  </div>

                  {selectedItems.length === 0 && (
                    <div className="mt-5 rounded-2xl border border-yellow-100 bg-yellow-50 p-3 text-sm text-yellow-800">
                      Select the products you want to pay for now.
                    </div>
                  )}

                  {hasUnavailableItems && (
                    <div className="mt-5 rounded-2xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                      Remove unavailable items before checkout.
                    </div>
                  )}

                  <Button
                    onClick={() => handleCheckout()}
                    disabled={isOpeningSecureCheckout || hasUnavailableItems || selectedItems.length === 0}
                    className={`mt-5 h-11 w-full rounded-full font-semibold ${
                      hasUnavailableItems || selectedItems.length === 0
                        ? 'cursor-not-allowed bg-gray-200 text-gray-500 hover:bg-gray-200'
                        : 'bg-dh-primary text-white hover:bg-dh-secondary'
                    }`}
                  >
                    {isOpeningSecureCheckout
                      ? 'Opening checkout…'
                      : hasUnavailableItems
                      ? 'Checkout unavailable'
                      : selectedItems.length === 0
                        ? 'Select items to checkout'
                        : `Checkout ${selectedQuantity} selected`}
                  </Button>

                  <Link to={isSellerDomain ? '/' : '/shop'}>
                    <Button
                      variant="outline"
                      className="mt-3 h-11 w-full rounded-full border-dh-primary text-dh-primary hover:bg-dh-primary hover:text-white"
                    >
                      Continue shopping
                    </Button>
                  </Link>

                  <div className="mt-4 flex items-start gap-2 rounded-2xl bg-green-50 p-3 text-xs text-green-700">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>
                      Secure checkout powered by DigitalHood Marketplace. Your delivery
                      charge and order total are reviewed using your checkout address.
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      </main>

      {isSellerDomain ? (
        <SellerDomainCommerceFooter storeName={sellerStoreName} />
      ) : (
        <Footer />
      )}
    </div>
  )
}
