import { createClient, type SupabaseClient } from '@supabase/supabase-js'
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
import type { AuthApi, DataProvider } from './provider'

/**
 * Production backend: Supabase (Postgres + Auth + RLS).
 * Schema lives in supabase/migrations/ (0001 base, 0002 enhancement).
 * RLS scopes every query server-side — a unit leader's SELECT only ever
 * returns their unit's rows; admins get cross-unit operational access;
 * user management, permanent deletes and the operational reset are
 * enforced as super-admin-only in policies and RPCs.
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

const memberFromRow = (
  r: any,
  ranks: RankEntry[],
  badges: BadgeAward[],
  groupingHistory: GroupingChange[],
  transferHistory: TransferRecord[],
): Member => ({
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
  email: r.email ?? '',
  religion: r.religion ?? '',
  school: r.school ?? '',
  unitId: r.unit_id,
  groupingId: r.grouping_id,
  status: r.status,
  memberSince: r.member_since ?? '',
  photoDataUrl: r.photo_data_url ?? undefined,
  document: r.doc_name
    ? { name: r.doc_name, type: r.doc_type ?? '', dataUrl: r.doc_data_url ?? undefined }
    : undefined,
  rankHistory: ranks,
  badges,
  groupingHistory,
  transferHistory,
  archivedAt: r.archived_at,
  archivedBy: r.archived_by,
  archiveReason: r.archive_reason,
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
  email: m.email,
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
  archived_at: m.archivedAt ?? null,
  archived_by: m.archivedBy ?? null,
  archive_reason: m.archiveReason ?? null,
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
  isPrimary: r.is_primary ?? false,
  document: r.doc_name
    ? { name: r.doc_name, type: r.doc_type ?? '', dataUrl: r.doc_data_url ?? undefined }
    : undefined,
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
  doc_name: u.document?.name ?? null,
  doc_type: u.document?.type ?? null,
  doc_data_url: u.document?.dataUrl ?? null,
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
    const [
      members, ranks, badges, groupings, sessions, attendance, activity, users,
      custom, customDuty, groupingHist, transfers, certEvents, certRecords,
    ] = await Promise.all([
      this.db.from('members').select('*').order('created_at'),
      this.db.from('rank_history').select('*').order('effective_date'),
      this.db.from('badge_awards').select('*').order('awarded_date'),
      this.db.from('groupings').select('*').order('name'),
      this.db.from('duty_sessions').select('*').order('duty_date', { ascending: false }),
      this.db.from('attendance').select('*'),
      this.db.from('activity_log').select('*').order('at', { ascending: false }).limit(500),
      this.db.from('profiles').select('*'),
      this.db.from('custom_badges').select('*'),
      this.db.from('custom_duty_types').select('*'),
      this.db.from('grouping_history').select('*').order('effective_date'),
      this.db.from('transfer_history').select('*').order('effective_date'),
      this.db.from('certificate_events').select('*').order('event_date', { ascending: false }),
      this.db.from('certificates').select('*').order('generated_at', { ascending: false }),
    ])
    for (const r of [members, ranks, badges, groupings, sessions, attendance, activity, users,
      custom, customDuty, groupingHist, transfers, certEvents, certRecords])
      fail(r.error)

    const groupBy = <T,>(rows: any[], map: (r: any) => T): Map<string, T[]> => {
      const out = new Map<string, T[]>()
      for (const r of rows) {
        const list = out.get(r.member_id) ?? []
        list.push(map(r))
        out.set(r.member_id, list)
      }
      return out
    }

    const ranksBy = groupBy<RankEntry>(ranks.data ?? [], (r) => ({
      id: r.id, rank: r.rank, date: r.effective_date, unitId: r.unit_id ?? undefined,
      prevRank: r.prev_rank ?? undefined, actorName: r.actor_name ?? undefined, note: r.note ?? undefined,
    }))
    const badgesBy = groupBy<BadgeAward>(badges.data ?? [], (b) => ({
      id: b.id, badge: b.badge, year: b.year, date: b.awarded_date, category: b.category ?? undefined,
    }))
    const ghBy = groupBy<GroupingChange>(groupingHist.data ?? [], (g) => ({
      id: g.id, fromGrouping: g.from_grouping ?? '', toGrouping: g.to_grouping ?? '',
      unitId: g.unit_id, date: g.effective_date, actorName: g.actor_name ?? '', note: g.note ?? undefined,
    }))
    const trBy = groupBy<TransferRecord>(transfers.data ?? [], (t) => ({
      id: t.id, fromUnit: t.from_unit, toUnit: t.to_unit, date: t.effective_date,
      actorName: t.actor_name ?? '', fromRank: t.from_rank ?? '', toRank: t.to_rank ?? '', note: t.note ?? undefined,
    }))

    return {
      members: (members.data ?? []).map((r) =>
        memberFromRow(r, ranksBy.get(r.id) ?? [], badgesBy.get(r.id) ?? [],
          ghBy.get(r.id) ?? [], trBy.get(r.id) ?? []),
      ),
      groupings: (groupings.data ?? []).map((r) => ({
        id: r.id, unitId: r.unit_id, name: r.name, leaderMemberId: r.leader_member_id,
        archivedAt: r.archived_at, archivedBy: r.archived_by, createdAt: r.created_at,
      })),
      sessions: (sessions.data ?? []).map((r) => ({
        id: r.id, unitId: r.unit_id, dutyType: r.duty_type, date: r.duty_date,
        time: r.duty_time ?? '17:00', status: r.status, createdAt: r.created_at,
      })),
      attendance: (attendance.data ?? []).map((r) => ({
        sessionId: r.session_id, memberId: r.member_id, status: r.status,
      })),
      activity: (activity.data ?? []).map((r) => ({
        id: r.id, kind: r.kind, action: r.action, actorName: r.actor_name,
        target: r.target, unitId: r.unit_id, details: r.details ?? '', timestamp: r.at,
      })),
      users: (users.data ?? []).map(profileFromRow),
      customBadges: (custom.data ?? []).map((r) => ({
        id: r.id, unitId: r.unit_id, name: r.name, category: r.category ?? undefined, createdAt: r.created_at,
      })),
      customDutyTypes: (customDuty.data ?? []).map((r) => ({
        id: r.id, name: r.name, createdBy: r.created_by ?? '', createdAt: r.created_at,
      })),
      certEvents: (certEvents.data ?? []).map((r) => ({
        id: r.id, name: r.name, date: r.event_date, unitId: r.unit_id,
        createdBy: r.created_by ?? '', createdAt: r.created_at,
      })),
      certRecords: (certRecords.data ?? []).map((r) => ({
        id: r.id, eventId: r.event_id, memberId: r.member_id, memberName: r.member_name ?? '',
        generatedBy: r.generated_by ?? '', generatedAt: r.generated_at,
      })),
      grCounter: {},
    }
  }

  async createMember(m: Member): Promise<Member> {
    const row: any = memberToRow(m)
    delete row.id // let Postgres assign UUID + GR ID trigger
    const { data, error } = await this.db.from('members').insert(row).select('*').single()
    fail(error)
    return memberFromRow(data, [], [], [], [])
  }

  async updateMember(m: Member): Promise<void> {
    const { error } = await this.db.from('members').update(memberToRow(m)).eq('id', m.id)
    fail(error)
  }

  async deleteMember(id: string): Promise<void> {
    fail((await this.db.from('members').delete().eq('id', id)).error)
  }

  async saveGrouping(g: Grouping, isNew: boolean): Promise<void> {
    const row = {
      unit_id: g.unitId, name: g.name, leader_member_id: g.leaderMemberId,
      archived_at: g.archivedAt ?? null, archived_by: g.archivedBy ?? null,
    }
    if (isNew) fail((await this.db.from('groupings').insert(row)).error)
    else fail((await this.db.from('groupings').update(row).eq('id', g.id)).error)
  }

  async deleteGrouping(id: string): Promise<void> {
    fail((await this.db.from('groupings').delete().eq('id', id)).error)
  }

  async saveSession(s: DutySession, isNew: boolean): Promise<void> {
    const row = {
      unit_id: s.unitId, duty_type: s.dutyType, duty_date: s.date,
      duty_time: s.time, status: s.status,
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
          unit_id: entry.unitId ?? null,
          prev_rank: entry.prevRank ?? null,
          actor_name: entry.actorName ?? null,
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
            member_id: memberId, badge: a.badge, year: a.year,
            awarded_date: a.date, category: a.category ?? null,
          })),
        )
      ).error,
    )
  }

  async addGroupingChange(memberId: string, c: GroupingChange): Promise<void> {
    fail(
      (
        await this.db.from('grouping_history').insert({
          member_id: memberId, from_grouping: c.fromGrouping, to_grouping: c.toGrouping,
          unit_id: c.unitId, effective_date: c.date, actor_name: c.actorName, note: c.note ?? null,
        })
      ).error,
    )
  }

  async addTransfer(memberId: string, t: TransferRecord): Promise<void> {
    fail(
      (
        await this.db.from('transfer_history').insert({
          member_id: memberId, from_unit: t.fromUnit, to_unit: t.toUnit,
          effective_date: t.date, actor_name: t.actorName,
          from_rank: t.fromRank, to_rank: t.toRank, note: t.note ?? null,
        })
      ).error,
    )
  }

  async saveUser(u: UserProfile, isNew: boolean): Promise<void> {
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
    fail(
      (
        await this.db.from('custom_badges').insert({
          unit_id: b.unitId, name: b.name, category: b.category ?? null,
        })
      ).error,
    )
  }

  async addCustomDutyType(t: CustomDutyType): Promise<void> {
    fail((await this.db.from('custom_duty_types').insert({ name: t.name, created_by: t.createdBy })).error)
  }

  async saveCertEvent(e: CertificateEvent, isNew: boolean): Promise<void> {
    const row = { name: e.name, event_date: e.date, unit_id: e.unitId, created_by: e.createdBy }
    if (isNew) fail((await this.db.from('certificate_events').insert(row)).error)
    else fail((await this.db.from('certificate_events').update(row).eq('id', e.id)).error)
  }

  async deleteCertEvent(id: string): Promise<void> {
    fail((await this.db.from('certificate_events').delete().eq('id', id)).error)
  }

  async addCertRecords(records: CertificateRecord[]): Promise<void> {
    fail(
      (
        await this.db.from('certificates').insert(
          records.map((r) => ({
            event_id: r.eventId, member_id: r.memberId,
            member_name: r.memberName, generated_by: r.generatedBy,
          })),
        )
      ).error,
    )
  }

  async resetOperationalData(confirmationPhrase: string): Promise<void> {
    // SECURITY DEFINER RPC: verifies primary-super-admin + phrase server-side.
    const { error } = await this.db.rpc('reset_operational_data', {
      confirmation: confirmationPhrase,
    })
    fail(error)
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
        authProvider: 'password', createdAt: new Date().toISOString(),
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

/**
 * Sends a 6-digit email OTP to the signed-in Super Admin for re-authentication
 * before the protected operational reset (spec §3).
 */
export async function sendReauthOtp(email: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  })
  if (error) throw new Error(error.message)
}

export async function verifyReauthOtp(email: string, token: string): Promise<void> {
  const { error } = await getSupabase().auth.verifyOtp({ email, token, type: 'email' })
  if (error) throw new Error(error.message)
}
