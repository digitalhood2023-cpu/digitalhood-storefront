const laptopCarCharger = {
  title: '65W USB-C Laptop Car Charger',
  description: 'Charge a compatible USB-C laptop from a vehicle with this 65W adapter. Check your laptop’s USB-C input and vehicle socket before ordering.',
  specs: [
    { label: 'Vehicle input', value: '11–15 V DC, as listed by the seller' },
    { label: 'USB-C output', value: 'Up to 65 W (20 V at 3.25 A)' },
    { label: 'Compatibility', value: 'Confirm that your laptop supports USB-C charging at one of the adapter’s output settings.' },
  ],
}

export const PILOT_PRODUCT_CONTENT = {
  'apple-usb-c-20w-power-adapter-fast-charging-original-charger': {
    title: 'Apple USB-C 20W Power Adapter',
    description: '20W USB-C wall adapter for compatible iPhone and iPad models. Check the plug type and cable requirements before ordering.',
    specs: [
      { label: 'Rated power', value: '20 W' },
      { label: 'Output connector', value: 'USB-C' },
      { label: 'Compatibility', value: 'Use a compatible charging cable for your iPhone or iPad model.' },
    ],
  },
  '65w-usb-type-c-laptop-car-charger-dc-power-supply-adapter-for-macbook-lenovo': laptopCarCharger,
  '65w-usb-type-c-laptop-car-charger-dc-power-supply-adapter-for-macbook-lenovo-2': laptopCarCharger,
  'foldable-laptop-stand-7-levels-abs-portable-tablet-computer-bracket': {
    title: '7-Level Foldable Laptop and Tablet Stand',
    description: 'Raise a compatible laptop or tablet with this foldable stand. Choose from seven height settings and confirm your device fits before ordering.',
    specs: [
      { label: 'Adjustment positions', value: 'Seven' },
      { label: 'Listed height range', value: 'Approximately 50–140 mm' },
      { label: 'Material', value: 'Plastic' },
      { label: 'Included', value: 'Foldable stand and protective stickers' },
    ],
  },
}

export function getPilotProductContent(slug) {
  return Object.hasOwn(PILOT_PRODUCT_CONTENT, slug) ? PILOT_PRODUCT_CONTENT[slug] : undefined
}
