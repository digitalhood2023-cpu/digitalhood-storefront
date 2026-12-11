export const MAX_CATALOGUE_PAGE: number
export function readNavigableBrowsePage(value: string | number | null | undefined): number | null
export function readBrowsePage(value: string | number | null | undefined): number | null
export function buildBrowsePageHref(pathname: string, search: string | URLSearchParams, page: number): string
export function getBrowseQuerySeo(pathname: string, search?: string): null | { page: number; noindex: boolean; canonicalPath: string; indexablePage: boolean }
