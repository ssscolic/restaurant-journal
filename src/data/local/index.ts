import type { Services } from '../ports'
import { LocalAuthService } from './auth'
import { LocalCoupleRepository } from './couples'
import { LocalEventTracker } from './events'
import { LocalRestaurantProvider } from './restaurants'
import { clearAll } from './storage'

export function createLocalServices(): Services {
  const auth = new LocalAuthService()
  return {
    auth,
    couples: new LocalCoupleRepository(),
    restaurants: new LocalRestaurantProvider(),
    events: new LocalEventTracker(),
    resetDemoData: () => {
      clearAll()
      void auth.signOut()
    },
  }
}
