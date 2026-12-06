import { Link } from 'react-router-dom'
import { getStorefrontFeaturedProducts, getStorefrontInitialPage } from '../../shared/storefrontInitialPages.js'

export default function StorefrontBrowseLinks({ pathname }: { pathname: string }) {
  const page = getStorefrontInitialPage(pathname)
  if (!page) return null

  const categories = page.path === '/'
    ? page.links.filter(({ href }) => href.startsWith('/category/') || href.endsWith('-zambia'))
    : []
  const products = getStorefrontFeaturedProducts(page.path).map(({ slug, name }) => ({ href: `/product/${encodeURIComponent(slug)}`, label: name }))
  if (!categories.length && !products.length) return null

  const heading = categories.length ? 'Explore the marketplace' : 'Explore products'
  return (
    <section aria-label={heading} className="border-t border-dh-light-gray py-5">
      <h2 className="mb-3 font-display text-lg font-bold text-dh-primary dark:text-white">{heading}</h2>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-dh-primary dark:text-slate-100">
        {[...products, ...categories].map(({ href, label }) => (
          <li key={href}>
            <Link to={href} className="underline underline-offset-4">{label}</Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
