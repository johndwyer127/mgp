import { Product } from './types'

export interface EtsySearchParams {
  q: string
  minPrice?: number
  maxPrice?: number
  limit?: number
}

export async function searchEtsy(params: EtsySearchParams): Promise<Product[]> {
  const apiKey = process.env.ETSY_API_KEY
  if (!apiKey) throw new Error('Etsy API key not configured')

  const url = new URL('https://openapi.etsy.com/v3/application/listings/active')
  url.searchParams.set('keywords', params.q)
  url.searchParams.set('limit', String(params.limit ?? 10))
  if (params.minPrice != null) url.searchParams.set('min_price', String(params.minPrice))
  if (params.maxPrice != null) url.searchParams.set('max_price', String(params.maxPrice))
  url.searchParams.set('includes[]', 'Images')

  const res = await fetch(url.toString(), {
    headers: { 'x-api-key': apiKey },
  })

  if (!res.ok) throw new Error(`Etsy search failed: ${res.status}`)
  const data = await res.json()

  return (data.results ?? []).map((item: Record<string, unknown>) => {
    const price = item.price as { amount: number; divisor: number; currency_code: string }
    const images = item.images as Array<{ url_570xN: string }> | undefined
    return {
      id: String(item.listing_id),
      title: item.title as string,
      price: price.amount / price.divisor,
      currency: price.currency_code,
      image: images?.[0]?.url_570xN ?? '',
      url: item.url as string,
    }
  })
}
