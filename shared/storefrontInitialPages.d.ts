export type StorefrontInitialPage = {
  path: string
  heading: string
  title: string
  description: string
  links: { href: string; label: string }[]
}

export const storefrontCategoryPaths: readonly string[]
export function getStorefrontInitialPage(pathname: string): StorefrontInitialPage | null
export function getStorefrontFeaturedProducts(path: string): { slug: string; name: string }[]
