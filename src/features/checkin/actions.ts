import type { CheckIn, CheckInPatch, NewCheckIn } from '@/domain/types'
import type { Services } from '@/data/ports'

type Deps = Pick<Services, 'checkIns' | 'wishlist'>

/** A place you've been to is no longer one you "want to try". */
async function takeOffWantToTry(deps: Deps, checkIn: CheckIn): Promise<boolean> {
  if (checkIn.verdict === null) return false
  const items = await deps.wishlist.list(checkIn.coupleId)
  const item = items.find((i) => i.restaurantId === checkIn.restaurantId)
  if (!item) return false
  await deps.wishlist.remove(item.id)
  return true
}

/**
 * Saves the couple's answer for a meal. If they went, the place comes off the
 * want-to-try list and the result says so, so the screen can tell them.
 */
export async function recordCheckIn(
  deps: Deps,
  input: NewCheckIn,
): Promise<{ checkIn: CheckIn; removedFromList: boolean }> {
  const checkIn = await deps.checkIns.create(input)
  return { checkIn, removedFromList: await takeOffWantToTry(deps, checkIn) }
}

/** Edits an existing check-in (answer, notes, amount, occasions). */
export async function changeCheckIn(
  deps: Deps,
  checkIn: CheckIn,
  patch: CheckInPatch,
): Promise<{ checkIn: CheckIn; removedFromList: boolean }> {
  const next = await deps.checkIns.update(checkIn.id, patch)
  // Answering a meal that had been skipped counts as having gone.
  const removedFromList = checkIn.verdict === null ? await takeOffWantToTry(deps, next) : false
  return { checkIn: next, removedFromList }
}
