'use client'

import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { SearchWidget as SearchWidgetType, Product } from '@/lib/types'
import ProductCard from './ProductCard'

interface Props {
  widget: SearchWidgetType
  onRefresh: (id: string) => Promise<void>
  onRemove: (id: string) => void
  onUpdateSettings: (id: string, settings: { rows: number }) => Promise<void>
}

const SOURCE_LABELS: Record<string, string> = { ebay: 'eBay', etsy: 'Etsy', google: 'Google Shopping' }

function formatLastFetched(ts: string | null): string {
  if (!ts) return 'Never updated'
  const diff = Date.now() - new Date(ts).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'Just updated'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

export default function SearchWidget({ widget, onRefresh, onRemove, onUpdateSettings }: Props) {
  const [refreshing, setRefreshing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const rows = widget.rows ?? 1

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id })

  async function handleRefresh() {
    setRefreshing(true)
    setError(null)
    try {
      await onRefresh(widget.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh')
    } finally {
      setRefreshing(false)
    }
  }

  async function handleRowsChange(delta: number) {
    const next = Math.max(1, rows + delta)
    if (next === rows) return
    await onUpdateSettings(widget.id, { rows: next })
  }

  const filterSummary = [
    widget.filters.minPrice != null ? `$${widget.filters.minPrice}+` : null,
    widget.filters.maxPrice != null ? `up to $${widget.filters.maxPrice}` : null,
    widget.filters.condition && widget.filters.condition !== 'any' ? widget.filters.condition : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const gridStyle = {
    display: 'grid',
    gridTemplateRows: `repeat(${rows}, auto)`,
    gridAutoFlow: 'column',
    gridAutoColumns: 'max-content',
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className="bg-white border border-gray-100 rounded-sm flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 pt-5 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-normal text-sm text-gray-900 leading-snug tracking-wide truncate">
              {widget.query}
            </h2>
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-[10px] uppercase tracking-widest text-gray-500">
                {SOURCE_LABELS[widget.source]}
              </span>
              {filterSummary && (
                <span className="text-[10px] text-gray-500">{filterSummary}</span>
              )}
              {widget.results.length > 0 && (
                <span className="text-[10px] text-gray-500">{widget.results.length} results</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 mt-0.5">
            {/* Rows control — shown inline when settings open */}
            {showSettings && (
              <div className="flex items-center gap-1">
                <span className="text-[10px] uppercase tracking-widest text-gray-500 mr-1">Rows</span>
                <button
                  onClick={() => handleRowsChange(-1)}
                  disabled={rows <= 1}
                  className="w-5 h-5 flex items-center justify-center text-gray-500 hover:text-gray-900 disabled:opacity-30 transition-colors"
                  aria-label="Decrease rows"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                  </svg>
                </button>
                <span className="text-xs text-gray-600 w-4 text-center">{rows}</span>
                <button
                  onClick={() => handleRowsChange(1)}
                  className="w-5 h-5 flex items-center justify-center text-gray-500 hover:text-gray-900 transition-colors"
                  aria-label="Increase rows"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            )}
            {/* Drag handle */}
            <button
              {...attributes}
              {...listeners}
              className="text-gray-400 hover:text-gray-600 transition-colors cursor-grab active:cursor-grabbing"
              aria-label="Drag to reorder"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <circle cx="9" cy="5" r="1.5" /><circle cx="15" cy="5" r="1.5" />
                <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="19" r="1.5" /><circle cx="15" cy="19" r="1.5" />
              </svg>
            </button>
            {/* Settings button */}
            <button
              onClick={() => { setShowSettings(s => !s); setConfirmDelete(false) }}
              className="text-gray-400 hover:text-gray-700 transition-colors"
              aria-label="Widget settings"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
            </button>
            {/* Remove button */}
            <button
              onClick={() => { setConfirmDelete(true); setShowSettings(false) }}
              className="text-gray-400 hover:text-gray-700 transition-colors"
              aria-label="Remove widget"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Confirm delete */}
      {confirmDelete && (
        <div className="px-4 py-3 border-t border-b border-gray-100 flex items-center justify-between gap-3">
          <p className="text-xs text-gray-600">Remove this widget?</p>
          <div className="flex gap-2">
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-xs text-gray-500 hover:text-gray-800"
            >
              Cancel
            </button>
            <button
              onClick={() => onRemove(widget.id)}
              className="text-xs text-gray-700 hover:text-gray-900"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      {error ? (
        <div className="flex items-center justify-center p-6 text-center">
          <div>
            <p className="text-sm text-red-500 mb-3">{error}</p>
            <button onClick={handleRefresh} className="text-xs text-gray-500 hover:text-gray-900">
              Try again
            </button>
          </div>
        </div>
      ) : refreshing ? (
        <div className="overflow-x-auto px-4 py-3">
          <div style={gridStyle} className="gap-4">
            {Array.from({ length: 6 * rows }).map((_, i) => (
              <div key={i} className="w-44 flex-shrink-0 rounded-sm overflow-hidden animate-pulse bg-gray-100">
                <div className="w-full aspect-[2/3]" />
                <div className="px-3 pt-3 pb-4 space-y-2">
                  <div className="h-2.5 bg-gray-200 rounded w-full" />
                  <div className="h-2.5 bg-gray-200 rounded w-2/3" />
                  <div className="h-2 bg-gray-200 rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : widget.results.length === 0 ? (
        <div className="flex items-center justify-center p-6 text-center text-sm text-gray-500">
          <div>
            No results yet.{' '}
            <button onClick={handleRefresh} className="text-gray-600 hover:text-gray-900">
              Fetch now
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto px-4 py-3">
          <div style={gridStyle} className="gap-4">
            {widget.results.map((product: Product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-3 flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-widest text-gray-500">{formatLastFetched(widget.lastFetched)}</span>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-900 transition-colors disabled:opacity-40"
        >
          <svg
            className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Refresh
        </button>
      </div>
    </div>
  )
}
