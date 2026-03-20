'use client'

import { useState } from 'react'
import { WidgetFilters } from '@/lib/types'

interface Props {
  onAdd: (query: string, source: 'ebay' | 'etsy' | 'google', filters: WidgetFilters) => void
  onClose: () => void
}

export default function AddSearchModal({ onAdd, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [source, setSource] = useState<'ebay' | 'etsy' | 'google'>('google')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [condition, setCondition] = useState<'any' | 'new' | 'used'>('any')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    const filters: WidgetFilters = {
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      condition,
    }
    onAdd(query.trim(), source, filters)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/20" onClick={onClose} />
      <div className="relative bg-white w-full max-w-md p-8">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-[10px] uppercase tracking-widest text-gray-900">New Search</h2>
          <button
            onClick={onClose}
            className="text-gray-300 hover:text-gray-600 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Query */}
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-gray-400 mb-2">
              Search query
            </label>
            <input
              autoFocus
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="e.g. women's polo sweater"
              className="w-full border-b border-gray-200 px-0 py-2 text-sm text-gray-900 placeholder-gray-300 focus:outline-none focus:border-gray-900 transition-colors bg-transparent"
            />
          </div>

          {/* Source */}
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-gray-400 mb-3">Source</label>
            <div className="flex gap-2">
              {(['google', 'ebay', 'etsy'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSource(s)}
                  className={`flex-1 py-2 text-[10px] uppercase tracking-widest border transition-colors ${
                    source === s
                      ? 'border-gray-900 bg-gray-900 text-white'
                      : 'border-gray-200 text-gray-400 hover:border-gray-400 hover:text-gray-600'
                  }`}
                >
                  {s === 'ebay' ? 'eBay' : s === 'etsy' ? 'Etsy' : 'Google'}
                </button>
              ))}
            </div>
          </div>

          {/* Price range */}
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-gray-400 mb-2">
              Price range <span className="normal-case tracking-normal">(optional)</span>
            </label>
            <div className="flex gap-3 items-center">
              <div className="relative flex-1">
                <span className="absolute left-0 top-1/2 -translate-y-1/2 text-gray-300 text-sm">$</span>
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={e => setMinPrice(e.target.value)}
                  placeholder="Min"
                  className="w-full border-b border-gray-200 pl-4 pr-0 py-2 text-sm text-gray-900 placeholder-gray-300 focus:outline-none focus:border-gray-900 transition-colors bg-transparent"
                />
              </div>
              <span className="text-gray-300 text-sm">–</span>
              <div className="relative flex-1">
                <span className="absolute left-0 top-1/2 -translate-y-1/2 text-gray-300 text-sm">$</span>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={e => setMaxPrice(e.target.value)}
                  placeholder="Max"
                  className="w-full border-b border-gray-200 pl-4 pr-0 py-2 text-sm text-gray-900 placeholder-gray-300 focus:outline-none focus:border-gray-900 transition-colors bg-transparent"
                />
              </div>
            </div>
          </div>

          {/* Condition (eBay only) */}
          {source === 'ebay' && (
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-gray-400 mb-2">
                Condition <span className="normal-case tracking-normal">(optional)</span>
              </label>
              <select
                value={condition}
                onChange={e => setCondition(e.target.value as 'any' | 'new' | 'used')}
                className="w-full border-b border-gray-200 px-0 py-2 text-sm text-gray-900 focus:outline-none focus:border-gray-900 transition-colors bg-transparent appearance-none"
              >
                <option value="any">Any condition</option>
                <option value="new">New</option>
                <option value="used">Used</option>
              </select>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-gray-200 text-[10px] uppercase tracking-widest text-gray-400 hover:border-gray-400 hover:text-gray-600 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!query.trim()}
              className="flex-1 py-2.5 bg-gray-900 text-[10px] uppercase tracking-widest text-white hover:bg-gray-700 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Add Search
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
