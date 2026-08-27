import type {
  ActivityEntry,
  AttendanceRecord,
  BadgeAward,
  CustomBadge,
  DutySession,
  Grouping,
  Member,
  PortalData,
  RankEntry,
  UserProfile,
} from '../lib/types'

/**
 * Storage abstraction. Two implementations:
 *  - DemoProvider   — localStorage-backed, zero-setup, fully functional offline.
 *  - SupabaseProvider — production backend (Postgres + Auth + RLS + Storage).
 * The active provider is selected in ./index.ts based on env configuration.
 */
export interface DataProvider {
  readonly mode: 'demo' | 'supabase'

  load(): Promise<PortalData>

  /** Create a member. GR ID is assigned by the backend; returns the stored member. */
  createMember(m: Member): Promise<Member>
  updateMember(m: Member): Promise<void>
  deleteMember(id: string): Promise<void>

  saveGrouping(g: Grouping, isNew: boolean): Promise<void>
  deleteGrouping(id: string): Promise<void>

  saveSession(s: DutySession, isNew: boolean): Promise<void>
  deleteSession(id: string): Promise<void>
  /** Replace the attendance sheet for a session and optionally mark it Submitted. */
  saveAttendance(sessionId: string, records: AttendanceRecord[], submit: boolean): Promise<void>

  addRankEntry(memberId: string, entry: RankEntry): Promise<void>
  addBadges(memberId: string, awards: BadgeAward[]): Promise<void>

  saveUser(u: UserProfile, isNew: boolean): Promise<void>
  deleteUser(id: string): Promise<void>

  addCustomBadge(b: CustomBadge): Promise<void>

  logActivity(entry: ActivityEntry): Promise<void>
}

export interface SignUpResult {
  /** True when Supabase requires the user to confirm their email before signing in. */
  needsEmailConfirm: boolean
  /** Set when the account is immediately usable (demo mode / confirmation disabled). */
  user: UserProfile | null
}

export interface AuthApi {
  readonly mode: 'demo' | 'supabase'
  /** Resolve the currently signed-in user profile, if any. */
  getSessionUser(): Promise<UserProfile | null>
  signInPassword(email: string, password: string): Promise<UserProfile>
  /**
   * Self-service sign-up. Email validation/confirmation is handled by Supabase;
   * the resulting account starts as Pending until a Super Admin assigns a role.
   */
  signUp(email: string, password: string, fullName: string): Promise<SignUpResult>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>
}
