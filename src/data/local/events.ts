import type { AppEvent } from '@/domain/types'
import type { EventTracker } from '../ports'
import { readJson, writeJson } from './storage'

const KEY = 'events'
const MAX_EVENTS = 1000

/**
 * Keeps analytics events on this device for now so the call sites are already
 * in place. The Supabase version inserts into the `events` table instead.
 */
export class LocalEventTracker implements EventTracker {
  track(event: Omit<AppEvent, 'createdAt'>): void {
    const all = readJson<AppEvent[]>(KEY, [])
    all.push({ ...event, createdAt: new Date().toISOString() })
    writeJson(KEY, all.slice(-MAX_EVENTS))
  }

  async list(): Promise<AppEvent[]> {
    return readJson<AppEvent[]>(KEY, [])
  }
}
