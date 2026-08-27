/** Core domain types for the Alyabad Scout Group Management Portal. */

export type UnitId = 'shaheen' | 'boy' | 'rover'

export interface Unit {
  id: UnitId
  name: string
  ageRange: string
  groupingLabel: 'Parwaaz' | 'Patrol'
  icon: string
}

export type Role =
  | 'super_admin'
  | 'shaheen_leader'
  | 'assistant_shaheen_leader'
  | 'boy_leader'
  | 'assistant_boy_leader'
  | 'rover_leader'
  | 'assistant_rover_leader'
  | 'pending'

export type UserStatus = 'active' | 'pending' | 'disabled'

/** A portal user (leader / admin). Registered with full personal details, like a member. */
export interface UserProfile {
  id: string
  email: string
  fullName: string
  fatherName: string
  cnic: string
  dob: string // ISO date
  phone: string
  address: string
  role: Role
  unitId: UnitId | null
  status: UserStatus
  joinedDate: string // ISO date — when they joined the organization
  authProvider: 'password' | 'google'
  createdAt: string
}

export type MemberStatus = 'Active' | 'Inactive' | 'Left' | 'Transferred'

export interface RankEntry {
  id: string
  rank: string
  date: string // ISO effective date
  note?: string
}

export interface BadgeAward {
  id: string
  badge: string
  year: number
  date: string // ISO awarded date
}

export interface MemberDocument {
  name: string
  type: string // mime
  dataUrl?: string // demo mode: stored inline; supabase mode: storage path in `path`
  path?: string
}

export interface Member {
  id: string
  grId: string
  fullName: string
  fatherName: string
  cnic: string // CNIC / B-Form number
  dob: string // ISO date of birth
  gender: 'Male' | 'Female'
  bloodGroup: string
  phone: string
  guardianPhone: string
  address: string
  religion?: string
  school?: string
  unitId: UnitId
  groupingId: string | null
  status: MemberStatus
  memberSince: string // ISO date — date started as a member
  photoDataUrl?: string
  document?: MemberDocument // CNIC / B-Form scan (PDF / PNG / JPEG)
  rankHistory: RankEntry[]
  badges: BadgeAward[]
  createdAt: string
}

export interface Grouping {
  id: string
  unitId: UnitId
  name: string
  leaderMemberId: string | null
  createdAt: string
}

export const DUTY_TYPES = [
  'Weekly Meeting',
  'Camp',
  'Hike',
  'Community Service',
  'Training Session',
  'Chandraat Duty',
  'Friday Duty',
  'Khushyali Duty',
  'Extra Duty',
] as const
export type DutyType = (typeof DUTY_TYPES)[number]

export type SessionStatus = 'Upcoming' | 'Draft' | 'Submitted'
export type AttendanceStatus = 'Present' | 'Late' | 'Leave' | 'Absent'
export const ATTENDANCE_STATUSES: AttendanceStatus[] = ['Present', 'Late', 'Leave', 'Absent']

export interface DutySession {
  id: string
  unitId: UnitId
  dutyType: DutyType
  date: string // ISO
  time: string // HH:MM
  status: SessionStatus
  createdAt: string
}

export interface AttendanceRecord {
  sessionId: string
  memberId: string
  status: AttendanceStatus
}

export type ActivityKind =
  | 'create'
  | 'edit'
  | 'delete'
  | 'attendance'
  | 'rank'
  | 'badge'
  | 'auth'
  | 'user'

export interface ActivityEntry {
  id: string
  kind: ActivityKind
  action: string
  actorName: string
  target: string
  unitId: UnitId | null
  details: string
  timestamp: string // ISO datetime
}

/** A custom badge added by an admin/leader on top of the hardcoded catalog. */
export interface CustomBadge {
  id: string
  unitId: UnitId
  name: string
  createdAt: string
}

export interface PortalData {
  members: Member[]
  groupings: Grouping[]
  sessions: DutySession[]
  attendance: AttendanceRecord[]
  activity: ActivityEntry[]
  users: UserProfile[]
  customBadges: CustomBadge[]
  grCounter: Record<string, number> // year -> last sequence
}
