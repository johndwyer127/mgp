'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    })

    setLoading(false)

    if (res.ok) {
      router.push('/')
    } else {
      setError('Incorrect password')
      setPassword('')
    }
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="w-full max-w-xs">
        <div className="flex items-center gap-4 mb-10 justify-center">
          <div className="flex-1 h-px bg-rule" />
          <div className="w-1 h-1 rounded-full bg-dim" />
          <div className="flex-1 h-px bg-rule" />
        </div>

        <h1 className="font-display text-3xl font-light italic tracking-normal text-hi text-center mb-8">
          Shopping Dashboard
        </h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Password"
            autoFocus
            className="w-full bg-canvas border border-frame px-4 py-3 text-[13px] text-hi placeholder:text-dim focus:outline-none focus:border-ink transition-colors"
          />

          {error && (
            <p className="text-[11px] uppercase tracking-widest text-red-500 text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={!password || loading}
            className="text-[10px] uppercase tracking-widest text-hi border border-ink px-4 py-3 hover:bg-ink hover:text-on-ink transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="flex items-center gap-4 mt-10 justify-center">
          <div className="flex-1 h-px bg-rule" />
          <div className="w-1 h-1 rounded-full bg-dim" />
          <div className="flex-1 h-px bg-rule" />
        </div>
      </div>
    </div>
  )
}
