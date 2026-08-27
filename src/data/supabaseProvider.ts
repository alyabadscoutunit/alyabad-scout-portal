import { createClient, type SupabaseClient } from '@supabase/supabase-js'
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
import type { AuthApi, DataProvider } from './provider'

/**
 * Production backend: Supabase (Postgres + Auth + RLS).
 * Schema and policies live in supabase/migrations/0001_init.sql.
 * RLS scopes every query server-side, so no unit filtering is needed here —
 * a unit leader's SELECT simply returns only their unit's rows.
 */

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!client) {
    const url = import.meta.env.VITE_SUPABASE_URL as string
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string
    client = createClient(url, key)
  }
  return client
}

export const supabaseConfigured = (): boolean =>
  Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

/* ---------- row mapping ---------- */

const memberFromRow = (r: any, ranks: RankEntry[], badges: BadgeAward[]): Member => ({
  id: r.id,
  grId: r.gr_id,
  fullName: r.full_name,
  fatherName: r.father_name ?? '',
  cnic: r.cnic ?? '',
  dob: r.dob ?? '',
  gender: r.gender ?? 'Male',
  bloodGroup: r.blood_group ?? 'Unknown',
  phone: r.phone ?? '',
  guardianPhone: r.guardian_phone ?? '',
  address: r.address ?? '',
  religion: r.religion ?? '',
  school: r.school ?? '',
  unitId: r.unit_id,
  groupingId: r.grouping_id,
  status: r.status,
  memberSince: r.member_since ?? '',
  photoDataUrl: r.photo_data_url ?? undefined,
  document: r.doc_name ? { name: r.doc_name, type: r.doc_type ?? '', dataUrl: r.doc_data_url ?? undefined } : undefined,
  rankHistory: ranks,
  badges,
  createdAt: r.created_at,
})

const memberToRow = (m: Member) => ({
  id: m.id,
  full_name: m.fullName,
  father_name: m.fatherName,
  cnic: m.cnic,
  dob: m.dob || null,
  gender: m.gender,
  blood_group: m.bloodGroup,
  phone: m.phone,
  guardian_phone: m.guardianPhone,
  address: m.address,
  religion: m.religion ?? '',
  school: m.school ?? '',
  unit_id: m.unitId,
  grouping_id: m.groupingId,
  status: m.status,
  member_since: m.memberSince || null,
  photo_data_url: m.photoDataUrl ?? null,
  doc_name: m.document?.name ?? null,
  doc_type: m.document?.type ?? null,
  doc_data_url: m.document?.dataUrl ?? null,
})

const profileFromRow = (r: any): UserProfile => ({
  id: r.id,
  email: r.email ?? '',
  fullName: r.full_name ?? '',
  fatherName: r.father_name ?? '',
  cnic: r.cnic ?? '',
  dob: r.dob ?? '',
  phone: r.phone ?? '',
  address: r.address ?? '',
  role: r.role ?? 'pending',
  unitId: r.unit_id,
  status: r.status ?? 'pending',
  joinedDate: r.joined_date ?? '',
  authProvider: r.auth_provider ?? 'password',
  createdAt: r.created_at,
})

const profileToRow = (u: UserProfile) => ({
  id: u.id,
  email: u.email,
  full_name: u.fullName,
  father_name: u.fatherName,
  cnic: u.cnic,
  dob: u.dob || null,
  phone: u.phone,
  address: u.address,
  role: u.role === 'pending' ? null : u.role,
  unit_id: u.unitId,
  status: u.status,
  joined_date: u.joinedDate || null,
  auth_provider: u.authProvider,
})

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

export class SupabaseProvider implements DataProvider {
  readonly mode = 'supabase' as const
  private get db() {
    return getSupabase()
  }

