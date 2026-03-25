import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { readProfiles, writeProfiles } from '@/lib/profiles'

export async function GET() {
  const state = await readProfiles()
  return NextResponse.json(state)
}

export async function POST(req: NextRequest) {
  const { name } = await req.json()
  if (!name) return NextResponse.json({ error: 'name required' }, { status: 400 })

  const state = await readProfiles()
  const newProfile = { id: randomUUID(), name, searches: [] }
  state.profiles.push(newProfile)
  if (state.profiles.length === 1) state.activeProfileId = newProfile.id
  await writeProfiles(state)
  return NextResponse.json(newProfile)
}

export async function PATCH(req: NextRequest) {
  const { activeProfileId } = await req.json()
  if (!activeProfileId) return NextResponse.json({ error: 'activeProfileId required' }, { status: 400 })

  const state = await readProfiles()
  if (!state.profiles.find(p => p.id === activeProfileId)) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }
  state.activeProfileId = activeProfileId
  await writeProfiles(state)
  return NextResponse.json(state)
}
