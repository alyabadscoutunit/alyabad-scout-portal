import React, { useEffect, useMemo, useRef, useState } from 'react'
import { can, roleLabel } from '../lib/constants'
import { unitName } from '../lib/constants'
import { initials, timeAgo } from '../lib/util'
import { useApp, type PageId } from '../state/AppContext'

const NAV: { id: PageId; icon: string; label: string; adminOnly?: boolean }[] = [
  { id: 'overview', icon: '◫', label: 'Overview' },
  { id: 'members', icon: '♙', label: 'Members' },
  { id: 'groupings', icon: '⌘', label: 'Groupings' },
  { id: 'attendance', icon: '✓', label: 'Attendance & Duties' },
  { id: 'ranks', icon: '✦', label: 'Ranks & Badges' },
  { id: 'reports', icon: '▤', label: 'Reports' },
  { id: 'cards', icon: '▣', label: 'Digital Cards' },
  { id: 'certificates', icon: '✮', label: 'E-Certificates' },
  { id: 'badge-registration', icon: '⚑', label: 'Badge Registration' },
  { id: 'activity', icon: '◷', label: 'Activity Log' },
  { id: 'settings', icon: '⚙', label: 'User Access & Settings', adminOnly: true },
]

const CRUMB: Record<PageId, string> = {
  overview: 'Overview',
  members: 'Members',
  'member-profile': 'Member Profile',
  groupings: 'Groupings',
  attendance: 'Attendance & Duties',
  ranks: 'Ranks & Badges',
  reports: 'Reports',
  cards: 'Digital Cards',
  certificates: 'E-Certificates',
  'badge-registration': 'Badge Registration',
  activity: 'Activity Log',
  settings: 'User Access & Settings',
}

