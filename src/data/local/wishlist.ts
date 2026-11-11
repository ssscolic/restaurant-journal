import type { NewWishlistItem, WishlistItem } from '@/domain/types'
import type { WishlistRepository } from '../ports'
import { newId } from '@/lib/utils'
import { readJson, writeJson } from './storage'

const KEY = 'wishlist'

const MAX_NOTE = 280

export class LocalWishlistRepository implements WishlistRepository {
  private all(): WishlistItem[] {
    return readJson<WishlistItem[]>(KEY, [])
  }

  async list(coupleId: string): Promise<WishlistItem[]> {
    return this.all()
      .filter((i) => i.coupleId === coupleId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async add(input: NewWishlistItem): Promise<WishlistItem> {
    const all = this.all()
    const existing = all.find(
      (i) => i.coupleId === input.coupleId && i.restaurantId === input.restaurantId,
    )
    if (existing) return existing

    const item: WishlistItem = {
      id: newId('wish'),
      coupleId: input.coupleId,
      restaurantId: input.restaurantId,
      note: (input.note ?? '').trim().slice(0, MAX_NOTE),
      sourceUrl: input.sourceUrl ?? null,
      addedBy: input.addedBy,
      createdAt: new Date().toISOString(),
    }
    writeJson(KEY, [...all, item])
    return item
  }

  async updateNote(itemId: string, note: string): Promise<WishlistItem> {
    const all = this.all()
    const current = all.find((i) => i.id === itemId)
    if (!current) throw new Error('Wishlist item not found')
    const next = { ...current, note: note.trim().slice(0, MAX_NOTE) }
    writeJson(
      KEY,
      all.map((i) => (i.id === itemId ? next : i)),
    )
    return next
  }

  async remove(itemId: string): Promise<void> {
    writeJson(
      KEY,
      this.all().filter((i) => i.id !== itemId),
    )
  }
}