  async load(): Promise<PortalData> {
    const [members, ranks, badges, groupings, sessions, attendance, activity, users, custom] =
      await Promise.all([
        this.db.from('members').select('*').order('created_at'),
        this.db.from('rank_history').select('*').order('effective_date'),
        this.db.from('badge_awards').select('*').order('awarded_date'),
        this.db.from('groupings').select('*').order('name'),
        this.db.from('duty_sessions').select('*').order('duty_date', { ascending: false }),
        this.db.from('attendance').select('*'),
        this.db.from('activity_log').select('*').order('at', { ascending: false }).limit(500),
        this.db.from('profiles').select('*'),
        this.db.from('custom_badges').select('*'),
      ])
    for (const r of [members, ranks, badges, groupings, sessions, attendance, activity, users, custom])
      fail(r.error)

    const ranksBy = new Map<string, RankEntry[]>()
    for (const r of ranks.data ?? []) {
      const list = ranksBy.get(r.member_id) ?? []
      list.push({ id: r.id, rank: r.rank, date: r.effective_date, note: r.note ?? undefined })
      ranksBy.set(r.member_id, list)
    }
    const badgesBy = new Map<string, BadgeAward[]>()
    for (const b of badges.data ?? []) {
      const list = badgesBy.get(b.member_id) ?? []
      list.push({ id: b.id, badge: b.badge, year: b.year, date: b.awarded_date })
      badgesBy.set(b.member_id, list)
    }

    return {
      members: (members.data ?? []).map((r) =>
        memberFromRow(r, ranksBy.get(r.id) ?? [], badgesBy.get(r.id) ?? []),
      ),
      groupings: (groupings.data ?? []).map((r) => ({
        id: r.id,
        unitId: r.unit_id,
        name: r.name,
        leaderMemberId: r.leader_member_id,
        createdAt: r.created_at,
      })),
      sessions: (sessions.data ?? []).map((r) => ({
        id: r.id,
        unitId: r.unit_id,
        dutyType: r.duty_type,
        date: r.duty_date,
        time: r.duty_time ?? '17:00',
        status: r.status,
        createdAt: r.created_at,
      })),
      attendance: (attendance.data ?? []).map((r) => ({
        sessionId: r.session_id,
        memberId: r.member_id,
        status: r.status,
      })),
      activity: (activity.data ?? []).map((r) => ({
        id: r.id,
        kind: r.kind,
        action: r.action,
        actorName: r.actor_name,
        target: r.target,
        unitId: r.unit_id,
        details: r.details ?? '',
        timestamp: r.at,
      })),
      users: (users.data ?? []).map(profileFromRow),
      customBadges: (custom.data ?? []).map((r) => ({
        id: r.id,
        unitId: r.unit_id,
        name: r.name,
        createdAt: r.created_at,
      })),
      grCounter: {},
    }
  }

  async createMember(m: Member): Promise<Member> {
    const row: any = memberToRow(m)
    delete row.id // let Postgres assign UUID + GR ID trigger
    const { data, error } = await this.db.from('members').insert(row).select('*').single()
    fail(error)
    return memberFromRow(data, [], [])
  }

  async updateMember(m: Member): Promise<void> {
    const { error } = await this.db.from('members').update(memberToRow(m)).eq('id', m.id)
    fail(error)
  }

  async deleteMember(id: string): Promise<void> {
    fail((await this.db.from('members').delete().eq('id', id)).error)
  }

  async saveGrouping(g: Grouping, isNew: boolean): Promise<void> {
    const row = { unit_id: g.unitId, name: g.name, leader_member_id: g.leaderMemberId }
    if (isNew) fail((await this.db.from('groupings').insert(row)).error)
    else fail((await this.db.from('groupings').update(row).eq('id', g.id)).error)
  }

  async deleteGrouping(id: string): Promise<void> {
    fail((await this.db.from('groupings').delete().eq('id', id)).error)
  }

  async saveSession(s: DutySession, isNew: boolean): Promise<void> {
    const row = {
      unit_id: s.unitId,
      duty_type: s.dutyType,
      duty_date: s.date,
      duty_time: s.time,
      status: s.status,
    }
    if (isNew) fail((await this.db.from('duty_sessions').insert(row)).error)
    else fail((await this.db.from('duty_sessions').update(row).eq('id', s.id)).error)
  }

  async deleteSession(id: string): Promise<void> {
    fail((await this.db.from('duty_sessions').delete().eq('id', id)).error)
  }

