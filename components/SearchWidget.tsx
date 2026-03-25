'use client'

import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { SearchWidget as SearchWidgetType, Product, WidgetFilters } from '@/lib/types'
import ProductCard from './ProductCard'

interface Props {
  widget: SearchWidgetType
  onRefresh: (id: string) => Promise<void>
  onRemove: (id: string) => void
  onUpdateSettings: (id: string, settings: { rows: number }) => Promise<void>
  onEdit: (id: string, patch: { query: string; source: 'ebay' | 'etsy' | 'google'; filters: WidgetFilters }) => Promise<void>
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

export default function SearchWidget({ widget, onRefresh, onRemove, onUpdateSettings, onEdit }: Props) {
  const [refreshing, setRefreshing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [editQuery, setEditQuery] = useState('')
  const [editSource, setEditSource] = useState<'ebay' | 'etsy' | 'google'>('google')
  const [editMinPrice, setEditMinPrice] = useState('')
  const [editMaxPrice, setEditMaxPrice] = useState('')
  const [editCondition, setEditCondition] = useState<'any' | 'new' | 'used'>('any')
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

  function openEdit() {
    setEditQuery(widget.query)
    setEditSource(widget.source)
    setEditMinPrice(widget.filters.minPrice != null ? String(widget.filters.minPrice) : '')
    setEditMaxPrice(widget.filters.maxPrice != null ? String(widget.filters.maxPrice) : '')
    setEditCondition(widget.filters.condition ?? 'any')
    setShowEdit(true)
    setConfirmDelete(false)
  }

  async function handleSaveEdit() {
    const patch = {
      query: editQuery.trim(),
      source: editSource,
      filters: {
        minPrice: editMinPrice ? Number(editMinPrice) : undefined,
        maxPrice: editMaxPrice ? Number(editMaxPrice) : undefined,
        condition: editCondition,
      },
    }
    if (rows !== (widget.rows ?? 1)) {
      await onUpdateSettings(widget.id, { rows })
    }
    await onEdit(widget.id, patch)
    setShowEdit(false)
  }

  const { minPrice, maxPrice, condition } = widget.filters
  const priceRange = minPrice != null && maxPrice != null
    ? `$${minPrice}–$${maxPrice}`
    : minPrice != null
    ? `$${minPrice}+`
    : maxPrice != null
    ? `under $${maxPrice}`
    : null

  const filterSummary = [
    priceRange,
    condition && condition !== 'any' ? condition : null,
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
      className="bg-canvas border border-frame rounded-sm flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 pt-5 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-normal text-base text-hi leading-snug tracking-wide truncate">
              {widget.query}
            </h2>
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-[10px] uppercase tracking-widest text-mid">
                {SOURCE_LABELS[widget.source]}
              </span>
              {filterSummary && (
                <span className="text-[10px] text-mid">{filterSummary}</span>
              )}
              {widget.results.length > 0 && (
                <span className="text-[10px] text-mid">{widget.results.length} results</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 mt-0.5">
            {/* Drag handle */}
            <button
              {...attributes}
              {...listeners}
              className="text-lo hover:text-mid transition-colors cursor-grab active:cursor-grabbing"
              aria-label="Drag to reorder"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <circle cx="9" cy="5" r="1.5" /><circle cx="15" cy="5" r="1.5" />
                <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="19" r="1.5" /><circle cx="15" cy="19" r="1.5" />
              </svg>
            </button>
            {/* Edit button */}
            <button
              onClick={() => showEdit ? setShowEdit(false) : openEdit()}
              className="text-lo hover:text-hi transition-colors"
              aria-label="Edit widget"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            {/* Remove button */}
            <button
              onClick={() => { setConfirmDelete(true); setShowEdit(false) }}
              className="text-lo hover:text-hi transition-colors"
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
        <div className="px-4 py-3 border-t border-b border-frame flex items-center justify-between gap-3">
          <p className="text-xs text-mid">Remove this widget?</p>
          <div className="flex gap-2">
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-xs text-mid hover:text-hi"
            >
              Cancel
            </button>
            <button
              onClick={() => onRemove(widget.id)}
              className="text-xs text-hi hover:text-hi"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {/* Edit panel */}
      {showEdit && (
        <div className="px-4 py-4 border-t border-frame flex justify-end">
          <div className="w-full max-w-xs space-y-3">
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-lo mb-1.5">Query</label>
              <input
                autoFocus
                type="text"
                value={editQuery}
                onChange={e => setEditQuery(e.target.value)}
                className="w-full border-b border-rule px-0 py-1.5 text-sm text-hi focus:outline-none focus:border-hi transition-colors bg-transparent"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-lo mb-1.5">Source</label>
              <div className="flex gap-1.5">
                {(['google', 'ebay', 'etsy'] as const).map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setEditSource(s)}
                    className={`flex-1 py-1.5 text-[10px] uppercase tracking-widest border transition-colors ${
                      editSource === s
                        ? 'border-ink bg-ink text-on-ink'
                        : 'border-rule text-lo hover:border-mid hover:text-mid'
                    }`}
                  >
                    {s === 'ebay' ? 'eBay' : s === 'etsy' ? 'Etsy' : 'Google'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-[10px] uppercase tracking-widest text-lo mb-1.5">Min price</label>
                <div className="flex items-baseline border-b border-rule gap-0.5">
                  <span className="text-dim text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    value={editMinPrice}
                    onChange={e => setEditMinPrice(e.target.value)}
                    placeholder="0"
                    className="flex-1 py-1.5 text-sm text-hi placeholder:text-dim focus:outline-none bg-transparent min-w-0"
                  />
                </div>
              </div>
              <div className="flex-1">
                <label className="block text-[10px] uppercase tracking-widest text-lo mb-1.5">Max price</label>
                <div className="flex items-baseline border-b border-rule gap-0.5">
                  <span className="text-dim text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    value={editMaxPrice}
                    onChange={e => setEditMaxPrice(e.target.value)}
                    placeholder="any"
                    className="flex-1 py-1.5 text-sm text-hi placeholder:text-dim focus:outline-none bg-transparent min-w-0"
                  />
                </div>
              </div>
            </div>
            {editSource === 'ebay' && (
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-lo mb-1.5">Condition</label>
                <select
                  value={editCondition}
                  onChange={e => setEditCondition(e.target.value as 'any' | 'new' | 'used')}
                  className="w-full border-b border-rule px-0 py-1.5 text-sm text-hi focus:outline-none focus:border-hi transition-colors bg-transparent appearance-none"
                >
                  <option value="any">Any</option>
                  <option value="new">New</option>
                  <option value="used">Used</option>
                </select>
              </div>
            )}
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-lo mb-1.5">Rows</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRowsChange(-1)}
                  disabled={rows <= 1}
                  className="w-6 h-6 flex items-center justify-center border border-rule text-mid hover:border-mid hover:text-hi disabled:opacity-30 transition-colors"
                  aria-label="Decrease rows"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                  </svg>
                </button>
                <span className="text-sm text-hi w-4 text-center">{rows}</span>
                <button
                  type="button"
                  onClick={() => handleRowsChange(1)}
                  className="w-6 h-6 flex items-center justify-center border border-rule text-mid hover:border-mid hover:text-hi transition-colors"
                  aria-label="Increase rows"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setShowEdit(false)}
                className="flex-1 py-2 border border-rule text-[10px] uppercase tracking-widest text-lo hover:border-mid hover:text-mid transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={!editQuery.trim()}
                className="flex-1 py-2 bg-ink text-[10px] uppercase tracking-widest text-on-ink hover:bg-ink-dark transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {error ? (
        <div className="flex items-center justify-center p-6 text-center">
          <div>
            <p className="text-sm text-error mb-3">{error}</p>
            <button onClick={handleRefresh} className="text-xs text-mid hover:text-hi">
              Try again
            </button>
          </div>
        </div>
      ) : refreshing ? (
        <div className="overflow-x-auto product-scroll px-4 py-3">
          <div style={gridStyle} className="gap-4">
            {Array.from({ length: 6 * rows }).map((_, i) => (
              <div key={i} className="w-52 flex-shrink-0 overflow-hidden animate-pulse bg-skel">
                <div className="w-full aspect-[2/3]" />
                <div className="pt-3 pb-4 space-y-2">
                  <div className="h-3 bg-skel-hi rounded-sm w-1/3" />
                  <div className="h-2 bg-skel-hi rounded-sm w-full" />
                  <div className="h-2 bg-skel-hi rounded-sm w-3/4" />
                  <div className="h-1.5 bg-skel-hi rounded-sm w-1/4" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : widget.results.length === 0 ? (
        <div className="flex items-center justify-center p-6 text-center text-sm text-mid">
          <div>
            No results yet.{' '}
            <button onClick={handleRefresh} className="text-mid hover:text-hi">
              Fetch now
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto product-scroll px-4 py-3">
          <div style={gridStyle} className="gap-4">
            {widget.results.map((product: Product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-3 flex items-center justify-end gap-3">
        <span className="text-[10px] uppercase tracking-widest text-mid">{formatLastFetched(widget.lastFetched)}</span>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-1 text-xs text-mid hover:text-hi transition-colors disabled:opacity-40 focus-ring"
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
