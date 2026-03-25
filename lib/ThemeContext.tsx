'use client'

import { createContext, useContext, useEffect, useState } from 'react'

export type Theme = 'classic' | 'blush' | 'sage' | 'dusk' | 'phthalo'

export const THEMES: { id: Theme; label: string; swatch: string }[] = [
  { id: 'classic', label: 'Daylight',   swatch: '#f5f5f5' },
  { id: 'blush',   label: 'Petal',      swatch: '#f2bece' },
  { id: 'sage',    label: 'Meadow',     swatch: '#a8cfb8' },
  { id: 'dusk',    label: 'Twilight',   swatch: '#c0b2e0' },
  { id: 'phthalo', label: 'Midnight',   swatch: '#0f2418' },
]

const ThemeContext = createContext<{
  theme: Theme
  setTheme: (t: Theme) => void
}>({ theme: 'classic', setTheme: () => {} })

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('classic')

  useEffect(() => {
    const saved = localStorage.getItem('mgp-theme') as Theme | null
    const valid = THEMES.find(t => t.id === saved)
    const initial = valid ? saved! : 'classic'
    setThemeState(initial)
    document.documentElement.setAttribute('data-theme', initial)
  }, [])

  function setTheme(t: Theme) {
    setThemeState(t)
    localStorage.setItem('mgp-theme', t)
    document.documentElement.setAttribute('data-theme', t)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
