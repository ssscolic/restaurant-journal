import { LocalEventTracker } from '../local/events'
import { LocalPartnerAccess } from '../local/partners'
import { LocalSessionRepository } from '../local/sessions'
import type { Services } from '../ports'
import { SupabaseAuthService } from './auth'
import { SupabaseCheckInRepository } from './checkins'
import { getSupabaseBrowserClient, supabaseConfig } from './client'
import { SupabaseCoupleRepository } from './couples'
import { SupabaseGuideRepository } from './guides'
import { SupabaseRestaurantRepository } from './restaurants'
import { SupabaseWishlistRepository } from './wishlist'

/**
 * The real backend for everything the signed-in owner does on their own: sign-in (email and password), couple,
 * restaurants, want-to-try list, check-ins and guide settings (protected by row-level security).
 *
 * INTERIM, until the server functions exist (plan phases B3 to B5), these still live on the
 * device and so only work on the device that created them:
 *   - decision sessions (`sessions`) and their analytics events (`events`)
 *   - the partner's personal link (`partners`)
 *   - public access to the guide (see SupabaseGuideRepository)
 */
export function createSupabaseServices(): Services {
  const client = getSupabaseBrowserClient()

  const events = new LocalEventTracker()
  const auth = new SupabaseAuthService(client, supabaseConfig())
  const couples = new SupabaseCoupleRepository(client)
  const restaurants = new SupabaseRestaurantRepository(client)
  const wishlist = new SupabaseWishlistRepository(client)
  const checkIns = new SupabaseCheckInRepository(client, events)
  const guides = new SupabaseGuideRepository({ client, checkIns, restaurants, events })
  const sessions = new LocalSessionRepository({ events })

  // What was loaded for one person must not linger for the next.
  auth.onChange(() => restaurants.reset())

  return {
    auth,
    couples,
    restaurants,
    wishlist,
    partners: new LocalPartnerAccess(couples),
    sessions,
    checkIns,
    guides,
    events,
    // For trying the app out: makes the latest decision look old enough for its check-in to be due.
    devTools: {
      backdateLatestDecision: (coupleId) => sessions.devBackdateLatestDecision(coupleId),
    },
  }
}
