import { useCallback, useEffect, useState } from 'react'
import type { Restaurant, WishlistItem } from '@/domain/types'
import { useServices } from '@/hooks/services'

export interface WishlistEntry {
  item: WishlistItem
  restaurant: Restaurant
}

/** The couple's list joined with restaurant details. `entries` is null while loading. */
export function useWishlist(coupleId: string) {
  const { wishlist, restaurants } = useServices()
  const [entries, setEntries] = useState<WishlistEntry[] | null>(null)

  const reload = useCallback(async () => {
    const items = await wishlist.list(coupleId)
    const found = await Promise.all(items.map((i) => restaurants.getById(i.restaurantId)))
    setEntries(items.flatMap((item, idx) => (found[idx] ? [{ item, restaurant: found[idx] }] : [])))
  }, [wishlist, restaurants, coupleId])

  useEffect(() => {
    void reload()
  }, [reload])

  return { entries, reload }
}