  async saveAttendance(sessionId: string, records: AttendanceRecord[], submit: boolean): Promise<void> {
    fail((await this.db.from('attendance').delete().eq('session_id', sessionId)).error)
    if (records.length) {
      fail(
        (
          await this.db.from('attendance').insert(
            records.map((r) => ({ session_id: sessionId, member_id: r.memberId, status: r.status })),
          )
        ).error,
      )
    }
    fail(
      (
        await this.db
          .from('duty_sessions')
          .update({ status: submit ? 'Submitted' : 'Draft' })
          .eq('id', sessionId)
      ).error,
    )
  }

  async addRankEntry(memberId: string, entry: RankEntry): Promise<void> {
    fail(
      (
        await this.db.from('rank_history').insert({
          member_id: memberId,
          rank: entry.rank,
          effective_date: entry.date,
          note: entry.note ?? null,
        })
      ).error,
    )
  }

  async addBadges(memberId: string, awards: BadgeAward[]): Promise<void> {
    fail(
      (
        await this.db.from('badge_awards').insert(
          awards.map((a) => ({
            member_id: memberId,
            badge: a.badge,
            year: a.year,
            awarded_date: a.date,
          })),
        )
      ).error,
    )
  }

  async saveUser(u: UserProfile, isNew: boolean): Promise<void> {
    // New leaders are pre-invited: a profiles row keyed by email is created and
    // linked automatically when they first sign in (see SQL trigger).
    if (isNew) {
      const row: any = profileToRow(u)
      delete row.id
      fail((await this.db.from('profiles').insert(row)).error)
    } else {
      fail((await this.db.from('profiles').update(profileToRow(u)).eq('id', u.id)).error)
    }
  }

  async deleteUser(id: string): Promise<void> {
    fail((await this.db.from('profiles').delete().eq('id', id)).error)
  }

  async addCustomBadge(b: CustomBadge): Promise<void> {
    fail((await this.db.from('custom_badges').insert({ unit_id: b.unitId, name: b.name })).error)
  }

  async logActivity(entry: ActivityEntry): Promise<void> {
    fail(
      (
        await this.db.from('activity_log').insert({
          kind: entry.kind,
          action: entry.action,
          actor_name: entry.actorName,
          target: entry.target,
          unit_id: entry.unitId,
          details: entry.details,
        })
      ).error,
    )
  }
}

export class SupabaseAuth implements AuthApi {
  readonly mode = 'supabase' as const
  private get db() {
    return getSupabase()
  }

  async getSessionUser(): Promise<UserProfile | null> {
    const { data } = await this.db.auth.getUser()
    if (!data.user) return null
    const { data: profile } = await this.db
      .from('profiles')
      .select('*')
      .eq('auth_user_id', data.user.id)
      .maybeSingle()
    if (!profile) {
      // Profile row is created by the auth.users trigger; brief race on first login.
      return {
        id: data.user.id,
        email: data.user.email ?? '',
        fullName: data.user.user_metadata?.full_name ?? data.user.email ?? '',
        fatherName: '', cnic: '', dob: '', phone: '', address: '',
        role: 'pending', unitId: null, status: 'pending', joinedDate: '',
        authProvider: 'google', createdAt: new Date().toISOString(),
      }
    }
    return profileFromRow(profile)
  }

  async signInPassword(email: string, password: string): Promise<UserProfile> {
    const { error } = await this.db.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message)
    const user = await this.getSessionUser()
    if (!user) throw new Error('Signed in, but no profile was found.')
    return user
  }

  async signUp(email: string, password: string, fullName: string) {
    const { data, error } = await this.db.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin },
    })
    if (error) throw new Error(error.message)
    // With email confirmation enabled (Supabase default) there is no session yet.
    if (!data.session) return { needsEmailConfirm: true, user: null }
    return { needsEmailConfirm: false, user: await this.getSessionUser() }
  }

  async signOut(): Promise<void> {
    await this.db.auth.signOut()
  }

  async resetPassword(email: string): Promise<void> {
    const { error } = await this.db.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    })
    if (error) throw new Error(error.message)
  }
}
