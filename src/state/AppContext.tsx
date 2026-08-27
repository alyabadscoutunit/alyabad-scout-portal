import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { authApi, backendMode, dataProvider } from '../data'
import { buildDemoData } from '../data/demoData'
import { roleUnit, unitName } from '../lib/constants'
import type {
  ActivityEntry,
  ActivityKind,
  AttendanceRecord,
  BadgeAward,
  CustomBadge,
  DutySession,
  Grouping,
  Member,
  PortalData,
  RankEntry,
  UnitId,
  UserProfile,
} from '../lib/types'
import { uid } from '../lib/util'

/* ------------------------- navigation (hash router) ------------------------- */

export type PageId =
  | 'overview'
  | 'members'
  | 'member-profile'
  | 'groupings'
  | 'attendance'
  | 'ranks'
  | 'reports'
  | 'cards'
  | 'activity'
  | 'settings'

export interface Route {
  page: PageId
  param?: string
}

function parseHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, '')
  const [seg, param] = h.split('/')
  if (seg === 'members' && param) return { page: 'member-profile', param }
  const pages: PageId[] = [
    'overview', 'members', 'groupings', 'attendance', 'ranks', 'reports', 'cards', 'activity', 'settings',
  ]
  return { page: pages.includes(seg as PageId) ? (seg as PageId) : 'overview' }
}

/* ------------------------------- context type ------------------------------- */

interface ToastState {
  msg: string
  error: boolean
  key: number
}

interface AppState {
  backendMode: 'demo' | 'supabase'
  booting: boolean
  user: UserProfile | null
  data: PortalData
  loading: boolean
  route: Route
  theme: 'light' | 'dark'
  scopeUnit: UnitId | null // unit the signed-in user is locked to (null = all)

  navigate: (page: PageId, param?: string) => void
  toggleTheme: () => void
  toast: (msg: string, error?: boolean) => void
  toastState: ToastState | null

  signInPassword: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>

  createMember: (m: Member) => Promise<Member>
  updateMember: (m: Member, detail?: string) => Promise<void>
  deleteMember: (m: Member) => Promise<void>
  saveGrouping: (g: Grouping, isNew: boolean) => Promise<void>
  deleteGrouping: (g: Grouping) => Promise<void>
  saveSession: (s: DutySession, isNew: boolean) => Promise<void>
  deleteSession: (s: DutySession) => Promise<void>
  saveAttendance: (s: DutySession, records: AttendanceRecord[], submit: boolean) => Promise<void>
  addRankEntry: (m: Member, entry: RankEntry) => Promise<void>
  addBadges: (m: Member, awards: BadgeAward[]) => Promise<void>
  saveUser: (u: UserProfile, isNew: boolean, detail?: string) => Promise<void>
  deleteUser: (u: UserProfile) => Promise<void>
  addCustomBadge: (unitId: UnitId, name: string) => Promise<void>
  resetDemo: () => Promise<void>
}

const emptyData: PortalData = {
  members: [], groupings: [], sessions: [], attendance: [],
  activity: [], users: [], customBadges: [], grCounter: {},
}

const Ctx = createContext<AppState | null>(null)

export const useApp = (): AppState => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside provider')
  return v
}

