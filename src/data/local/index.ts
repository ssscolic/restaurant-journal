import type { Services } from '../ports'
import { LocalAuthService } from './auth'
import { LocalCheckInRepository } from './checkins'
import { LocalCoupleRepository } from './couples'
import { LocalEventTracker } from './events'
import { LocalGuideRepository } from './guides'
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
  const sessions = new LocalSessionRepository({ events, ...options })
  const checkIns = new LocalCheckInRepository({ events, now: options.now })
  const restaurants = new LocalRestaurantProvider()
  return {
    auth,
    couples,
    restaurants,
    wishlist: new LocalWishlistRepository(),
    partners: new LocalPartnerAccess(couples),
    sessions,
    checkIns,
    guides: new LocalGuideRepository({ checkIns, restaurants, events, now: options.now }),
    events,
    resetDemoData: () => {
      clearAll()
      void auth.signOut()
    },
    devTools: {
      backdateLatestDecision: (coupleId) => sessions.devBackdateLatestDecision(coupleId),
    },
  }
}
