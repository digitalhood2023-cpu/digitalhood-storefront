import { getPilotProductContent } from './pilotProductContent.js'

const categoryPages = {
  '/category/adhesive': [
    'Phone repair adhesives', 'Phone repair adhesives in Zambia',
    'Check the adhesive type, applicator and curing instructions for your phone repair before ordering.',
    ['/category/smartphone-repair', '/category/repair-tools', '/categories'],
  ],
  '/category/external-drive': [
    'External drives and enclosures', 'External drives and enclosures in Zambia',
    'Compare external drive enclosures by drive size, connection and interface. Check whether storage is included.',
    ['/category/hdd-enclosure', '/category/usb-hub', '/categories'],
  ],
  '/category/tablet': [
    'Tablets', 'Tablets in Zambia',
    'Compare tablet screen sizes, storage and connectivity. Check whether each model supports Wi-Fi only or mobile data too.',
    ['/category/smartphones', '/category/accessories', '/categories'],
  ],
  '/category/harddrive-case': [
    'Hard drive cases', 'Hard drive cases in Zambia',
    'Match the case to your hard drive dimensions and check the connections shown in the listing.',
    ['/category/external-drive', '/category/pc-laptops', '/categories'],
  ],
  '/category/ram': [
    'Computer RAM', 'Computer RAM in Zambia',
    'Check memory generation, module size and laptop or desktop compatibility before buying RAM.',
    ['/category/pc-laptops', '/category/pc-parts', '/categories'],
  ],
  '/category/power-supply': [
    'Power supplies', 'Power supplies in Zambia',
    'Compare power supply wattage, voltage and connector details with the requirements of your device.',
    ['/category/power-cable', '/category/laptop-charger', '/categories'],
  ],
  '/category/computer-monitors': [
    'Computer monitors', 'Computer monitors in Zambia',
    'Compare monitor size, resolution and video inputs with your computer and desk setup.',
    ['/category/pc-laptops', '/category/office-accessories', '/categories'],
  ],
  '/category/wireless-microphone': [
    'Wireless microphones', 'Wireless microphones in Zambia',
    'Compare wireless microphones by receiver connection, number of transmitters and device compatibility.',
    ['/category/microphone', '/category/bluetooth', '/categories'],
  ],
  '/category/massage': [
    'Massage devices', 'Massage devices in Zambia',
    'Check the attachments, power source and controls listed for each massage device.',
    ['/category/accessories', '/category/power-supply', '/categories'],
  ],
  '/category/hdd-case': [
    'HDD cases', 'HDD cases in Zambia',
    'Compare HDD cases by drive format and check whether a USB cable or separate power adapter is required.',
    ['/category/harddrive-case', '/category/external-drive', '/categories'],
  ],
  '/category/portable-speakers': [
    'Portable speakers', 'Portable speakers in Zambia',
    'Compare speaker size, playback time and charging options for listening away from home.',
    ['/category/bluetooth-speaker', '/category/power-bank', '/categories'],
  ],
  '/category/hdd-enclosure': [
    'Hard drive enclosures', 'Hard drive enclosures in Zambia',
    'Turn a compatible internal drive into external storage. Check SATA support, drive thickness and USB connection.',
    ['/category/external-drive', '/category/hdd-case', '/categories'],
  ],
  '/category/wristwatches': [
    'Wristwatches', 'Wristwatches in Zambia',
    'Compare dial size, strap design and functions on wristwatches from DigitalHood sellers.',
    ['/category/accessories', '/category/sunglasses', '/categories'],
  ],
  '/category/ps': [
    'PlayStation accessories', 'PlayStation accessories in Zambia',
    'Check the console generation and connection type before choosing PlayStation accessories.',
    ['/category/console', '/category/games', '/categories'],
  ],
  '/category/smartphone-repair': [
    'Smartphone repair supplies', 'Smartphone repair supplies in Zambia',
    'Find phone repair supplies and compare part numbers, tools and model compatibility.',
    ['/category/smartphone-parts', '/category/screen-replacement', '/categories'],
  ],
  '/category/screen-replacement': [
    'Replacement screens', 'Replacement screens in Zambia',
    'Check the model number, display type and whether a frame is included before ordering a replacement screen.',
    ['/category/lcd', '/category/smartphone-parts', '/categories'],
  ],
  '/category/pods': [
    'Earbuds and pods', 'Earbuds and pods in Zambia',
    'Compare earbud fit, charging case features and pairing options with your phone.',
    ['/category/wireless-earphones', '/category/headphones', '/categories'],
  ],
  '/category/office-accessories': [
    'Office accessories', 'Office accessories in Zambia',
    'Find accessories for a desk or shared workspace. Check connections and dimensions against your office equipment.',
    ['/category/computer-monitors', '/category/printers', '/categories'],
  ],
  '/category/bluetooth-speaker': [
    'Bluetooth speakers', 'Bluetooth speakers in Zambia',
    'Compare Bluetooth speakers by battery capacity, audio inputs and wireless pairing features.',
    ['/category/portable-speakers', '/category/bluetooth', '/categories'],
  ],
  '/category/portable-drive': [
    'Portable drives', 'Portable drives in Zambia',
    'Compare portable storage options and check the drive interface, cable and power requirements.',
    ['/category/external-drive', '/category/usb-hub', '/categories'],
  ],
  '/category/usb-hub': [
    'USB hubs', 'USB hubs in Zambia',
    'Compare USB hubs by host connector, available ports and power delivery support for your laptop.',
    ['/category/accessories', '/category/pc-laptops', '/categories'],
  ],
  '/category/replacement-parts': [
    'Replacement parts', 'Replacement parts in Zambia',
    'Match replacement components to the original part number, connector layout and device model.',
    ['/category/smartphone-parts', '/category/screen-replacement', '/categories'],
  ],
  '/category/glue': [
    'Repair glue', 'Repair glue in Zambia',
    'Check the materials, drying time and pack size listed for each repair glue.',
    ['/category/adhesive', '/category/smartphone-repair', '/categories'],
  ],
  '/category/gaming': [
    'Gaming accessories', 'Gaming accessories in Zambia',
    'Compare gaming accessories and check support for your console, computer or mobile device.',
    ['/category/console', '/category/games', '/categories'],
  ],
  '/category/gaming-giftcards': [
    'Gaming gift cards', 'Gaming gift cards in Zambia',
    'Check the platform, account region and currency before buying a gaming gift card.',
    ['/category/games', '/category/console', '/categories'],
  ],
  '/category/repair-tools': [
    'Repair tools', 'Repair tools in Zambia',
    'Compare tool sets by included bits and sizes for the device you plan to repair.',
    ['/category/smartphone-repair', '/category/replacement-parts', '/categories'],
  ],
  '/category/pc-parts': [
    'PC parts', 'PC parts in Zambia',
    'Check the model, form factor and supported connections before choosing components for a computer upgrade.',
    ['/category/ram', '/category/pc-laptops', '/categories'],
  ],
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
  '/category/games': [
    "Video games", "Video Games in Zambia",
    "Browse video games offered by DigitalHood marketplace sellers. Check the platform, edition, region and product condition before ordering.",
    ["/category/console","/shop","/categories"],
  ],
  '/category/chargers': [
    "Chargers", "Chargers in Zambia",
    "Compare phone and device chargers from marketplace sellers in Zambia. Verify charging wattage, port type and compatibility before ordering.",
    ["/category/charger-head","/category/laptop-charger","/category/chargers-2"],
  ],
  '/category/screen-protectors': [
    "Screen protectors", "Screen Protectors in Zambia",
    "Shop screen protectors for supported phones and tablets. Match the screen size, model and protector type to your device.",
    ["/phone-accessories-zambia","/category/iphone-case","/category/accessories"],
  ],
  '/category/trackers': [
    "Bluetooth and smart trackers", "Smart Trackers in Zambia",
    "Browse item trackers and compatible accessories. Check battery type, network compatibility and supported devices.",
    ["/category/accessories","/shop","/categories"],
  ],
  '/category/lcd': [
    "Replacement LCD screens", "Replacement LCD Screens in Zambia",
    "Find replacement LCD displays for phones and devices. Confirm the exact model, display technology and part compatibility.",
    ["/category/smartphone-parts","/screen-repair-zambia","/services/repair"],
  ],
  '/category/camera-protector': [
    "Camera protectors", "Phone Camera Protectors in Zambia",
    "Browse camera lens protectors for phones. Confirm exact model fit and protector material before ordering.",
    ["/category/screen-protectors","/phone-accessories-zambia","/category/accessories"],
  ],
  '/category/cases': [
    "Phone and device cases", "Phone Cases in Zambia",
    "Browse protective cases for phones and other devices. Select a case made for the exact device model and preferred material.",
    ["/category/iphone-case","/category/casing","/phone-accessories-zambia"],
  ],
  '/category/casing': [
    "Replacement casings", "Device Replacement Casings in Zambia",
    "Find replacement housings and casings. Confirm the device model, part fit and condition with the seller.",
    ["/category/smartphone-housing","/category/smartphone-parts","/services/repair"],
  ],
  '/category/bluetooth': [
    "Bluetooth accessories", "Bluetooth Accessories in Zambia",
    "Compare Bluetooth accessories for phones and computers. Review supported versions, range, power and device compatibility.",
    ["/category/wireless-earphones","/headphones-zambia","/category/accessories"],
  ],
  '/category/console': [
    "Gaming consoles", "Gaming Consoles in Zambia",
    "Browse gaming consoles and related devices from marketplace sellers. Compare storage, model, included accessories and condition.",
    ["/category/games","/shop","/categories"],
  ],
  '/category/power-cable': [
    "Power cables", "Power Cables in Zambia",
    "Find power cables for compatible devices. Check connector type, electrical rating and length before purchase.",
    ["/category/laptop-charger","/category/chargers-2","/category/accessories"],
  ],
  '/category/car-accessories': [
    "Car accessories", "Car Accessories in Zambia",
    "Browse technology accessories for vehicles. Check power requirements, fit and device compatibility before ordering.",
    ["/category/car-adapter","/category/chargers","/shop"],
  ],
  '/category/printers': [
    "Printers", "Printers in Zambia",
    "Compare printers offered by marketplace sellers in Zambia. Check printing technology, connection type and consumables.",
    ["/category/pc-laptops","/shop","/categories"],
  ],
  '/category/aux': [
    "Audio cables and AUX adapters", "AUX Cables and Audio Adapters in Zambia",
    "Find AUX cables and audio adapters. Check connector types, direction and supported audio devices.",
    ["/category/bluetooth","/headphones-zambia","/shop"],
  ],
  '/category/microphone': [
    "Microphones", "Microphones in Zambia",
    "Compare microphones for calls, recording and events. Check connection type, compatibility and included accessories.",
    ["/headphones-zambia","/category/bluetooth","/shop"],
  ],
  '/category/phones': [
    "Mobile phones", "Mobile Phones in Zambia",
    "Browse mobile phones from marketplace sellers. Compare models, storage, condition and seller warranty.",
    ["/category/smartphones","/iphone-zambia","/samsung-phones-zambia"],
  ],
  '/category/smartphones': [
    "Smartphones", "Smartphones in Zambia",
    "Compare smartphones by model, storage and condition. Review product details, availability and seller terms.",
    ["/category/phones","/iphone-zambia","/samsung-phones-zambia"],
  ],
  '/category/chargers-2': [
    "Charging adapters", "Charging Adapters in Zambia",
    "Explore phone and laptop charging adapters. Check plug type, wattage, supported standards and device compatibility.",
    ["/category/charger-head","/category/laptop-charger","/category/chargers"],
  ],
  '/category/wireless-earphones': [
    "Wireless earphones", "Wireless Earphones in Zambia",
    "Browse wireless earbuds and earphones. Compare battery life, Bluetooth compatibility, microphone and charging case.",
    ["/category/headphones","/category/bluetooth","/shop"],
  ],
  '/category/battery': [
    "Replacement batteries", "Replacement Batteries in Zambia",
    "Find batteries for supported devices. Verify part numbers, capacity, condition and installation requirements.",
    ["/category/smartphone-parts","/category/accessories","/shop"],
  ],
  '/category/smartphone-housing': [
    "Smartphone housings", "Smartphone Replacement Housings in Zambia",
    "Browse replacement phone housings and frames. Confirm exact model compatibility and included parts.",
    ["/category/casing","/category/smartphone-parts","/screen-repair-zambia"],
  ],
  '/category/sunglasses': [
    "Sunglasses", "Sunglasses in Zambia",
    "Browse sunglasses offered by marketplace sellers. Review material, fit, colour and product details.",
    ["/shop","/categories","/category/accessories"],
  ],
  '/category/iphone-case': [
    "iPhone cases", "iPhone Cases in Zambia",
    "Find iPhone protective cases and covers. Check exact iPhone model, material, finish and accessory compatibility.",
    ["/category/cases","/iphone-zambia","/phone-accessories-zambia"],
  ],
  '/category/macbook': [
    "MacBooks and accessories", "MacBooks and Accessories in Zambia",
    "Browse MacBooks and related accessories. Check exact model, year, processor, condition and included charger.",
    ["/category/pc-laptops","/category/laptop-charger","/laptops-zambia"],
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
