import { Link } from 'react-router-dom'
import Header from '@/sections/Header'
import Footer from '@/sections/Footer'
import { getStorefrontFeaturedProducts, getStorefrontInitialPage } from '../../../shared/storefrontInitialPages.js'

export default function SEOContent({ path }: { path: string }) {
  const page = getStorefrontInitialPage(path)
  if (!page) return null
  const featured = getStorefrontFeaturedProducts(path)

  return (
    <div className="flex min-h-[100svh] flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-6 sm:py-10">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap gap-2 text-sm text-slate-600 dark:text-slate-300">
          <Link to="/" className="underline underline-offset-4">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{page.heading}</span>
        </nav>
        <h1 className="font-display text-3xl font-bold sm:text-5xl">{page.heading}</h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600 dark:text-slate-300">{page.description}</p>
        <section className="mt-8" aria-labelledby="browse-category-title">
          <h2 id="browse-category-title" className="font-display text-xl font-semibold">Browse the marketplace</h2>
          <ul className="mt-3 flex flex-wrap gap-3">
            {page.links.map(({ href, label }) => (
              <li key={href}>
                <Link to={href} className="inline-flex h-11 items-center rounded-xl border border-slate-300 px-4 py-2 font-medium hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {featured.length > 0 && (
          <section className="mt-8" aria-labelledby="featured-listings-title">
            <h2 id="featured-listings-title" className="font-display text-xl font-semibold">Explore products</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {featured.map(({ slug, name }) => (
                <li key={slug}>
                  <Link to={`/product/${encodeURIComponent(slug)}`} className="underline underline-offset-4">{name}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
