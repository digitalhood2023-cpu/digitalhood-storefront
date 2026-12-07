import { getPilotProductContent } from './pilotProductContent.js'

const categoryPages = {
  '/category/pc-laptops': [
    'Laptops & computers', 'Laptops & Computers in Zambia',
    'Browse laptops and computers from DigitalHood marketplace sellers. Compare the model, condition, memory and storage before ordering.',
    ['/laptops-zambia', '/category/laptop-charger', '/services/repair'],
  ],
  '/category/accessories': [
    'Tech accessories', 'Tech Accessories in Zambia',
    'Browse accessories for phones, tablets and computers. Check the connector, size or device model on each product listing to find the right fit.',
    ['/phone-accessories-zambia', '/category/charger-head', '/category/laptop-charger', '/power-banks-zambia'],
  ],
  '/category/smartphone-parts': [
    'Smartphone parts', 'Smartphone Parts in Zambia',
    'Browse smartphone replacement parts from marketplace sellers. Check the exact phone model and part number before buying.',
    ['/screen-repair-zambia', '/services/repair', '/category/accessories'],
  ],
  '/category/charger-head': [
    'Wall chargers', 'Phone Wall Chargers in Zambia',
    'Browse wall chargers and power adapters. Compare the plug, output and charging standard for your phone or tablet.',
    ['/phone-accessories-zambia', '/power-banks-zambia', '/category/laptop-charger'],
  ],
  '/category/laptop-charger': [
    'Laptop chargers', 'Laptop Chargers in Zambia',
    'Browse laptop power adapters and chargers. Check the connector, output and laptop compatibility on the listing before ordering.',
    ['/category/pc-laptops', '/laptops-zambia', '/category/charger-head'],
  ],
  '/category/iphone': [
    'Shop iPhones', 'iPhones for Sale in Zambia',
    'See iPhones currently listed by marketplace sellers. Check the model, storage and condition on the individual listing.',
    ['/iphone-zambia', '/phone-accessories-zambia', '/screen-repair-zambia'],
  ],
  '/category/samsung': [
    'Shop Samsung phones', 'Samsung Phones for Sale in Zambia',
    'See Samsung phones currently listed by marketplace sellers. Check the device specifications, condition and seller terms before ordering.',
    ['/samsung-phones-zambia', '/phone-accessories-zambia', '/screen-repair-zambia'],
  ],
  '/category/headphones': [
    'Shop headphones', 'Headphones for Sale in Zambia',
    'Find headphone listings from marketplace sellers. Check the connection type and any compatibility requirements before ordering.',
    ['/headphones-zambia', '/category/accessories', '/phone-accessories-zambia'],
  ],
  '/category/power-bank': [
    'Shop power banks', 'Power Banks for Sale in Zambia',
    'See available power bank listings and compare capacity, charging output and ports on the individual product pages.',
    ['/power-banks-zambia', '/category/charger-head', '/phone-accessories-zambia'],
  ],
  '/category/car-adapter': [
    'Car power adapters', 'Car Power Adapters in Zambia',
    'Browse power adapters for vehicles. Check the vehicle input and the output required by your phone, laptop or other device.',
    ['/category/laptop-charger', '/category/charger-head', '/category/accessories'],
  ],
}

export const storefrontCategoryPaths = Object.freeze(Object.keys(categoryPages))

const mainCategoryLinks = ['/iphone-zambia', '/samsung-phones-zambia', '/category/pc-laptops', '/category/accessories', '/headphones-zambia', '/category/smartphone-parts']