/* --------------------------------- provider --------------------------------- */

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [booting, setBooting] = useState(true)
  const [user, setUser] = useState<UserProfile | null>(null)
  const [data, setData] = useState<PortalData>(emptyData)
  const [loading, setLoading] = useState(false)
  const [route, setRoute] = useState<Route>(parseHash())
  const [theme, setTheme] = useState<'light' | 'dark'>(
    () => (localStorage.getItem('alya-theme') as 'light' | 'dark') || 'light',
  )
  const [toastState, setToastState] = useState<ToastState | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  /* theme */
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('alya-theme', theme)
  }, [theme])

  /* routing */
  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = useCallback((page: PageId, param?: string) => {
    const hash = page === 'member-profile' ? `#/members/${param}` : `#/${page}`
    if (window.location.hash === hash) setRoute({ page, param })
    else window.location.hash = hash
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  /* toast */
  const toast = useCallback((msg: string, error = false) => {
    window.clearTimeout(toastTimer.current)
    setToastState({ msg, error, key: Date.now() })
    toastTimer.current = window.setTimeout(() => setToastState(null), 3000)
  }, [])

  /* data */
  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      setData(await dataProvider.load())
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed to load data.', true)
    } finally {
      setLoading(false)
    }
  }, [toast])

  /* boot: restore session */
  useEffect(() => {
    ;(async () => {
      try {
        const u = await authApi.getSessionUser()
        setUser(u)
        if (u) await refresh()
      } finally {
        setBooting(false)
      }
    })()
  }, [refresh])

  const scopeUnit = useMemo(() => (user ? roleUnit(user.role) : null), [user])

  const log = useCallback(
    async (kind: ActivityKind, action: string, target: string, unitId: UnitId | null, details: string) => {
      const entry: ActivityEntry = {
        id: uid(),
        kind,
        action,
        actorName: user?.fullName ?? 'System',
        target,
        unitId,
        details,
        timestamp: new Date().toISOString(),
      }
      try {
        await dataProvider.logActivity(entry)
      } catch {
        /* logging must never block the primary action */
      }
    },
    [user],
  )

  /** Run a mutation, log it, refresh state, toast. Errors surface as a toast and rethrow. */
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, success: string): Promise<T> => {
      try {
        const result = await fn()
        await refresh()
        toast(success)
        return result
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Something went wrong.', true)
        throw e
      }
    },
    [refresh, toast],
  )

  const api: AppState = {
    backendMode,
    booting,
    user,
    data,
    loading,
    route,
    theme,
    scopeUnit,
    navigate,
    toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    toast,
    toastState,

    signInPassword: async (email, password) => {
      const u = await authApi.signInPassword(email, password)
      setUser(u)
      await refresh()
      await log('auth', 'Signed in', u.fullName, roleUnit(u.role), `${u.email} signed in`)
    },
    signUp: async (email, password, fullName) => {
      const result = await authApi.signUp(email, password, fullName)
      if (result.user) {
        setUser(result.user)
        await refresh()
      }
      return result.needsEmailConfirm
    },
    signOut: async () => {
      await authApi.signOut()
      setUser(null)
      setData(emptyData)
      navigate('overview')
    },
    resetPassword: (email) => authApi.resetPassword(email),

    createMember: (m) =>
      run(async () => {
        const stored = await dataProvider.createMember(m)
        await log('create', 'Created', `${stored.fullName} · ${stored.grId}`, stored.unitId,
          `Member registered in ${unitName(stored.unitId)}`)
        return stored
      }, `${m.fullName} registered — GR ID assigned.`),

    updateMember: (m, detail) =>
      run(async () => {
        await dataProvider.updateMember(m)
        await log('edit', 'Edited', `${m.fullName} · ${m.grId}`, m.unitId, detail ?? 'Member profile updated')
      }, `${m.fullName}'s profile updated.`),

    deleteMember: (m) =>
      run(async () => {
        await dataProvider.deleteMember(m.id)
        await log('delete', 'Deleted', `${m.fullName} · ${m.grId}`, m.unitId, `${m.grId} permanently removed`)
      }, `${m.fullName} deleted. GR ID ${m.grId} will never be reused.`),

    saveGrouping: (g, isNew) =>
      run(async () => {
        await dataProvider.saveGrouping(g, isNew)
        await log(isNew ? 'create' : 'edit', isNew ? 'Created' : 'Edited', g.name, g.unitId,
          `${isNew ? 'Grouping created' : 'Grouping updated'} in ${unitName(g.unitId)}`)
      }, isNew ? `Grouping “${g.name}” created.` : `Grouping “${g.name}” updated.`),

    deleteGrouping: (g) =>
      run(async () => {
        await dataProvider.deleteGrouping(g.id)
        await log('delete', 'Deleted', g.name, g.unitId, 'Grouping removed; members unassigned')
      }, `Grouping “${g.name}” deleted.`),

    saveSession: (s, isNew) =>
      run(async () => {
        await dataProvider.saveSession(s, isNew)
        await log(isNew ? 'create' : 'edit', isNew ? 'Created' : 'Edited', s.dutyType, s.unitId,
          `Duty session on ${s.date} at ${s.time}`)
      }, isNew ? 'Duty session created.' : 'Duty session updated.'),

    deleteSession: (s) =>
      run(async () => {
        await dataProvider.deleteSession(s.id)
        await log('delete', 'Deleted', s.dutyType, s.unitId, `Duty session on ${s.date} removed`)
      }, 'Duty session deleted.'),

    saveAttendance: (s, records, submit) =>
      run(async () => {
        await dataProvider.saveAttendance(s.id, records, submit)
        await log('attendance', submit ? 'Attendance submitted' : 'Attendance saved', s.dutyType, s.unitId,
          `${records.length} attendance records ${submit ? 'submitted' : 'saved as draft'}`)
      }, submit ? 'Attendance submitted and analytics updated.' : 'Attendance saved as draft.'),

    addRankEntry: (m, entry) =>
      run(async () => {
        await dataProvider.addRankEntry(m.id, entry)
        await log('rank', 'Rank updated', `${m.fullName} · ${m.grId}`, m.unitId,
          `Promoted to ${entry.rank}`)
      }, `${m.fullName} promoted to ${entry.rank}.`),

    addBadges: (m, awards) =>
      run(async () => {
        await dataProvider.addBadges(m.id, awards)
        await log('badge', 'Badge awarded', `${m.fullName} · ${m.grId}`, m.unitId,
          `${awards.map((a) => a.badge).join(', ')} awarded`)
      }, `${awards.length} badge${awards.length > 1 ? 's' : ''} awarded to ${m.fullName}.`),

    saveUser: (u, isNew, detail) =>
      run(async () => {
        await dataProvider.saveUser(u, isNew)
        await log('user', isNew ? 'User invited' : 'User updated', u.fullName || u.email, u.unitId,
          detail ?? (isNew ? 'Leader account invited' : 'Leader account updated'))
        if (user && u.id === user.id) setUser(u)
      }, isNew ? `Invitation prepared for ${u.email}.` : `${u.fullName || u.email} updated.`),

    deleteUser: (u) =>
      run(async () => {
        await dataProvider.deleteUser(u.id)
        await log('user', 'User removed', u.fullName || u.email, u.unitId, 'Portal account removed')
      }, 'User removed.'),

    addCustomBadge: (unitId, name) =>
      run(async () => {
        const badge: CustomBadge = { id: uid(), unitId, name, createdAt: new Date().toISOString() }
        await dataProvider.addCustomBadge(badge)
        await log('badge', 'Badge catalog updated', name, unitId, `“${name}” added to ${unitName(unitId)} catalog`)
      }, `“${name}” added to the badge catalog.`),

    resetDemo: async () => {
      if (backendMode !== 'demo') return
      localStorage.removeItem('alyabad-portal-data-v1')
      buildDemoData()
      await refresh()
      toast('Demo data has been reset to the original seed.')
    },
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}
