import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { OfflineBanner } from '@/components/layout/OfflineBanner'
import { RouteAnnouncer } from '@/components/layout/RouteAnnouncer'
import { PublicOnly, RequireSetup, RequireUser } from '@/components/layout/guards'
import MetricsPage from '@/features/admin/MetricsPage'
import CheckInPage from '@/features/checkin/CheckInPage'
import LogPage from '@/features/checkin/LogPage'
import DecideSetup from '@/features/decide/DecideSetup'
import PartnerDecide from '@/features/decide/PartnerDecide'
import SessionScreen from '@/features/decide/SessionScreen'
import AddPlacePage from '@/features/list/AddPlacePage'
import GuidePage from '@/features/guide/GuidePage'
import PublicGuidePage from '@/features/guide/PublicGuidePage'
import { OwnerScope } from '@/features/list/OwnerScope'
import WishlistPage from '@/features/list/WishlistPage'
import { PartnerGate } from '@/features/partner/PartnerGate'
import { ServicesProvider } from '@/hooks/services'
import { SessionProvider } from '@/hooks/session'
import Home from '@/pages/Home'
import Onboarding from '@/pages/Onboarding'
import ResetPassword from '@/pages/ResetPassword'
import Settings from '@/pages/Settings'
import Welcome from '@/pages/Welcome'

export default function App() {
  return (
    <ServicesProvider>
      <SessionProvider>
        <OfflineBanner />
        <BrowserRouter>
          <RouteAnnouncer />
          <Routes>
            <Route path="/welcome" element={<PublicOnly><Welcome /></PublicOnly>} />
            <Route path="/onboarding" element={<RequireUser><Onboarding /></RequireUser>} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* The shareable guide: public, read-only, no account. */}
            <Route path="/g/:slug" element={<PublicGuidePage />} />

            {/* Partner: no account, just a personal link. */}
            <Route path="/p/:token" element={<PartnerGate />}>
              <Route index element={<WishlistPage />} />
              <Route path="add" element={<AddPlacePage />} />
              <Route path="decide" element={<PartnerDecide />} />
              <Route path="decide/:sessionId" element={<SessionScreen />} />
              <Route path="checkin/:sessionId" element={<CheckInPage />} />
            </Route>

            <Route element={<RequireSetup />}>
              <Route element={<OwnerScope />}>
                <Route element={<AppShell />}>
                  <Route index element={<Home />} />
                  <Route path="list" element={<WishlistPage />} />
                  <Route path="list/add" element={<AddPlacePage />} />
                  <Route path="decide" element={<DecideSetup />} />
                  <Route path="decide/:sessionId" element={<SessionScreen />} />
                  <Route path="checkin/:sessionId" element={<CheckInPage />} />
                  <Route path="log" element={<LogPage />} />
                  <Route path="guide" element={<GuidePage />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="admin/metrics" element={<MetricsPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </ServicesProvider>
  )
}
