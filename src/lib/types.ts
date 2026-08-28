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
  | 'admin'
  | 'shaheen_leader'
  | 'assistant_shaheen_leader'
  | 'boy_leader'
  | 'assistant_boy_leader'
  | 'rover_leader'
  | 'assistant_rover_leader'
  | 'pending'

export type UserStatus = 'active' | 'pending' | 'disabled'

/** A portal user (officer / cabinet member). Registered with full personal details. */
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
  /** Whether this is the protected primary Super Admin (reset authority). */
  isPrimary?: boolean
  /** CNIC / supporting identity document. */
  document?: MemberDocument
  createdAt: string
}

export type MemberStatus = 'Active' | 'Inactive' | 'Left' | 'Transferred'

export interface RankEntry {
  id: string
  rank: string
  date: string // ISO effective date
  /** Unit the rank was earned in (survives unit transfers). */
  unitId?: UnitId
  prevRank?: string
  actorName?: string
  note?: string
}

export interface BadgeAward {
  id: string
  badge: string
  year: number
  date: string // ISO awarded date (full date, not just year)
  category?: string
}

export interface MemberDocument {
  name: string
  type: string // mime
  dataUrl?: string // demo mode: stored inline; supabase mode: inline text column
  path?: string
}

export interface GroupingChange {
  id: string
  fromGrouping: string // display name at time of change ('' = unassigned)
  toGrouping: string
  unitId: UnitId
  date: string // ISO effective date
  actorName: string
  note?: string
}

export interface TransferRecord {
  id: string
  fromUnit: UnitId
  toUnit: UnitId
  date: string // ISO effective date
  actorName: string
  fromRank: string
  toRank: string
  note?: string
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
  email: string
  religion?: string
  school?: string
  unitId: UnitId
  groupingId: string | null
  status: MemberStatus
  memberSince: string // ISO date — date started as a member
  photoDataUrl?: string
  document?: MemberDocument // CNIC / B-Form scan (PDF / PNG / JPEG) — mandatory
  rankHistory: RankEntry[]
  badges: BadgeAward[]
  groupingHistory: GroupingChange[]
  transferHistory: TransferRecord[]
  /** Soft-delete (archive) fields — archived records leave active lists but are restorable. */
  archivedAt?: string | null
  archivedBy?: string | null
  archiveReason?: string | null
  createdAt: string
}

export interface Grouping {
  id: string
  unitId: UnitId
  name: string
  leaderMemberId: string | null
  archivedAt?: string | null
  archivedBy?: string | null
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
export type DutyType = string // fixed list + custom duty types

export interface CustomDutyType {
  id: string
  name: string
  createdBy: string
  createdAt: string
}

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
  | 'archive'
  | 'restore'
  | 'transfer'
  | 'attendance'
  | 'rank'
  | 'badge'
  | 'certificate'
  | 'auth'
  | 'user'
  | 'reset'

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

/** A custom badge added by an authorized user on top of the official catalog. */
export interface CustomBadge {
  id: string
  unitId: UnitId
  name: string
  category?: string
  createdAt: string
}

export interface CertificateEvent {
  id: string
  name: string
  date: string // ISO event date
  unitId: UnitId
  createdBy: string
  createdAt: string
}

export interface CertificateRecord {
  id: string
  eventId: string
  memberId: string
  memberName: string // snapshot, survives member changes
  generatedBy: string
  generatedAt: string
}

export interface PortalData {
  members: Member[]
  groupings: Grouping[]
  sessions: DutySession[]
  attendance: AttendanceRecord[]
  activity: ActivityEntry[]
  users: UserProfile[]
  customBadges: CustomBadge[]
  customDutyTypes: CustomDutyType[]
  certEvents: CertificateEvent[]
  certRecords: CertificateRecord[]
  grCounter: Record<string, number> // year -> last sequence
}
