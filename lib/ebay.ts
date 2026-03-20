import { Product } from './types'

interface TokenCache {
  token: string
  expiresAt: number
}

let tokenCache: TokenCache | null = null

async function getAccessToken(): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expiresAt - 60_000) {
    return tokenCache.token
  }

  const clientId = process.env.EBAY_CLIENT_ID
  const clientSecret = process.env.EBAY_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new Error('eBay credentials not configured')

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
  const res = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
  })

  if (!res.ok) throw new Error(`eBay auth failed: ${res.status}`)
  const data = await res.json()
  tokenCache = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 }
  return tokenCache.token
}

export interface EbaySearchParams {
  q: string
  minPrice?: number
  maxPrice?: number
  condition?: 'any' | 'new' | 'used'
  limit?: number
}

export async function searchEbay(params: EbaySearchParams): Promise<Product[]> {
  const token = await getAccessToken()

  const filters: string[] = []
  if (params.minPrice != null || params.maxPrice != null) {
    const min = params.minPrice ?? 0
    const max = params.maxPrice ?? 999999
    filters.push(`price:[${min}..${max}],priceCurrency:USD`)
  }
  if (params.condition && params.condition !== 'any') {
    filters.push(`conditions:{${params.condition === 'new' ? 'NEW' : 'USED'}}`)
  }

  const url = new URL('https://api.ebay.com/buy/browse/v1/item_summary/search')
  url.searchParams.set('q', params.q)
  url.searchParams.set('limit', String(params.limit ?? 10))
  if (filters.length) url.searchParams.set('filter', filters.join(','))

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!res.ok) throw new Error(`eBay search failed: ${res.status}`)
  const data = await res.json()

  return (data.itemSummaries ?? []).map((item: Record<string, unknown>) => ({
    id: item.itemId as string,
    title: item.title as string,
    price: parseFloat((item.price as { value: string }).value),
    currency: (item.price as { currency: string }).currency,
    image: ((item.image as { imageUrl: string }) ?? {}).imageUrl ?? '',
    url: item.itemWebUrl as string,
    condition: item.condition as string | undefined,
  }))
}
