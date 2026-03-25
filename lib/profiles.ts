import { ProfilesState } from './types'
import { randomUUID } from 'crypto'

const useKV = !!process.env.KV_REST_API_URL

function defaultState(): ProfilesState {
  const id = randomUUID()
  return {
    profiles: [{ id, name: 'Mackenzie', searches: [] }],
    activeProfileId: id,
  }
}

export async function readProfiles(): Promise<ProfilesState> {
  if (useKV) {
    const { kv } = await import('@vercel/kv')
    const data = await kv.get<ProfilesState>('profiles')
    if (!data) {
      const initial = defaultState()
      await kv.set('profiles', initial)
      return initial
    }
    return data
  }

  // Local dev fallback: filesystem
  const fs = await import('fs')
  const path = await import('path')
  const DATA_FILE = path.join(process.cwd(), 'data', 'profiles.json')
  if (!fs.existsSync(DATA_FILE)) {
    const initial = defaultState()
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2))
    return initial
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as ProfilesState
}

export async function writeProfiles(state: ProfilesState): Promise<void> {
  if (useKV) {
    const { kv } = await import('@vercel/kv')
    await kv.set('profiles', state)
    return
  }

  // Local dev fallback: filesystem
  const fs = await import('fs')
  const path = await import('path')
  const DATA_FILE = path.join(process.cwd(), 'data', 'profiles.json')
  fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2))
}
