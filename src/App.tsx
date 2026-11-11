import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { PublicOnly, RequireSetup, RequireUser } from '@/components/layout/guards'
import { ServicesProvider } from '@/hooks/services'
import { SessionProvider } from '@/hooks/session'
import Home from '@/pages/Home'
import Onboarding from '@/pages/Onboarding'
import Placeholder from '@/pages/Placeholder'
import Settings from '@/pages/Settings'
import Welcome from '@/pages/Welcome'

export default function App() {
  return (
    <ServicesProvider>
      <SessionProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/welcome" element={<PublicOnly><Welcome /></PublicOnly>} />
            <Route path="/onboarding" element={<RequireUser><Onboarding /></RequireUser>} />
            <Route element={<RequireSetup />}>
              <Route element={<AppShell />}>
                <Route index element={<Home />} />
                <Route path="list" element={<Placeholder section="list" />} />
                <Route path="decide" element={<Placeholder section="decide" />} />
                <Route path="guide" element={<Placeholder section="guide" />} />
                <Route path="settings" element={<Settings />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </ServicesProvider>
  )
}
