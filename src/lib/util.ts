import type { AttendanceRecord, Member } from './types'

export const uid = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''))
  if (isNaN(d.getTime())) return iso
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  const today = new Date()
  const yest = new Date(today)
  yest.setDate(today.getDate() - 1)
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === today.toDateString()) return `Today, ${hm}`
  if (d.toDateString() === yest.toDateString()) return `Yesterday, ${hm}`
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${hm}`
}

export function fmtLongDate(d: Date): string {
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${new Intl.DateTimeFormat('en', { month: 'long' }).format(d)} ${d.getFullYear()}`
}

export function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const m = Math.floor(ms / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const days = Math.floor(h / 24)
  if (days === 1) return 'Yesterday'
  return `${days}d ago`
}

export function ageFromDob(dob: string): number | null {
  if (!dob) return null
  const b = new Date(dob)
  if (isNaN(b.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - b.getFullYear()
  const m = now.getMonth() - b.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--
  return age
}

export const todayIso = (): string => new Date().toISOString().slice(0, 10)

export function currentRank(m: Member): string {
  if (!m.rankHistory.length) return '—'
  return [...m.rankHistory].sort((a, b) => b.date.localeCompare(a.date))[0]!.rank
}

/** Attendance % for a member across submitted records (Present + Late count as attended). */
export function memberAttendancePct(memberId: string, records: AttendanceRecord[]): number | null {
  const mine = records.filter((r) => r.memberId === memberId)
  if (!mine.length) return null
  const attended = mine.filter((r) => r.status === 'Present' || r.status === 'Late').length
  return Math.round((attended / mine.length) * 100)
}

export function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

export const CNIC_DOC_TYPES = ['application/pdf', 'image/png', 'image/jpeg']
export const CNIC_DOC_MAX_BYTES = 4 * 1024 * 1024 // 4 MB keeps demo-mode localStorage safe

export function validateCnicDoc(file: File): string | null {
  if (!CNIC_DOC_TYPES.includes(file.type)) return 'Only PDF, PNG or JPEG files are accepted.'
  if (file.size > CNIC_DOC_MAX_BYTES) return 'File is too large — maximum size is 4 MB.'
  return null
}
