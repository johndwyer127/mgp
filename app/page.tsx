'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { SearchWidget as SearchWidgetType, WidgetFilters, Product, ProfilesState, SavedSearch } from '@/lib/types'
import { loadWidgets, saveWidgets } from '@/lib/storage'
import SearchWidget from '@/components/SearchWidget'
import AddSearchModal from '@/components/AddSearchModal'
import { useTheme, THEMES } from '@/lib/ThemeContext'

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
  const [hydrated, setHydrated] = useState(false)
  const { theme, setTheme } = useTheme()

  useEffect(() => { setHydrated(true) }, [])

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

  async function handleEdit(id: string, patch: { query: string; source: 'ebay' | 'etsy' | 'google'; filters: import('@/lib/types').WidgetFilters }) {
    if (!profilesState) return
    await fetch(`/api/profiles/${profilesState.activeProfileId}/widgets/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
    setProfilesState(prev => {
      if (!prev) return prev
      return {
        ...prev,
        profiles: prev.profiles.map(p =>
          p.id === prev.activeProfileId
            ? { ...p, searches: p.searches.map(s => s.id === id ? { ...s, ...patch } : s) }
            : p
        ),
      }
    })
    setResultsCache(prev => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    handleRefresh(id)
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

  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)
  const [themeOpen, setThemeOpen] = useState(false)
  const themeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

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
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="bg-canvas border-b border-frame sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
          <h1 className="text-[21px] font-normal uppercase tracking-widest text-hi flex items-center gap-1.5">
            {mounted && profilesState ? (
              <>
                <div ref={profileRef} className="relative">
                  <button
                    onClick={() => setProfileOpen(o => !o)}
                    className="uppercase tracking-widest text-hi border-b border-rule hover:border-hi transition-colors pb-px focus:outline-none"
                  >
                    {profilesState.profiles.find(p => p.id === profilesState.activeProfileId)?.name}
                  </button>
                  {profileOpen && (
                    <div className="absolute top-full left-0 mt-2 bg-canvas border border-frame shadow-sm min-w-[120px] z-20">
                      {profilesState.profiles.map(p => (
                        <button
                          key={p.id}
                          onClick={() => { handleProfileChange(p.id); setProfileOpen(false) }}
                          className={`w-full text-left px-4 py-2.5 text-[10px] uppercase tracking-widest transition-colors ${
                            p.id === profilesState.activeProfileId
                              ? 'text-hi bg-wash'
                              : 'text-mid hover:text-hi hover:bg-wash'
                          }`}
                        >
                          {p.name}
                        </button>
                      ))}
                      <div className="border-t border-frame">
                        <button
                          onClick={() => { handleProfileChange('__new__'); setProfileOpen(false) }}
                          className="w-full text-left px-4 py-2.5 text-[10px] uppercase tracking-widest text-lo hover:text-hi hover:bg-wash transition-colors"
                        >
                          + New Profile
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <span className="text-lo font-light">&rsquo;s</span>
                <span className="font-display text-3xl font-light italic tracking-normal normal-case text-hi">
                  Shopping Dashboard
                </span>
              </>
            ) : (
              <span className="font-display text-3xl font-light italic tracking-normal normal-case text-hi">
                Shopping Dashboard
              </span>
            )}
          </h1>

          <div className="flex items-center gap-4">
            {/* Theme picker dropdown — only after hydration to avoid SSR mismatch */}
            {hydrated && <div ref={themeRef} className="relative">
              <button
                onClick={() => setThemeOpen(o => !o)}
                className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-mid hover:text-hi transition-colors"
                aria-label="Change theme"
              >
                <span
                  className="w-3 h-3 rounded-full border border-rule flex-shrink-0"
                  style={{ backgroundColor: THEMES.find(t => t.id === theme)?.swatch }}
                />
                <span>{THEMES.find(t => t.id === theme)?.label}</span>
                <svg className={`w-2.5 h-2.5 transition-transform duration-200 ${themeOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {themeOpen && (
                <div className="absolute top-full right-0 mt-2 bg-canvas border border-frame shadow-sm min-w-[140px] z-20">
                  {THEMES.map(t => (
                    <button
                      key={t.id}
                      onClick={() => { setTheme(t.id); setThemeOpen(false) }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-[10px] uppercase tracking-widest transition-colors ${
                        t.id === theme
                          ? 'text-hi bg-wash'
                          : 'text-mid hover:text-hi hover:bg-wash'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-rule flex-shrink-0"
                        style={{ backgroundColor: t.swatch }}
                      />
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>}

            <button
              onClick={() => setShowModal(true)}
              className="text-[10px] uppercase tracking-widest text-hi border border-ink px-4 py-2 hover:bg-ink hover:text-on-ink transition-colors focus-ring"
            >
              + Add Search
            </button>
            <button
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' })
                window.location.href = '/login'
              }}
              className="text-[10px] uppercase tracking-widest text-lo hover:text-hi transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {!mounted ? null : widgets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <div className="flex items-center gap-4 mb-10 w-48">
              <div className="flex-1 h-px bg-rule" />
              <div className="w-1 h-1 rounded-full bg-dim" />
              <div className="flex-1 h-px bg-rule" />
            </div>
            <p className="font-display text-4xl font-light italic tracking-normal text-lo mb-4">
              Nothing here yet.
            </p>
            <p className="text-[10px] uppercase tracking-widest text-dim mb-10">
              Track products across Google Shopping, eBay &amp; Etsy
            </p>
            <button onClick={() => setShowModal(true)}
              className="text-[10px] uppercase tracking-widest text-hi border border-ink px-8 py-3 hover:bg-ink hover:text-on-ink transition-colors focus-ring">
              Add your first search
            </button>
            <div className="flex items-center gap-4 mt-10 w-48">
              <div className="flex-1 h-px bg-rule" />
              <div className="w-1 h-1 rounded-full bg-dim" />
              <div className="flex-1 h-px bg-rule" />
            </div>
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
                    onEdit={handleEdit}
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
