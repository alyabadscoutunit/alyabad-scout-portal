import type { AttendanceRecord, DutySession, Member, PortalData, UnitId } from './types'

export interface Scoped {
  members: Member[]
  sessions: DutySession[]
  attendance: AttendanceRecord[]
}

export const isArchived = (m: { archivedAt?: string | null }): boolean => Boolean(m.archivedAt)

/**
 * Slice data down to a unit (null = organization-wide).
 * Archived members are excluded — they never appear in active lists, KPIs,
 * attendance selection, standard reports or card generation (spec §2).
 */
export function scopeData(data: PortalData, unitId: UnitId | null): Scoped {
  const members = data.members.filter((m) => !isArchived(m) && (!unitId || m.unitId === unitId))
  const sessions = unitId ? data.sessions.filter((s) => s.unitId === unitId) : data.sessions
  const ids = new Set(sessions.map((s) => s.id))
  return { members, sessions, attendance: data.attendance.filter((a) => ids.has(a.sessionId)) }
}

export const attendedCount = (records: AttendanceRecord[]): number =>
  records.filter((r) => r.status === 'Present' || r.status === 'Late').length

export function attendancePct(records: AttendanceRecord[]): number | null {
  if (!records.length) return null
  return Math.round((attendedCount(records) / records.length) * 1000) / 10
}

export interface MonthPoint {
  label: string
  pct: number | null
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Monthly attendance % for the last `n` months ending this month. */
export function monthlyTrend(scoped: Scoped, n = 8): MonthPoint[] {
  const byId = new Map(scoped.sessions.map((s) => [s.id, s]))
  const now = new Date()
  const points: MonthPoint[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const recs = scoped.attendance.filter((a) => byId.get(a.sessionId)?.date.startsWith(key))
    points.push({ label: MONTH_LABELS[d.getMonth()]!, pct: attendancePct(recs) })
  }
  return points
}

/** Strictly-future sessions only — today's duties are not "upcoming" (spec §14). */
export function upcomingSessions(sessions: DutySession[]): DutySession[] {
  const today = new Date().toISOString().slice(0, 10)
  return sessions
    .filter((s) => s.date > today && s.status !== 'Submitted')
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function todaySessions(sessions: DutySession[]): DutySession[] {
  const today = new Date().toISOString().slice(0, 10)
  return sessions.filter((s) => s.date === today)
}

/** Per-member attendance percentage map for a scope. */
export function memberPctMap(scoped: Scoped): Map<string, number> {
  const per = new Map<string, { total: number; attended: number }>()
  for (const r of scoped.attendance) {
    const p = per.get(r.memberId) ?? { total: 0, attended: 0 }
    p.total++
    if (r.status === 'Present' || r.status === 'Late') p.attended++
    per.set(r.memberId, p)
  }
  const out = new Map<string, number>()
  for (const [id, p] of per) out.set(id, Math.round((p.attended / p.total) * 100))
  return out
}
