import type { Services } from '../ports'
import { LocalAuthService } from './auth'
import { LocalCoupleRepository } from './couples'
import { LocalEventTracker } from './events'
import { LocalPartnerAccess } from './partners'
import { LocalRestaurantProvider } from './restaurants'
import { clearAll } from './storage'
import { LocalWishlistRepository } from './wishlist'

export function createLocalServices(): Services {
  const auth = new LocalAuthService()
  const couples = new LocalCoupleRepository()
  return {
    auth,
    couples,
    restaurants: new LocalRestaurantProvider(),
    wishlist: new LocalWishlistRepository(),
    partners: new LocalPartnerAccess(couples),
    events: new LocalEventTracker(),
    resetDemoData: () => {
      clearAll()
      void auth.signOut()
    },
  }
}
