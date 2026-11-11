import type { Services } from '../ports'
import { LocalAuthService } from './auth'
import { LocalCoupleRepository } from './couples'
import { LocalEventTracker } from './events'
import { LocalPartnerAccess } from './partners'
import { LocalRestaurantProvider } from './restaurants'
import { LocalSessionRepository, type LocalSessionOptions } from './sessions'
import { clearAll } from './storage'
import { LocalWishlistRepository } from './wishlist'

/** `now` and `rng` exist so tests can control time and randomness. */
export function createLocalServices(
  options: Partial<Pick<LocalSessionOptions, 'now' | 'rng'>> = {},
): Services {
  const auth = new LocalAuthService()
  const couples = new LocalCoupleRepository()
  const events = new LocalEventTracker()
  return {
    auth,
    couples,
    restaurants: new LocalRestaurantProvider(),
    wishlist: new LocalWishlistRepository(),
    partners: new LocalPartnerAccess(couples),
    sessions: new LocalSessionRepository({ events, ...options }),
    events,
    resetDemoData: () => {
      clearAll()
      void auth.signOut()
    },
  }
}
