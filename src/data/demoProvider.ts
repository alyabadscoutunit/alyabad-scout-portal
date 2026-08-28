import type {
  ActivityEntry,
  AttendanceRecord,
  BadgeAward,
  CertificateEvent,
  CertificateRecord,
  CustomBadge,
  CustomDutyType,
  DutySession,
  Grouping,
  GroupingChange,
  Member,
  PortalData,
  RankEntry,
  TransferRecord,
  UserProfile,
} from '../lib/types'
import { uid } from '../lib/util'
import { buildDemoData, DEMO_PASSWORD } from './demoData'
import type { AuthApi, DataProvider } from './provider'

const DATA_KEY = 'alyabad-portal-data-v1'
const SESSION_KEY = 'alyabad-portal-session-v1'

/** Upgrade data written by earlier app versions in place. */
function normalize(d: PortalData): PortalData {
  d.customDutyTypes = d.customDutyTypes ?? []
  d.certEvents = d.certEvents ?? []
  d.certRecords = d.certRecords ?? []
  d.customBadges = d.customBadges ?? []
  for (const m of d.members) {
    m.email = m.email ?? ''
    m.groupingHistory = m.groupingHistory ?? []
    m.transferHistory = m.transferHistory ?? []
  }
  return d
}

function readStore(): PortalData {
  try {
    const raw = localStorage.getItem(DATA_KEY)
    if (raw) return normalize(JSON.parse(raw) as PortalData)
  } catch {
    /* corrupted store — reseed */
  }
  const fresh = buildDemoData()
  writeStore(fresh)
  return fresh
}

function writeStore(data: PortalData): void {
  localStorage.setItem(DATA_KEY, JSON.stringify(data))
}

function mutate(fn: (d: PortalData) => void): void {
  const d = readStore()
  fn(d)
  writeStore(d)
}

export function resetDemoData(): void {
  localStorage.removeItem(DATA_KEY)
}

export class DemoProvider implements DataProvider {
  readonly mode = 'demo' as const

  async load(): Promise<PortalData> {
    return readStore()
  }

  async createMember(m: Member): Promise<Member> {
    const stored: Member = { ...m }
    mutate((d) => {
      const year = (m.memberSince || new Date().toISOString()).slice(0, 4)
      const next = (d.grCounter[year] ?? 0) + 1
      d.grCounter[year] = next
      stored.grId = `GR-${year}-${String(next).padStart(4, '0')}`
      d.members.push(stored)
    })
    return stored
  }

  async updateMember(m: Member): Promise<void> {
    mutate((d) => {
      const i = d.members.findIndex((x) => x.id === m.id)
      if (i >= 0) d.members[i] = m
    })
  }

  async deleteMember(id: string): Promise<void> {
    mutate((d) => {
      d.members = d.members.filter((m) => m.id !== id)
      d.attendance = d.attendance.filter((a) => a.memberId !== id)
      d.groupings.forEach((g) => {
        if (g.leaderMemberId === id) g.leaderMemberId = null
      })
    })
  }

  async saveGrouping(g: Grouping, isNew: boolean): Promise<void> {
    mutate((d) => {
      if (isNew) d.groupings.push(g)
      else {
        const i = d.groupings.findIndex((x) => x.id === g.id)
        if (i >= 0) d.groupings[i] = g
      }
    })
  }

  async deleteGrouping(id: string): Promise<void> {
    mutate((d) => {
      d.groupings = d.groupings.filter((g) => g.id !== id)
      d.members.forEach((m) => {
        if (m.groupingId === id) m.groupingId = null
      })
    })
  }

  async saveSession(s: DutySession, isNew: boolean): Promise<void> {
    mutate((d) => {
      if (isNew) d.sessions.push(s)
      else {
        const i = d.sessions.findIndex((x) => x.id === s.id)
        if (i >= 0) d.sessions[i] = s
      }
    })
  }

  async deleteSession(id: string): Promise<void> {
    mutate((d) => {
      d.sessions = d.sessions.filter((s) => s.id !== id)
      d.attendance = d.attendance.filter((a) => a.sessionId !== id)
    })
  }

  async saveAttendance(sessionId: string, records: AttendanceRecord[], submit: boolean): Promise<void> {
    mutate((d) => {
      d.attendance = d.attendance.filter((a) => a.sessionId !== sessionId).concat(records)
      const s = d.sessions.find((x) => x.id === sessionId)
      if (s) s.status = submit ? 'Submitted' : 'Draft'
    })
  }

  async addRankEntry(memberId: string, entry: RankEntry): Promise<void> {
    mutate((d) => {
      const m = d.members.find((x) => x.id === memberId)
      if (m) m.rankHistory.push(entry)
    })
  }

  async addBadges(memberId: string, awards: BadgeAward[]): Promise<void> {
    mutate((d) => {
      const m = d.members.find((x) => x.id === memberId)
      if (m) m.badges.push(...awards)
    })
  }

