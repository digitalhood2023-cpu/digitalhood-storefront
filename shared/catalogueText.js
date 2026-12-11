// Keep supplier import artifacts out of customer-facing text and SEO fields.
// Does not replace upstream editorial review or change the original product record.

const entities = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  '#39': "'", '#039': "'", '#x27': "'", '#34': '"', '#034': '"',
  '#x22': '"', '#38': '&', '#x26': '&',
}

export function stripSupplierMarkers(value) {
  return String(value ?? '')
    .replace(/\[(?:xlmodel|photo)\](?:\s*-\s*\[(?:xlmodel|photo|\d{3,5})\])*/gi, ' ')
    .replace(/\[(?:xlmodel|photo)\]/gi, ' ')
    .replace(/(?:\s*-\s*){2,}/g, ' ')
}

export function cleanCatalogueText(value, maxLength = 10000) {
  const limit = Math.max(0, Math.min(20000, Number.isFinite(maxLength) ? Math.trunc(maxLength) : 10000))
  let result = stripSupplierMarkers(value)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
  // An imported value may contain double-encoded entities. Only decode a
  // small known text-safe set; rendering layers still escape HTML/JSON.
  for (let pass = 0; pass < 2; pass += 1) {
    result = result.replace(/&(?:amp|lt|gt|quot|apos|nbsp|#(?:0*39|x27|0*34|x22|0*38|x26));/gi,
      (match) => entities[match.slice(1, -1).toLowerCase()] ?? match)
  }
  return result.replace(/\s+/g, ' ').trim().slice(0, limit)
}
