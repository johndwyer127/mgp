export interface Product {
  id: string
  title: string
  price: number
  currency: string
  image: string
  url: string
  condition?: string
}

export interface WidgetFilters {
  minPrice?: number
  maxPrice?: number
  condition?: 'any' | 'new' | 'used'
}

export interface SearchWidget {
  id: string
  query: string
  source: 'ebay' | 'etsy' | 'google'
  filters: WidgetFilters
  results: Product[]
  lastFetched: string | null
  createdAt: string
  rows?: number
}

export interface SavedSearch {
  id: string
  query: string
  source: 'ebay' | 'etsy' | 'google'
  filters: WidgetFilters
  createdAt: string
  rows?: number
}

export interface Profile {
  id: string
  name: string
  searches: SavedSearch[]
}

export interface ProfilesState {
  profiles: Profile[]
  activeProfileId: string
}
