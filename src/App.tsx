import React from 'react'
import { Shell } from './components/Shell'
import { can } from './lib/constants'
import { ActivityLogPage } from './pages/ActivityLog'
import { AttendancePage } from './pages/Attendance'
import { LoginPage, PendingPage } from './pages/Auth'
import { BadgeRegistrationPage } from './pages/BadgeRegistration'
import { CardsPage } from './pages/Cards'
import { CertificatesPage } from './pages/Certificates'
import { GroupingsPage } from './pages/Groupings'
import { MemberProfilePage } from './pages/MemberProfile'
import { MembersPage } from './pages/Members'
import { OverviewPage } from './pages/Overview'
import { RanksPage } from './pages/Ranks'
import { ReportsPage } from './pages/Reports'
import { SettingsPage } from './pages/Settings'
import { AppProvider, useApp } from './state/AppContext'

function Router() {
  const { booting, user, route, toastState } = useApp()

  if (booting) {
    return (
      <div className="skeleton-screen">
        <div className="crest" style={{ width: 46, height: 46, fontSize: 22 }}>A</div>
        Loading the leadership portal…
      </div>
    )
  }

  if (!user) {
    return (
      <>
        <LoginPage />
        {toastState && (
          <div key={toastState.key} className={`toast show${toastState.error ? ' error' : ''}`} role="status">
            {toastState.msg}
          </div>
        )}
      </>
    )
  }

  if (user.role === 'pending' || user.status === 'pending') return <PendingPage />

  // Settings is gated on user management — Super Admin ONLY. The new Admin
  // role has org-wide operational access but must never reach this route,
  // even via a manually entered URL (spec §1).
  const canManageUsers = can(user.role, 'manage_users')

  const page = (() => {
    switch (route.page) {
      case 'members':
        return <MembersPage />
      case 'member-profile':
        return <MemberProfilePage />
      case 'groupings':
        return <GroupingsPage />
      case 'attendance':
        return <AttendancePage />
      case 'ranks':
        return <RanksPage />
      case 'reports':
        return <ReportsPage />
      case 'cards':
        return <CardsPage />
      case 'certificates':
        return <CertificatesPage />
      case 'badge-registration':
        return <BadgeRegistrationPage />
      case 'activity':
        return <ActivityLogPage />
      case 'settings':
        return canManageUsers ? <SettingsPage /> : <OverviewPage />
      default:
        return <OverviewPage />
    }
  })()

  return <Shell>{page}</Shell>
}

export default function App() {
  return (
    <AppProvider>
      <Router />
    </AppProvider>
  )
}
