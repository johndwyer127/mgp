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

  const body = JSON.stringify({ q: params.q, num: params.limit ?? 10 })
  const headers = { 'X-API-KEY': apiKey, 'Content-Type': 'application/json' }

  let res: Response | undefined
  for (let attempt = 1; attempt <= 3; attempt++) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10_000)
    try {
      res = await fetch('https://google.serper.dev/shopping', {
        method: 'POST',
        headers,
        body,
        signal: controller.signal,
      })
      clearTimeout(timeout)
      if (res.ok || res.status < 500) break
    } catch (err) {
      clearTimeout(timeout)
      if (attempt === 3) throw new Error('Serper request timed out after 3 attempts')
    }
  }

  if (!res || !res.ok) throw new Error(`Serper search failed: ${res?.status ?? 'unknown'}`)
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
