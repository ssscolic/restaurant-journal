import type { NewWishlistItem, WishlistItem } from '@/domain/types'
import { BackendError, unwrap } from '../errors'
import type { WishlistRepository } from '../ports'
import type { Client } from './client'
import { toWishlistItem } from './mappers'

const MAX_NOTE = 280

export class SupabaseWishlistRepository implements WishlistRepository {
  private client: Client

  constructor(client: Client) {
    this.client = client
  }

  async list(coupleId: string): Promise<WishlistItem[]> {
    const rows = unwrap(
      await this.client
        .from('wishlist_items')
        .select('*')
        .eq('couple_id', coupleId)
        .order('created_at', { ascending: false }),
    )
    return rows.map(toWishlistItem)
  }

  /** Adding a place that is already on the list returns the existing entry. */
  async add(input: NewWishlistItem): Promise<WishlistItem> {
    const { data, error } = await this.client
      .from('wishlist_items')
      .insert({
        couple_id: input.coupleId,
        restaurant_id: input.restaurantId,
        note: (input.note ?? '').trim().slice(0, MAX_NOTE),
        source_url: input.sourceUrl ?? null,
        added_by: input.addedBy,
      })
      .select('*')
      .single()

    if (error?.code === '23505') {
      const existing = unwrap(
        await this.client
          .from('wishlist_items')
          .select('*')
          .eq('couple_id', input.coupleId)
          .eq('restaurant_id', input.restaurantId)
          .single(),
      )
      return toWishlistItem(existing)
    }
    if (error) throw new BackendError(error.message, error.code)
    return toWishlistItem(data)
  }

  async updateNote(itemId: string, note: string): Promise<WishlistItem> {
    const row = unwrap(
      await this.client
        .from('wishlist_items')
        .update({ note: note.trim().slice(0, MAX_NOTE) })
        .eq('id', itemId)
        .select('*')
        .single(),
    )
    return toWishlistItem(row)
  }

  async remove(itemId: string): Promise<void> {
    const { error } = await this.client.from('wishlist_items').delete().eq('id', itemId)
    if (error) throw new BackendError(error.message, error.code)
  }
}
