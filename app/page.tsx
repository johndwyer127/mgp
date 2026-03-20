'use client'

import { useState, useEffect, useCallback } from 'react'
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { SearchWidget as SearchWidgetType, WidgetFilters, Product, ProfilesState, SavedSearch } from '@/lib/types'
import { loadWidgets, saveWidgets } from '@/lib/storage'
import SearchWidget from '@/components/SearchWidget'
import AddSearchModal from '@/components/AddSearchModal'

async function fetchResults(
  source: 'ebay' | 'etsy' | 'google',
  query: string,
  filters: WidgetFilters
): Promise<Product[]> {
  const params = new URLSearchParams({ q: query })
  if (filters.minPrice != null) params.set('minPrice', String(filters.minPrice))
  if (filters.maxPrice != null) params.set('maxPrice', String(filters.maxPrice))
  if (filters.condition && filters.condition !== 'any') params.set('condition', filters.condition)

  const res = await fetch(`/api/search/${source}?${params}`)
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(err.error || 'Request failed')
  }
  return res.json()
}

export default function Dashboard() {
  const [profilesState, setProfilesState] = useState<ProfilesState | null>(null)
  const [resultsCache, setResultsCache] = useState<Record<string, { results: Product[]; lastFetched: string | null }>>(() => {
    if (typeof window === 'undefined') return {}
    try {
      const raw = localStorage.getItem('shopping-dashboard-results-cache')
      return raw ? JSON.parse(raw) : {}
    } catch {
      return {}
    }
  })
  const [showModal, setShowModal] = useState(false)
  const [mounted, setMounted] = useState(false)

  // Load profiles and run migration on mount
  useEffect(() => {
    async function init() {
      const res = await fetch('/api/profiles')
      const state: ProfilesState = await res.json()

      const activeProfile = state.profiles.find(p => p.id === state.activeProfileId)
      if (activeProfile && activeProfile.searches.length === 0) {
        const stored = loadWidgets()
        if (stored.length > 0) {
          const searches: SavedSearch[] = stored.map(w => ({
            id: w.id,
            query: w.query,
            source: w.source,
            filters: w.filters,
            createdAt: w.createdAt,
          }))
          await fetch(`/api/profiles/${activeProfile.id}/widgets`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ searches }),
          })
          saveWidgets([])
          const refreshed = await fetch('/api/profiles')
          const refreshedState: ProfilesState = await refreshed.json()
          setProfilesState(refreshedState)
          setMounted(true)
          return
        }
      }

      setProfilesState(state)
      setMounted(true)
    }
    init()
  }, [])

  // Persist results cache to localStorage on every update
  useEffect(() => {
    localStorage.setItem('shopping-dashboard-results-cache', JSON.stringify(resultsCache))
  }, [resultsCache])

  const handleRefresh = useCallback(async (id: string) => {
    if (!profilesState) return
    const activeProfile = profilesState.profiles.find(p => p.id === profilesState.activeProfileId)
    const search = activeProfile?.searches.find(s => s.id === id)
    if (!search) return

    const results = await fetchResults(search.source, search.query, search.filters)
    setResultsCache(prev => ({ ...prev, [id]: { results, lastFetched: new Date().toISOString() } }))
  }, [profilesState])

  async function handleAdd(query: string, source: 'ebay' | 'etsy' | 'google', filters: WidgetFilters) {
    if (!profilesState) return
    const res = await fetch(`/api/profiles/${profilesState.activeProfileId}/widgets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, source, filters }),
    })
    const saved: SavedSearch = await res.json()
    setProfilesState(prev => {
      if (!prev) return prev
      return {
        ...prev,
        profiles: prev.profiles.map(p =>
          p.id === prev.activeProfileId ? { ...p, searches: [...p.searches, saved] } : p
        ),
      }
    })
    setShowModal(false)
    handleRefresh(saved.id)
  }

  async function handleUpdateSettings(id: string, settings: { rows: number }) {
    if (!profilesState) return
    await fetch(`/api/profiles/${profilesState.activeProfileId}/widgets/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    })
    setProfilesState(prev => {
      if (!prev) return prev
      return {
        ...prev,
        profiles: prev.profiles.map(p =>
          p.id === prev.activeProfileId
            ? { ...p, searches: p.searches.map(s => s.id === id ? { ...s, ...settings } : s) }
            : p
        ),
      }
    })
  }

  async function handleRemove(id: string) {
    if (!profilesState) return
    await fetch(`/api/profiles/${profilesState.activeProfileId}/widgets/${id}`, { method: 'DELETE' })
    setProfilesState(prev => {
      if (!prev) return prev
      return {
        ...prev,
        profiles: prev.profiles.map(p =>
          p.id === prev.activeProfileId ? { ...p, searches: p.searches.filter(s => s.id !== id) } : p
        ),
      }
    })
    setResultsCache(prev => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  async function handleProfileChange(value: string) {
    if (!profilesState) return
    if (value === '__new__') {
      const name = window.prompt('Profile name:')
      if (!name) return
      const res = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      const newProfile = await res.json()
      setProfilesState(prev => {
        if (!prev) return prev
        return { profiles: [...prev.profiles, newProfile], activeProfileId: newProfile.id }
      })
    } else {
      const res = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activeProfileId: value }),
      })
      const updated: ProfilesState = await res.json()
      setProfilesState(updated)
    }
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id || !profilesState) return

    const activeProfile = profilesState.profiles.find(p => p.id === profilesState.activeProfileId)
    if (!activeProfile) return

    const oldIndex = activeProfile.searches.findIndex(s => s.id === active.id)
    const newIndex = activeProfile.searches.findIndex(s => s.id === over.id)
    const reordered = arrayMove(activeProfile.searches, oldIndex, newIndex)

    setProfilesState(prev => {
      if (!prev) return prev
      return {
        ...prev,
        profiles: prev.profiles.map(p =>
          p.id === prev.activeProfileId ? { ...p, searches: reordered } : p
        ),
      }
    })

    await fetch(`/api/profiles/${profilesState.activeProfileId}/widgets`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ searches: reordered }),
    })
  }

  const activeProfile = profilesState?.profiles.find(p => p.id === profilesState.activeProfileId)
  const widgets: SearchWidgetType[] = activeProfile?.searches.map(s => ({
    ...s,
    results: resultsCache[s.id]?.results ?? [],
    lastFetched: resultsCache[s.id]?.lastFetched ?? null,
  })) ?? []

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-sm font-normal uppercase tracking-widest text-gray-900">Shopping Dashboard</h1>
            {mounted && profilesState && (
              <select
                value={profilesState.activeProfileId}
                onChange={e => handleProfileChange(e.target.value)}
                className="text-[10px] uppercase tracking-widest text-gray-500 border-b border-gray-300 bg-transparent focus:outline-none cursor-pointer"
              >
                {profilesState.profiles.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
                <option value="__new__">+ New Profile</option>
              </select>
            )}
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="text-[10px] uppercase tracking-widest text-gray-900 border border-gray-900 px-4 py-2 hover:bg-gray-900 hover:text-white transition-colors"
          >
            + Add Search
          </button>
        </div>
      </header>

      {/* Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {!mounted ? null : widgets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <p className="text-[10px] uppercase tracking-widest text-gray-400 mb-6">
              Track products from Google Shopping, eBay, or Etsy
            </p>
            <button
              onClick={() => setShowModal(true)}
              className="text-[10px] uppercase tracking-widest text-gray-900 border border-gray-900 px-6 py-3 hover:bg-gray-900 hover:text-white transition-colors"
            >
              + Add your first search
            </button>
          </div>
        ) : (
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <SortableContext items={widgets.map(w => w.id)} strategy={verticalListSortingStrategy}>
              <div className="flex flex-col gap-4">
                {widgets.map(widget => (
                  <SearchWidget
                    key={widget.id}
                    widget={widget}
                    onRefresh={handleRefresh}
                    onRemove={handleRemove}
                    onUpdateSettings={handleUpdateSettings}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </main>

      {showModal && (
        <AddSearchModal onAdd={handleAdd} onClose={() => setShowModal(false)} />
      )}
    </div>
  )
}
