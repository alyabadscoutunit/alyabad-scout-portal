import { describe, expect, it } from 'vitest'
import { can, RANKS, roleUnit, TRANSFER_TARGETS, BADGE_CATALOG } from '../constants'
import { scopeData, upcomingSessions, todaySessions } from '../stats'
import { completedYearsOn, decimalAgeOn } from '../util'
import type { DutySession, Member, PortalData } from '../types'

/* ------------------------- RBAC matrix (spec §1) ------------------------- */
describe('RBAC matrix', () => {
  it('Super Admin has everything', () => {
    expect(can('super_admin', 'view_all_units')).toBe(true)
    expect(can('super_admin', 'manage_users')).toBe(true)
    expect(can('super_admin', 'delete_permanent')).toBe(true)
    expect(can('super_admin', 'reset_operational_data')).toBe(true)
    expect(can('super_admin', 'archive_restore')).toBe(true)
  })

  it('Admin: cross-unit operational, but NO user management / delete / reset', () => {
    expect(can('admin', 'view_all_units')).toBe(true)
    expect(can('admin', 'archive_restore')).toBe(true)
    expect(can('admin', 'generate_certificates')).toBe(true)
    expect(can('admin', 'badge_registration')).toBe(true)
    expect(can('admin', 'manage_users')).toBe(false)
    expect(can('admin', 'delete_permanent')).toBe(false)
    expect(can('admin', 'reset_operational_data')).toBe(false)
  })

  it('assistant leaders match their primary leader exactly', () => {
    const caps = [
      'view_all_units', 'delete_permanent', 'manage_users', 'reset_operational_data',
      'archive_restore', 'add_member', 'edit_member', 'manage_groupings',
      'take_attendance', 'update_rank', 'export_reports', 'view_activity',
      'generate_certificates', 'badge_registration',
    ] as const
    for (const [leader, assistant] of [
      ['shaheen_leader', 'assistant_shaheen_leader'],
      ['boy_leader', 'assistant_boy_leader'],
      ['rover_leader', 'assistant_rover_leader'],
    ] as const) {
      for (const cap of caps) expect(can(assistant, cap)).toBe(can(leader, cap))
      expect(roleUnit(assistant)).toBe(roleUnit(leader))
    }
  })

  it('unit leaders are unit-locked and cannot delete or manage users', () => {
    expect(roleUnit('shaheen_leader')).toBe('shaheen')
    expect(roleUnit('boy_leader')).toBe('boy')
    expect(roleUnit('rover_leader')).toBe('rover')
    expect(can('boy_leader', 'view_all_units')).toBe(false)
    expect(can('boy_leader', 'delete_permanent')).toBe(false)
    expect(can('boy_leader', 'manage_users')).toBe(false)
    expect(can('boy_leader', 'archive_restore')).toBe(true)
  })

  it('pending accounts can do nothing', () => {
    expect(can('pending', 'add_member')).toBe(false)
    expect(can('pending', 'view_activity')).toBe(false)
  })
})

/* ----------------- Age-as-of calendar logic (spec §12) ----------------- */
describe('completedYearsOn', () => {
  it('spec example: 8 completed but under 11 on 2026-08-28', () => {
    // born 2018-08-28 → completes 8 exactly on the reference date → eligible
    expect(completedYearsOn('2018-08-28', '2026-08-28')).toBe(8)
    // born 2018-08-29 → still 7 on the reference date → NOT eligible for min 8
    expect(completedYearsOn('2018-08-29', '2026-08-28')).toBe(7)
    // born 2015-08-29 → 10 (has not completed 11) → eligible for max "under 11"
    expect(completedYearsOn('2015-08-29', '2026-08-28')).toBe(10)
    // born 2015-08-28 → completes 11 on the reference date → excluded by "under 11"
    expect(completedYearsOn('2015-08-28', '2026-08-28')).toBe(11)
  })

  it('handles leap-day birthdays and invalid input', () => {
    expect(completedYearsOn('2016-02-29', '2026-02-28')).toBe(9) // birthday not reached
    expect(completedYearsOn('2016-02-29', '2026-03-01')).toBe(10)
    expect(completedYearsOn('', '2026-01-01')).toBeNull()
    expect(completedYearsOn('2030-01-01', '2026-01-01')).toBeNull() // dob after asOf
  })

  it('decimal age is display-only but sane', () => {
    const d = decimalAgeOn('2018-09-20', '2026-08-28')
    expect(d).not.toBeNull()
    expect(d!).toBeGreaterThan(7.9)
    expect(d!).toBeLessThan(8.0)
  })
})