const pages = {
  '/': [
    'DigitalHood Marketplace', 'DigitalHood Zambia | Phones, Laptops, Accessories & Repairs',
    'Shop phones, laptops and accessories from marketplace sellers in Zambia. Compare products and check delivery, returns and warranty terms before you buy.',
    ['/shop', '/categories', ...mainCategoryLinks, '/shops', '/services/repair'],
  ],
  '/shop': [
    'Shop the DigitalHood marketplace', 'Shop Phones, Laptops & Tech in Zambia',
    'Browse technology from DigitalHood marketplace sellers in Zambia. Open a listing to see its current price, available options and delivery information.',
    ['/categories', ...mainCategoryLinks, '/shops'],
  ],
  '/shops': [
    'Marketplace shops', 'Marketplace Shops & Sellers in Zambia',
    'Find shops on DigitalHood Marketplace in Zambia. Open a seller’s profile to browse their listings and learn more about their store.',
    ['/shop', '/categories', '/sell'],
  ],
  '/categories': [
    'Shop by category', 'Technology Product Categories',
    'Explore phones, computers, accessories, replacement parts and repair services on DigitalHood Marketplace Zambia.',
    [...mainCategoryLinks, '/category/charger-head', '/category/laptop-charger', '/category/car-adapter', '/power-banks-zambia', '/services/repair'],
  ],
  '/phone-accessories-zambia': [
    'Phone accessories', 'Phone Accessories in Zambia',
    'Browse cases, screen protectors and chargers for phones in Zambia. Check the phone model and connector before choosing an accessory.',
    ['/category/accessories', '/category/charger-head', '/power-banks-zambia', '/services/accessories'],
  ],
  '/iphone-zambia': [
    'iPhones', 'Buy iPhones in Zambia',
    'Compare iPhone listings from marketplace sellers in Zambia. Check the model, storage, condition and seller terms on the product page.',
    ['/category/iphone', '/phone-accessories-zambia', '/screen-repair-zambia'],
  ],
  '/samsung-phones-zambia': [
    'Samsung phones', 'Buy Samsung Phones in Zambia',
    'Browse Samsung phone listings in Zambia and compare models, storage and condition. Review the seller and delivery information before ordering.',
    ['/category/samsung', '/phone-accessories-zambia', '/screen-repair-zambia'],
  ],
  '/laptops-zambia': [
    'Laptops', 'Buy Laptops in Zambia',
    'Compare laptops for work, school and home in Zambia. Review the model, specifications, condition and seller terms for each listing.',
    ['/category/pc-laptops', '/category/laptop-charger', '/category/accessories', '/services/repair'],
  ],
  '/headphones-zambia': [
    'Headphones', 'Buy Headphones in Zambia',
    'Browse headphones and audio accessories in Zambia. Check whether a listing is wired or wireless and whether it works with the device you use.',
    ['/category/headphones', '/category/accessories', '/phone-accessories-zambia'],
  ],
  '/power-banks-zambia': [
    'Power banks', 'Buy Power Banks in Zambia',
    'Compare power banks and charging accessories in Zambia. Review the capacity, connectors and charging output shown on the listing.',
    ['/category/power-bank', '/category/charger-head', '/phone-accessories-zambia'],
  ],
  '/screen-repair-zambia': [
    'Phone screen repair', 'Phone Screen Repair in Zambia',
    'Ask DigitalHood about a phone screen repair assessment in Lusaka. Share your exact phone model and the issue so the team can confirm the next steps.',
    ['/services/repair', '/category/smartphone-parts', '/warranty'],
  ],
  ...categoryPages,
}

const extraLabels = {
  '/shops': 'Marketplace stores',
  '/sell': 'Sell on DigitalHood',
  '/services/repair': 'Gadget repairs',
  '/services/accessories': 'Help choosing accessories',
  '/warranty': 'Warranty information',
}

const apple = 'apple-usb-c-20w-power-adapter-fast-charging-original-charger'
const charger = '65w-usb-type-c-laptop-car-charger-dc-power-supply-adapter-for-macbook-lenovo-2'
const stand = 'foldable-laptop-stand-7-levels-abs-portable-tablet-computer-bracket'
const featuredByPath = new Map([
  ['/', [apple, charger, stand]],
  ['/shop', [apple, charger, stand]],
  ['/categories', [apple, charger, stand]],
  ['/phone-accessories-zambia', [apple]],
  ['/laptops-zambia', [charger, stand]],
  ['/category/accessories', [apple, stand]],
  ['/category/charger-head', [apple]],
  ['/category/laptop-charger', [charger]],
  ['/category/car-adapter', [charger]],
])

export function getStorefrontInitialPage(pathname) {
  const path = String(pathname || '').replace(/\/+$/, '') || '/'
  if (!Object.hasOwn(pages, path)) return null
  const [heading, title, description, destinations] = pages[path]
  const links = destinations.map(href => ({ href, label: extraLabels[href] || pages[href][0] }))
  return { path, heading, title, description, links }
}

export function getStorefrontFeaturedProducts(path) {
  return (featuredByPath.get(path) || []).map(slug => ({ slug, name: getPilotProductContent(slug).title }))
}

export const storefrontSellerPreloadId = 'dh-storefront-sellers'

function sellerText(value, maxLength) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, maxLength) : ''
}

export function normalizeStorefrontSellers(rows) {
  if (!Array.isArray(rows)) return []

  const sellers = new Map()
  for (const row of rows) {
    const key = typeof row?.key === 'string' ? row.key.trim() : ''
    const storeName = sellerText(row?.storeName, 120)
    if (!/^[a-z0-9][a-z0-9_-]{0,199}$/i.test(key) || !storeName || sellers.has(key)) continue
    sellers.set(key, { key, storeName, tagline: sellerText(row.tagline, 200) })
    if (sellers.size >= 12) break
  }
  return [...sellers.values()]
}
