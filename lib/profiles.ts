import fs from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import { ProfilesState } from './types'

const DATA_FILE = path.join(process.cwd(), 'data', 'profiles.json')

export function readProfiles(): ProfilesState {
  if (!fs.existsSync(DATA_FILE)) {
    const id = randomUUID()
    const initial: ProfilesState = {
      profiles: [{ id, name: 'Mackenzie', searches: [] }],
      activeProfileId: id,
    }
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2))
    return initial
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as ProfilesState
}

export function writeProfiles(state: ProfilesState): void {
  fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2))
}
