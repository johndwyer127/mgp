import { NextRequest, NextResponse } from 'next/server'
import { readProfiles, writeProfiles } from '@/lib/profiles'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; widgetId: string }> }) {
  const { id, widgetId } = await params
  const patch = await req.json()

  const state = await readProfiles()
  const profile = state.profiles.find(p => p.id === id)
  if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

  const search = profile.searches.find(s => s.id === widgetId)
  if (!search) return NextResponse.json({ error: 'Widget not found' }, { status: 404 })

  Object.assign(search, patch)
  await writeProfiles(state)
  return NextResponse.json(search)
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; widgetId: string }> }) {
  const { id, widgetId } = await params

  const state = await readProfiles()
  const profile = state.profiles.find(p => p.id === id)
  if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

  profile.searches = profile.searches.filter(s => s.id !== widgetId)
  await writeProfiles(state)
  return NextResponse.json(profile)
}
