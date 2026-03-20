import { Product } from './types'

export interface GoogleSearchParams {
  q: string
  minPrice?: number
  maxPrice?: number
  limit?: number
}

export async function searchGoogle(params: GoogleSearchParams): Promise<Product[]> {
  const apiKey = process.env.SERPER_API_KEY
  if (!apiKey) throw new Error('Serper API key not configured')

  const res = await fetch('https://google.serper.dev/shopping', {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: params.q, num: params.limit ?? 10 }),
  })

  if (!res.ok) throw new Error(`Serper search failed: ${res.status}`)
  const data = await res.json()

  let results: Product[] = (data.shopping ?? []).map(
    (item: Record<string, unknown>, i: number) => ({
      id: String(i),
      title: item.title as string,
      price: parseFloat(String(item.price ?? '0').replace(/[^0-9.]/g, '')),
      currency: 'USD',
      image: (item.imageUrl ?? item.thumbnailUrl ?? '') as string,
      url: (item.link ?? item.productLink ?? '') as string,
    })
  )

  if (params.minPrice != null) results = results.filter(p => p.price >= params.minPrice!)
  if (params.maxPrice != null) results = results.filter(p => p.price <= params.maxPrice!)

  return results
}
