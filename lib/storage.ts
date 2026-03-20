import { SearchWidget } from './types'

const STORAGE_KEY = 'shopping-dashboard-widgets'

export function loadWidgets(): SearchWidget[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveWidgets(widgets: SearchWidget[]): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets))
}

export function addWidget(widget: SearchWidget): SearchWidget[] {
  const widgets = loadWidgets()
  const updated = [...widgets, widget]
  saveWidgets(updated)
  return updated
}

export function updateWidget(id: string, patch: Partial<SearchWidget>): SearchWidget[] {
  const widgets = loadWidgets()
  const updated = widgets.map(w => w.id === id ? { ...w, ...patch } : w)
  saveWidgets(updated)
  return updated
}

export function removeWidget(id: string): SearchWidget[] {
  const widgets = loadWidgets()
  const updated = widgets.filter(w => w.id !== id)
  saveWidgets(updated)
  return updated
}
