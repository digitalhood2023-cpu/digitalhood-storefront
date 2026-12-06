type PilotProductContent = {
  readonly title: string
  readonly description: string
  readonly specs: readonly { readonly label: string; readonly value: string }[]
}

export const PILOT_PRODUCT_CONTENT: Readonly<Record<string, PilotProductContent>>
export function getPilotProductContent(slug?: string): PilotProductContent | undefined