  async saveUser(u: UserProfile, isNew: boolean): Promise<void> {
    mutate((d) => {
      if (isNew) d.users.push(u)
      else {
        const i = d.users.findIndex((x) => x.id === u.id)
        if (i >= 0) d.users[i] = u
      }
    })
  }

  async deleteUser(id: string): Promise<void> {
    mutate((d) => {
      d.users = d.users.filter((u) => u.id !== id)
    })
  }

  async addCustomBadge(b: CustomBadge): Promise<void> {
    mutate((d) => {
      d.customBadges.push(b)
    })
  }

  async addGroupingChange(memberId: string, change: GroupingChange): Promise<void> {
    mutate((d) => {
      const m = d.members.find((x) => x.id === memberId)
      if (m) m.groupingHistory.push(change)
    })
  }

  async addTransfer(memberId: string, transfer: TransferRecord): Promise<void> {
    mutate((d) => {
      const m = d.members.find((x) => x.id === memberId)
      if (m) m.transferHistory.push(transfer)
    })
  }

  async addCustomDutyType(t: CustomDutyType): Promise<void> {
    mutate((d) => {
      d.customDutyTypes.push(t)
    })
  }

  async saveCertEvent(e: CertificateEvent, isNew: boolean): Promise<void> {
    mutate((d) => {
      if (isNew) d.certEvents.push(e)
      else {
        const i = d.certEvents.findIndex((x) => x.id === e.id)
        if (i >= 0) d.certEvents[i] = e
      }
    })
  }

  async deleteCertEvent(id: string): Promise<void> {
    mutate((d) => {
      d.certEvents = d.certEvents.filter((e) => e.id !== id)
      d.certRecords = d.certRecords.filter((r) => r.eventId !== id)
    })
  }

  async addCertRecords(records: CertificateRecord[]): Promise<void> {
    mutate((d) => {
      d.certRecords.push(...records)
    })
  }

  async resetOperationalData(confirmationPhrase: string): Promise<void> {
    if (confirmationPhrase !== 'RESET ALL OPERATIONAL DATA') {
      throw new Error('Confirmation phrase does not match. Nothing was deleted.')
    }
    const sessionId = localStorage.getItem(SESSION_KEY)
    const d = readStore()
    const me = d.users.find((u) => u.id === sessionId)
    if (!me || me.role !== 'super_admin' || !me.isPrimary) {
      throw new Error('Only the designated primary Super Admin can reset operational data.')
    }
    // Preserve the primary Super Admin account and the GR counter (GR IDs are
    // never reused, even after a full reset). Everything operational goes.
    const fresh: PortalData = {
      members: [], groupings: [], sessions: [], attendance: [], activity: [],
      users: [me], customBadges: [], customDutyTypes: [], certEvents: [], certRecords: [],
      grCounter: d.grCounter,
    }
    writeStore(fresh)
  }

  async logActivity(entry: ActivityEntry): Promise<void> {
    mutate((d) => {
      d.activity.unshift(entry)
      if (d.activity.length > 500) d.activity.length = 500
    })
  }
}

export class DemoAuth implements AuthApi {
  readonly mode = 'demo' as const

  async getSessionUser(): Promise<UserProfile | null> {
    const id = localStorage.getItem(SESSION_KEY)
    if (!id) return null
    const d = readStore()
    return d.users.find((u) => u.id === id) ?? null
  }

  async signInPassword(email: string, password: string): Promise<UserProfile> {
    const d = readStore()
    const user = d.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.authProvider === 'password',
    )
    if (!user || password !== DEMO_PASSWORD) {
      throw new Error('Invalid email or password. In demo mode the password is "scout123".')
    }
    if (user.status === 'disabled') throw new Error('This account has been disabled by a Super Admin.')
    localStorage.setItem(SESSION_KEY, user.id)
    return user
  }

  /**
   * Demo simulation of self-service sign-up: creates a Pending profile and
   * signs it in immediately (no email round-trip in demo) — mirroring FR-A2/A3.
   */
  async signUp(email: string, _password: string, fullName: string) {
    const d = readStore()
    const trimmed = email.trim().toLowerCase()
    if (d.users.some((u) => u.email.toLowerCase() === trimmed)) {
      throw new Error('An account with this email already exists — sign in instead.')
    }
    const user: UserProfile = {
      id: uid(),
      email: email.trim(),
      fullName: fullName.trim(),
      fatherName: '',
      cnic: '',
      dob: '',
      phone: '',
      address: '',
      role: 'pending',
      unitId: null,
      status: 'pending',
      joinedDate: '',
      authProvider: 'password',
      createdAt: new Date().toISOString(),
    }
    d.users.push(user)
    writeStore(d)
    localStorage.setItem(SESSION_KEY, user.id)
    return { needsEmailConfirm: false, user }
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(SESSION_KEY)
  }

  async resetPassword(_email: string): Promise<void> {
    // Demo mode has a fixed password; nothing to send.
  }
}
