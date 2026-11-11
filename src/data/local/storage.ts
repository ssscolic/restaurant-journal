import { brand } from '@/config/brand'

const prefix = `${brand.storageKey}:`

/** In-memory fallback for private windows or blocked storage. */
const memory = new Map<string, string>()

function backend(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try {
    const probe = `${prefix}__probe`
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return window.localStorage
  } catch {
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
    }
  }
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = backend().getItem(prefix + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    backend().setItem(prefix + key, JSON.stringify(value))
  } catch {
    /* storage full or unavailable: the app keeps working for this session */
  }
}

export function removeKey(key: string): void {
  try {
    backend().removeItem(prefix + key)
  } catch {
    /* ignore */
  }
}

export function clearAll(): void {
  try {
    const store = window.localStorage
    for (const key of Object.keys(store)) {
      if (key.startsWith(prefix)) store.removeItem(key)
    }
  } catch {
    memory.clear()
  }
}