const KIND_ICON: Record<string, string> = {
  create: '♙', edit: '✎', delete: '✕', attendance: '✓', rank: '✦', badge: '✦', auth: '⎆', user: '⌘',
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, data, route, navigate, theme, toggleTheme, toastState, signOut, scopeUnit } = useApp()
  const [compact, setCompact] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [globalQuery, setGlobalQuery] = useState('')
  const notifRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [notifOpen])

  const scopeLabel = scopeUnit ? unitName(scopeUnit) : 'All Scout Units'
  // Settings nav is shown only to roles that can manage users (Super Admin).
  const isAdmin = user ? can(user.role, 'manage_users') : false
  const recent = data.activity.slice(0, 3)

  const searchHits = useMemo(() => {
    const q = globalQuery.trim().toLowerCase()
    if (q.length < 2) return []
    return data.members
      .filter((m) => !scopeUnit || m.unitId === scopeUnit)
      .filter((m) =>
        [m.fullName, m.grId, m.fatherName].some((f) => f.toLowerCase().includes(q)),
      )
      .slice(0, 6)
  }, [globalQuery, data.members, scopeUnit])

  return (
    <div className={`app${compact ? ' compact' : ''}`} id="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="crest">A</div>
          <div className="brand-copy">
            <strong>Alyabad Scouts</strong>
            <small>Leadership Portal</small>
          </div>
        </div>
        <div className="unit-card">
          <span>Viewing scope</span>
          <b>
            <i className="unit-dot"></i>
            <span>{scopeLabel}</span>
          </b>
        </div>
        <nav className="nav" aria-label="Main navigation">
          {NAV.filter((n) => !n.adminOnly || isAdmin).map((n) => (
            <button
              key={n.id}
              className={route.page === n.id || (n.id === 'members' && route.page === 'member-profile') ? 'active' : ''}
              onClick={() => navigate(n.id)}
            >
              <i className="ico">{n.icon}</i>
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="collapse" onClick={() => setCompact((c) => !c)}>
            <span>‹   Collapse sidebar</span>
            <b>{compact ? '›' : '‹'}</b>
          </button>
          <button className="collapse" onClick={() => void signOut()}>
            <span>⎋   Sign out</span>
            <b>⎋</b>
          </button>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div className="crumb">
            <small>Leadership portal</small>
            <b>{CRUMB[route.page]}</b>
          </div>
          <div className="search" style={{ position: 'relative' }}>
            <input
              aria-label="Global search"
              placeholder="Search members, GR ID, records..."
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchHits[0]) {
                  navigate('member-profile', searchHits[0].grId)
                  setGlobalQuery('')
                }
                if (e.key === 'Escape') setGlobalQuery('')
              }}
            />
            {searchHits.length > 0 && (
              <div
                className="dropdown open"
                style={{ top: 44, left: 0, right: 'auto', width: '100%' }}
              >
                <h4>Members</h4>
                <ul className="activity">
                  {searchHits.map((m) => (
                    <li
                      key={m.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        navigate('member-profile', m.grId)
                        setGlobalQuery('')
                      }}
                    >
                      <i className="activity-dot">{initials(m.fullName)}</i>
                      <div>
                        <b>{m.fullName}</b>
                        <span>
                          {m.grId} · {unitName(m.unitId)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="top-actions">
            <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle dark mode">
              {theme === 'dark' ? '☼' : '◐'}
            </button>
            <button
              className="icon-btn"
              aria-label="Open notifications"
              onClick={() => setNotifOpen((o) => !o)}
            >
              ♧{recent.length > 0 && <i className="notice"></i>}
            </button>
            <div className="profile">
              <div className="avatar">{initials(user?.fullName ?? '?')}</div>
              <div>
                <b>{user?.fullName}</b>
                <span>{user ? roleLabel(user.role) : ''}</span>
              </div>
            </div>
          </div>
          <div className={`dropdown${notifOpen ? ' open' : ''}`} ref={notifRef}>
            <h4>Notifications</h4>
            <ul className="activity">
              {recent.length === 0 && (
                <li>
                  <div>
                    <b>All caught up</b>
                    <span>No recent activity in your scope</span>
                  </div>
                </li>
              )}
              {recent.map((a) => (
                <li key={a.id}>
                  <i className="activity-dot">{KIND_ICON[a.kind] ?? '◦'}</i>
                  <div>
                    <b>{a.action} — {a.target}</b>
                    <span>
                      {a.details} · {timeAgo(a.timestamp)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </header>
        <div className="content">{children}</div>
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {(
          [
            ['overview', '◫', 'Home'],
            ['members', '♙', 'Members'],
            ['attendance', '✓', 'Attend'],
            ['reports', '▤', 'Reports'],
          ] as [PageId, string, string][]
        ).map(([id, icon, label]) => (
          <button
            key={id}
            className={route.page === id ? 'active' : ''}
            onClick={() => {
              setDrawerOpen(false)
              navigate(id)
            }}
          >
            <b>{icon}</b>
            {label}
          </button>
        ))}
        <button className={drawerOpen ? 'active' : ''} onClick={() => setDrawerOpen((o) => !o)} aria-label="More menu">
          <b>☰</b>
          More
        </button>
      </nav>

      <div
        className={`mobile-drawer-backdrop${drawerOpen ? ' open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />
      <div className={`mobile-drawer${drawerOpen ? ' open' : ''}`} role="dialog" aria-label="All pages menu">
        <div className="drawer-grabber" />
        <div className="drawer-user">
          <div className="avatar">{initials(user?.fullName ?? '?')}</div>
          <div>
            <b>{user?.fullName}</b>
            <span>{user ? roleLabel(user.role) : ''}</span>
          </div>
          <span className="scope-chip">{scopeLabel}</span>
        </div>
        <div className="drawer-grid">
          {NAV.filter((n) => !n.adminOnly || isAdmin).map((n) => (
            <button
              key={n.id}
              className={route.page === n.id || (n.id === 'members' && route.page === 'member-profile') ? 'active' : ''}
              onClick={() => {
                setDrawerOpen(false)
                navigate(n.id)
              }}
            >
              <i>{n.icon}</i>
              {n.label}
            </button>
          ))}
        </div>
        <div className="drawer-actions">
          <button className="button secondary" onClick={toggleTheme}>
            {theme === 'dark' ? '☼ Light mode' : '◐ Dark mode'}
          </button>
          <button className="button danger" onClick={() => void signOut()}>
            ⎋ Sign out
          </button>
        </div>
      </div>

      {toastState && (
        <div key={toastState.key} className={`toast show${toastState.error ? ' error' : ''}`} role="status">
          {toastState.msg}
        </div>
      )}
    </div>
  )
}
