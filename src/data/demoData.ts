import { RANKS } from '../lib/constants'
import type {
  ActivityEntry,
  AttendanceRecord,
  DutySession,
  DutyType,
  Grouping,
  Member,
  PortalData,
  UnitId,
  UserProfile,
} from '../lib/types'

/** Deterministic PRNG so the demo dataset is stable between resets. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rnd = mulberry32(20260824)
const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)]!

const G = {
  eagles: 'grp-eagles',
  falconsP: 'grp-falcons-parwaaz',
  orion: 'grp-orion',
  falcons: 'grp-falcons-patrol',
  summit: 'grp-summit',
  trail: 'grp-trailblazers',
}

const groupings: Grouping[] = [
  { id: G.eagles, unitId: 'shaheen', name: 'Eagles', leaderMemberId: 'm-hania', createdAt: '2025-02-01T09:00:00Z' },
  { id: G.falconsP, unitId: 'shaheen', name: 'Falcons', leaderMemberId: 'm-maryam', createdAt: '2025-02-01T09:00:00Z' },
  { id: G.orion, unitId: 'boy', name: 'Orion', leaderMemberId: 'm-hamza', createdAt: '2025-02-01T09:00:00Z' },
  { id: G.falcons, unitId: 'boy', name: 'Falcons', leaderMemberId: 'm-rida', createdAt: '2025-02-01T09:00:00Z' },
  { id: G.summit, unitId: 'rover', name: 'Summit', leaderMemberId: 'm-ali', createdAt: '2025-02-01T09:00:00Z' },
  { id: G.trail, unitId: 'rover', name: 'Trailblazers', leaderMemberId: 'm-zain', createdAt: '2025-02-01T09:00:00Z' },
]

// [id?, name, father, unit, groupingId, rankIdx, status, dob, since, gender]
type Row = [string, string, string, UnitId, string, number, Member['status'], string, string, Member['gender']]

const rows: Row[] = [
  ['m-hamza', 'Hamza Shah', 'Imtiaz Shah', 'boy', G.orion, 3, 'Active', '2011-04-12', '2023-01-14', 'Male'],
  ['m-rida', 'Rida Sultana', 'Khalid Mehmood', 'boy', G.falcons, 2, 'Active', '2012-09-03', '2024-02-20', 'Female'],
  ['m-hania', 'Hania Khan', 'Salman Khan', 'shaheen', G.eagles, 3, 'Active', '2017-06-21', '2023-03-05', 'Female'],
  ['m-ali', 'Ali Raza', 'Muhammad Raza', 'rover', G.summit, 2, 'Active', '2005-01-30', '2021-08-15', 'Male'],
  ['m-yusuf', 'Yusuf Ali', 'Nadeem Ali', 'boy', G.orion, 2, 'Inactive', '2011-11-08', '2023-05-02', 'Male'],
  ['m-maryam', 'Maryam Fatima', 'Faisal Ahmed', 'shaheen', G.falconsP, 3, 'Active', '2016-02-14', '2022-09-10', 'Female'],
  ['m-zain', 'Zain Javed', 'Javed Iqbal', 'rover', G.trail, 2, 'Active', '2004-07-19', '2020-11-01', 'Male'],
  ['m-imran', 'Imran Riaz', 'Riaz Hussain', 'boy', G.falcons, 1, 'Active', '2013-03-25', '2024-06-12', 'Male'],
  ['m-sana', 'Sana Ahmed', 'Ahmed Nawaz', 'boy', G.falcons, 1, 'Active', '2012-12-01', '2024-04-18', 'Female'],
  ['m-bilal', 'Bilal Aslam', 'Aslam Pervez', 'boy', G.orion, 2, 'Active', '2010-08-16', '2022-10-22', 'Male'],
  ['m-fatir', 'Fatir Hussain', 'Hussain Shah', 'shaheen', G.eagles, 1, 'Active', '2018-05-09', '2024-08-30', 'Male'],
  ['m-zoya', 'Zoya Karim', 'Karim Bakhsh', 'shaheen', G.eagles, 2, 'Active', '2017-10-27', '2023-11-11', 'Female'],
  ['m-adeel', 'Adeel Sattar', 'Sattar Baig', 'shaheen', G.falconsP, 1, 'Active', '2018-01-05', '2025-01-20', 'Male'],
  ['m-kinza', 'Kinza Noor', 'Noor Muhammad', 'shaheen', G.falconsP, 2, 'Active', '2016-09-14', '2023-04-08', 'Female'],
  ['m-taha', 'Taha Qureshi', 'Waseem Qureshi', 'rover', G.summit, 1, 'Active', '2006-06-06', '2023-02-14', 'Male'],
  ['m-huzaifa', 'Huzaifa Tariq', 'Tariq Mahmood', 'rover', G.trail, 1, 'Active', '2007-03-11', '2024-01-25', 'Male'],
  ['m-esa', 'Esa Baig', 'Mirza Baig', 'rover', G.summit, 3, 'Active', '2003-12-02', '2019-09-05', 'Male'],
  ['m-daniyal', 'Daniyal Shaikh', 'Irfan Shaikh', 'boy', G.orion, 1, 'Transferred', '2012-05-23', '2024-03-16', 'Male'],
]

const BADGE_SEED: Record<string, [string, number][]> = {
  'm-hamza': [['Ibtidai Tibbi Imdad', 2026], ['Camping', 2025], ['Khattati', 2025]],
  'm-rida': [['Cycling', 2026], ['Khana Pakana', 2025]],
  'm-hania': [['Mushahida', 2026], ['Musawwari', 2025]],
  'm-ali': [['Emergency Response', 2026], ['Computer', 2025], ['Rover Instructor', 2025]],
  'm-yusuf': [['Camping', 2025]],
  'm-maryam': [['Cooking', 2026]],
  'm-zain': [['Shehri Difa', 2025]],
  'm-imran': [['Qaumi Shehriyat', 2025]],
  'm-esa': [['Sadaqat', 2024], ['Tairaki', 2025]],
}

let grSeq: Record<string, number> = {}
function nextGr(year: string): string {
  grSeq[year] = (grSeq[year] ?? 0) + 1
  return `GR-${year}-${String(grSeq[year]).padStart(4, '0')}`
}

function buildMembers(): Member[] {
  grSeq = {}
  return rows.map((r) => {
    const [id, fullName, fatherName, unitId, groupingId, rankIdx, status, dob, since, gender] = r
    const year = since.slice(0, 4)
    const ladder = RANKS[unitId]
    const rankHistory = ladder.slice(0, rankIdx + 1).map((rank, i) => {
      const d = new Date(since + 'T00:00:00Z')
      d.setMonth(d.getMonth() + i * 7)
      return { id: `${id}-rank-${i}`, rank, date: d.toISOString().slice(0, 10), unitId }
    })
    const badges = (BADGE_SEED[id] ?? []).map(([badge, year], i) => ({
      id: `${id}-badge-${i}`,
      badge,
      year,
      date: `${year}-0${(i % 8) + 1}-15`,
    }))
    return {
      id,
      grId: nextGr(year),
      fullName,
      fatherName,
      cnic: `71${Math.floor(100 + rnd() * 899)}-${Math.floor(1000000 + rnd() * 8999999)}-${Math.floor(rnd() * 9) + 1}`,
      dob,
      gender,
      bloodGroup: pick(['A+', 'B+', 'O+', 'AB+', 'O-']),
      phone: `03${Math.floor(100000000 + rnd() * 899999999)}`,
      guardianPhone: `03${Math.floor(100000000 + rnd() * 899999999)}`,
      address: pick(['Alyabad, Hunza', 'Karimabad, Hunza', 'Aliabad Bazaar, Hunza', 'Dorkhan, Aliabad']),
      email: `${fullName.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
      unitId,
      groupingId,
      status,
      memberSince: since,
      rankHistory,
      badges,
      groupingHistory: [],
      transferHistory: [],
      createdAt: since + 'T09:00:00Z',
    }
  })
}

const SESSION_PLAN: [string, DutyType, UnitId, string, DutySession['status']][] = [
  ['s-01', 'Weekly Meeting', 'boy', '2026-01-09', 'Submitted'],
  ['s-02', 'Weekly Meeting', 'shaheen', '2026-01-16', 'Submitted'],
  ['s-03', 'Community Service', 'rover', '2026-01-24', 'Submitted'],
  ['s-04', 'Weekly Meeting', 'boy', '2026-02-06', 'Submitted'],
  ['s-05', 'Training Session', 'shaheen', '2026-02-13', 'Submitted'],
  ['s-06', 'Hike', 'rover', '2026-02-21', 'Submitted'],
  ['s-07', 'Friday Duty', 'boy', '2026-03-06', 'Submitted'],
  ['s-08', 'Weekly Meeting', 'shaheen', '2026-03-13', 'Submitted'],
  ['s-09', 'Chandraat Duty', 'rover', '2026-03-19', 'Submitted'],
  ['s-10', 'Khushyali Duty', 'boy', '2026-04-03', 'Submitted'],
  ['s-11', 'Weekly Meeting', 'shaheen', '2026-04-10', 'Submitted'],
  ['s-12', 'Camp', 'rover', '2026-04-18', 'Submitted'],
  ['s-13', 'Weekly Meeting', 'boy', '2026-05-08', 'Submitted'],
  ['s-14', 'Training Session', 'shaheen', '2026-05-15', 'Submitted'],
  ['s-15', 'Community Service', 'rover', '2026-05-23', 'Submitted'],
  ['s-16', 'Weekly Meeting', 'boy', '2026-06-05', 'Submitted'],
  ['s-17', 'Weekly Meeting', 'shaheen', '2026-06-12', 'Submitted'],
  ['s-18', 'Hike', 'rover', '2026-06-20', 'Submitted'],
  ['s-19', 'Friday Duty', 'boy', '2026-07-03', 'Submitted'],
  ['s-20', 'Weekly Meeting', 'shaheen', '2026-07-10', 'Submitted'],
  ['s-21', 'Community Service', 'rover', '2026-07-18', 'Submitted'],
  ['s-22', 'Training Session', 'boy', '2026-08-15', 'Draft'],
  ['s-23', 'Community Service', 'rover', '2026-08-18', 'Submitted'],
  ['s-24', 'Weekly Meeting', 'shaheen', '2026-08-22', 'Submitted'],
  ['s-25', 'Friday Duty', 'boy', '2026-08-28', 'Upcoming'],
  ['s-26', 'Weekly Meeting', 'shaheen', '2026-09-04', 'Upcoming'],
]

function buildSessions(): DutySession[] {
  return SESSION_PLAN.map(([id, dutyType, unitId, date, status]) => ({
    id,
    unitId,
    dutyType,
    date,
    time: unitId === 'rover' ? '09:00' : unitId === 'shaheen' ? '16:30' : '17:30',
    status,
    createdAt: date + 'T08:00:00Z',
  }))
}

function buildAttendance(members: Member[], sessions: DutySession[]): AttendanceRecord[] {
  const out: AttendanceRecord[] = []
  for (const s of sessions) {
    if (s.status !== 'Submitted') continue
    for (const m of members) {
      if (m.unitId !== s.unitId || m.status === 'Left') continue
      const roll = rnd()
      const status =
        m.status === 'Inactive'
          ? roll < 0.4 ? 'Present' : 'Absent'
          : roll < 0.78 ? 'Present' : roll < 0.86 ? 'Late' : roll < 0.93 ? 'Leave' : 'Absent'
      out.push({ sessionId: s.id, memberId: m.id, status })
    }
  }
  return out
}

const users: UserProfile[] = [
  {
    id: 'u-admin', email: 'admin@alyabad.org', fullName: 'Ahmed Khan', fatherName: 'Karim Khan',
    cnic: '71501-1234567-1', dob: '1988-03-14', phone: '03465551122', address: 'Alyabad, Hunza',
    role: 'super_admin', unitId: null, status: 'active', joinedDate: '2015-04-01',
    authProvider: 'password', isPrimary: true, createdAt: '2025-01-01T08:00:00Z',
  },
  {
    id: 'u-ops', email: 'ops@alyabad.org', fullName: 'Nadia Karim', fatherName: 'Karim Shah',
    cnic: '71501-8765432-6', dob: '1990-07-02', phone: '03465556677', address: 'Karimabad, Hunza',
    role: 'admin', unitId: null, status: 'active', joinedDate: '2017-05-20',
    authProvider: 'password', createdAt: '2025-01-01T08:00:00Z',
  },
  {
    id: 'u-ayesha', email: 'ayesha@alyabad.org', fullName: 'Ayesha Noor', fatherName: 'Noor Hussain',
    cnic: '71501-2345678-2', dob: '1994-08-22', phone: '03465552233', address: 'Karimabad, Hunza',
    role: 'boy_leader', unitId: 'boy', status: 'active', joinedDate: '2019-02-15',
    authProvider: 'password', createdAt: '2025-01-01T08:00:00Z',
  },
  {
    id: 'u-shaista', email: 'shaista@alyabad.org', fullName: 'Shaista Bano', fatherName: 'Ali Bano',
    cnic: '71501-3456789-3', dob: '1996-01-10', phone: '03465553344', address: 'Aliabad, Hunza',
    role: 'shaheen_leader', unitId: 'shaheen', status: 'active', joinedDate: '2020-06-01',
    authProvider: 'password', createdAt: '2025-01-01T08:00:00Z',
  },
  {
    id: 'u-imranm', email: 'imran@alyabad.org', fullName: 'Imran Malik', fatherName: 'Malik Aslam',
    cnic: '71501-4567890-4', dob: '1992-11-05', phone: '03465554455', address: 'Dorkhan, Aliabad',
    role: 'rover_leader', unitId: 'rover', status: 'active', joinedDate: '2018-09-12',
    authProvider: 'password', createdAt: '2025-01-01T08:00:00Z',
  },
  {
    id: 'u-kamran', email: 'kamran@alyabad.org', fullName: 'Kamran Baig', fatherName: 'Mirza Baig',
    cnic: '71501-5678901-5', dob: '1998-04-19', phone: '03465555566', address: 'Alyabad, Hunza',
    role: 'assistant_boy_leader', unitId: 'boy', status: 'active', joinedDate: '2023-01-10',
    authProvider: 'password', createdAt: '2025-06-01T08:00:00Z',
  },
  {
    id: 'u-sana', email: 'sana.ali@gmail.com', fullName: 'Sana Ali', fatherName: '',
    cnic: '', dob: '', phone: '', address: '',
    role: 'pending', unitId: null, status: 'pending', joinedDate: '',
    authProvider: 'google', createdAt: '2026-08-24T06:30:00Z',
  },
]

function buildActivity(): ActivityEntry[] {
  const now = Date.now()
  const at = (minsAgo: number) => new Date(now - minsAgo * 60000).toISOString()
  return [
    { id: 'a-1', kind: 'create', action: 'Created', actorName: 'Ahmed Khan', target: 'Rida Sultana · GR-2024-0002', unitId: 'boy', details: 'Member added to Falcons Patrol', timestamp: at(18) },
    { id: 'a-2', kind: 'attendance', action: 'Attendance updated', actorName: 'Ayesha Noor', target: 'Weekly Meeting', unitId: 'shaheen', details: 'Attendance records submitted', timestamp: at(95) },
    { id: 'a-3', kind: 'badge', action: 'Badge updated', actorName: 'Ahmed Khan', target: 'Ali Raza', unitId: 'rover', details: 'Community Service badge awarded', timestamp: at(1210) },
    { id: 'a-4', kind: 'user', action: 'Leader assigned', actorName: 'Ahmed Khan', target: 'Shaista Bano', unitId: 'shaheen', details: 'New Parwaaz leader assigned', timestamp: at(1750) },
  ]
}

export function buildDemoData(): PortalData {
  const members = buildMembers()
  const sessions = buildSessions()
  return {
    members,
    groupings,
    sessions,
    attendance: buildAttendance(members, sessions),
    activity: buildActivity(),
    users,
    customBadges: [],
    customDutyTypes: [],
    certEvents: [],
    certRecords: [],
    grCounter: { ...grSeq, '2026': Math.max(grSeq['2026'] ?? 0, 61) },
  }
}

export const DEMO_ACCOUNTS = [
  { email: 'admin@alyabad.org', role: 'Super Admin' },
  { email: 'ops@alyabad.org', role: 'Admin (all units, no user access)' },
  { email: 'shaista@alyabad.org', role: 'Shaheen Scout Leader' },
  { email: 'ayesha@alyabad.org', role: 'Scout Leader' },
  { email: 'imran@alyabad.org', role: 'Rover Leader' },
  { email: 'kamran@alyabad.org', role: 'Assistant Scout Leader' },
]

export const DEMO_PASSWORD = 'scout123'
