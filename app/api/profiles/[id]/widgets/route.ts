import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { readProfiles, writeProfiles } from '@/lib/profiles'
import { SavedSearch } from '@/lib/types'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()
  const { query, source, filters, id: bodyId, createdAt } = body

  if (!query || !source) return NextResponse.json({ error: 'query and source required' }, { status: 400 })

  const state = await readProfiles()
  const profile = state.profiles.find(p => p.id === id)
  if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

  const search: SavedSearch = {
    id: bodyId ?? randomUUID(),
    query,
    source,
    filters: filters ?? {},
    createdAt: createdAt ?? new Date().toISOString(),
  }
  profile.searches.push(search)
  await writeProfiles(state)
  return NextResponse.json(search)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { searches } = await req.json()

  const state = await readProfiles()
  const profile = state.profiles.find(p => p.id === id)
  if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

  profile.searches = searches
  await writeProfiles(state)
  return NextResponse.json(profile)
}
