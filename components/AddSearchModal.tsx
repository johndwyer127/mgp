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
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-canvas w-full max-w-md p-8 border border-frame">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-[10px] uppercase tracking-widest text-hi">New Search</h2>
          <button
            onClick={onClose}
            className="text-dim hover:text-mid transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Query */}
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-lo mb-2">
              Search query
            </label>
            <input
              autoFocus
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="e.g. women's polo sweater"
              className="w-full border-b border-rule px-0 py-2 text-sm text-hi placeholder:text-dim focus:outline-none focus:border-hi transition-colors bg-transparent"
            />
          </div>

          {/* Source */}
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-lo mb-3">Source</label>
            <div className="flex gap-2">
              {(['google', 'ebay', 'etsy'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSource(s)}
                  className={`flex-1 py-2 text-[10px] uppercase tracking-widest border transition-colors ${
                    source === s
                      ? 'border-ink bg-ink text-on-ink'
                      : 'border-rule text-lo hover:border-mid hover:text-mid'
                  }`}
                >
                  {s === 'ebay' ? 'eBay' : s === 'etsy' ? 'Etsy' : 'Google'}
                </button>
              ))}
            </div>
          </div>

          {/* Price range */}
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-lo mb-2">
              Price range <span className="normal-case tracking-normal">(optional)</span>
            </label>
            <div className="flex gap-3 items-center">
              <div className="relative flex-1">
                <span className="absolute left-0 top-1/2 -translate-y-1/2 text-dim text-sm">$</span>
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={e => setMinPrice(e.target.value)}
                  placeholder="Min"
                  className="w-full border-b border-rule pl-4 pr-0 py-2 text-sm text-hi placeholder:text-dim focus:outline-none focus:border-hi transition-colors bg-transparent"
                />
              </div>
              <span className="text-dim text-sm">–</span>
              <div className="relative flex-1">
                <span className="absolute left-0 top-1/2 -translate-y-1/2 text-dim text-sm">$</span>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={e => setMaxPrice(e.target.value)}
                  placeholder="Max"
                  className="w-full border-b border-rule pl-4 pr-0 py-2 text-sm text-hi placeholder:text-dim focus:outline-none focus:border-hi transition-colors bg-transparent"
                />
              </div>
            </div>
          </div>

          {/* Condition (eBay only) */}
          {source === 'ebay' && (
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-lo mb-2">
                Condition <span className="normal-case tracking-normal">(optional)</span>
              </label>
              <select
                value={condition}
                onChange={e => setCondition(e.target.value as 'any' | 'new' | 'used')}
                className="w-full border-b border-rule px-0 py-2 text-sm text-hi focus:outline-none focus:border-hi transition-colors bg-transparent appearance-none"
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
              className="flex-1 py-2.5 border border-rule text-[10px] uppercase tracking-widest text-lo hover:border-mid hover:text-mid transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!query.trim()}
              className="flex-1 py-2.5 bg-ink text-[10px] uppercase tracking-widest text-on-ink hover:bg-ink-dark transition-colors disabled:opacity-30 disabled:cursor-not-allowed focus-ring"
            >
              Add Search
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
