import { SEED_VERSION } from './seed.js'

export const STORAGE_KEY = 'nova:v1'

// Bump SEED_VERSION and add a step here when the shape changes.
const migrations = {
  2: (data) => ({ ...data, clock: data.clock ?? { offsetMs: 0 } }),
  // v3 adds automation triggers, costs and a planted duplicate. A saved v2
  // workspace cannot show the new signal, so start again from a fresh seed.
  3: () => null,
}

export function loadWorkspace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const envelope = JSON.parse(raw)
    if (!envelope || typeof envelope.version !== 'number' || !envelope.data) return null
    let { version, data } = envelope
    while (version < SEED_VERSION) {
      const step = migrations[version + 1]
      if (!step) return null
      data = step(data)
      if (!data) return null
      version += 1
    }
    return data
  } catch {
    return null
  }
}

export function saveWorkspace(data) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: SEED_VERSION, savedAt: new Date().toISOString(), data }),
    )
  } catch {
    /* private mode or quota exceeded: keep working in memory */
  }
}

export function clearWorkspace() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}