/* ------------------- Ranks & transfers (spec §4, §16) ------------------- */
describe('unit-specific ranks and transfer paths', () => {
  it('each unit has exactly its own ladder', () => {
    expect(RANKS.shaheen).toContain('Shaheen Parwaaz Leader (PL)')
    expect(RANKS.boy).toContain('Scout Senior Patrol Leader (SPL)')
    expect(RANKS.rover).toContain('Rover Leader (RL)')
    expect(RANKS.shaheen).not.toContain('Scout Member')
    expect(RANKS.boy).not.toContain('Rover Member')
    expect(RANKS.rover.length).toBe(6)
  })

  it('transfer progression is Shaheen → Scout → Rover only', () => {
    expect(TRANSFER_TARGETS.shaheen).toEqual(['boy'])
    expect(TRANSFER_TARGETS.boy).toEqual(['rover'])
    expect(TRANSFER_TARGETS.rover).toEqual([])
  })

  it('official badge catalog is categorized per unit', () => {
    for (const unit of ['shaheen', 'boy', 'rover'] as const) {
      const names = BADGE_CATALOG[unit].map((c) => c.name)
      expect(names[0]).toBe('Rank Badges')
      expect(names).toContain('Proficiency – Samaji Nashonuma')
    }
    expect(BADGE_CATALOG.boy.flatMap((c) => c.badges)).toContain('Quaid-e-Azam Scout Badge')
    expect(BADGE_CATALOG.rover.flatMap((c) => c.badges)).toContain('President Rover Scout Badge')
  })
})

/* ---------------- Archive filtering & duty logic (spec §2, §14) ---------------- */
const stubMember = (over: Partial<Member>): Member => ({
  id: 'x', grId: 'GR-2026-0001', fullName: 'Test', fatherName: 'F', cnic: '', dob: '2012-01-01',
  gender: 'Male', bloodGroup: 'O+', phone: '', guardianPhone: '', address: '', email: '',
  unitId: 'boy', groupingId: null, status: 'Active', memberSince: '2024-01-01',
  rankHistory: [], badges: [], groupingHistory: [], transferHistory: [],
  createdAt: '2024-01-01T00:00:00Z', ...over,
})

const stubData = (members: Member[], sessions: DutySession[] = []): PortalData => ({
  members, groupings: [], sessions, attendance: [], activity: [], users: [],
  customBadges: [], customDutyTypes: [], certEvents: [], certRecords: [], grCounter: {},
})

describe('archive soft-delete', () => {
  it('archived members are excluded from scoped active data', () => {
    const data = stubData([
      stubMember({ id: 'a' }),
      stubMember({ id: 'b', archivedAt: '2026-08-01T00:00:00Z', archivedBy: 'Admin' }),
    ])
    const scoped = scopeData(data, null)
    expect(scoped.members.map((m) => m.id)).toEqual(['a'])
    expect(scopeData(data, 'boy').members).toHaveLength(1)
  })
})

describe('upcoming duty logic', () => {
  const today = new Date().toISOString().slice(0, 10)
  const mk = (id: string, date: string, status: DutySession['status']): DutySession => ({
    id, unitId: 'boy', dutyType: 'Weekly Meeting', date, time: '17:00', status, createdAt: '',
  })

  it('today is not upcoming; past is not upcoming; future is', () => {
    const future = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)
    const past = new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10)
    const sessions = [mk('t', today, 'Upcoming'), mk('f', future, 'Upcoming'), mk('p', past, 'Draft')]
    expect(upcomingSessions(sessions).map((s) => s.id)).toEqual(['f'])
    expect(todaySessions(sessions).map((s) => s.id)).toEqual(['t'])
  })
})
