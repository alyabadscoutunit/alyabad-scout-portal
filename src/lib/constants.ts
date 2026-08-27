import type { Role, Unit, UnitId } from './types'

export const UNITS: Unit[] = [
  { id: 'shaheen', name: 'Shaheen Scouts', ageRange: '6–11 years', groupingLabel: 'Parwaaz', icon: '⛺' },
  { id: 'boy', name: 'Boy Scouts', ageRange: '11–17 years', groupingLabel: 'Patrol', icon: '⚜' },
  { id: 'rover', name: 'Rover Scouts', ageRange: '17–25 years', groupingLabel: 'Patrol', icon: '⌂' },
]

export const unitById = (id: UnitId | null | undefined): Unit | undefined =>
  UNITS.find((u) => u.id === id)

export const unitName = (id: UnitId | null | undefined): string => unitById(id)?.name ?? '—'

/* ------------------------------------------------------------------ */
/* Rank ladders — hardcoded per unit. Edit these lists as needed.      */
/* ------------------------------------------------------------------ */
export const RANKS: Record<UnitId, string[]> = {
  shaheen: [
    'Shaheen Member',
    'Ibtidai Shaheen',
    'Duwam Shaheen',
    'Awal Shaheen',
    'Quaid Shaheen',
  ],
  boy: [
    'Member Badge',
    'Tenderfoot (Ibtidai)',
    'Second Class (Duwam)',
    'First Class (Awal)',
    'Shahbaz Scout',
    'Quaid-e-Azam Scout',
  ],
  rover: [
    'Rover Recruit',
    'Rover Mate',
    'Rover Scout',
    'Senior Rover',
    'Baden-Powell Award',
  ],
}

/* ------------------------------------------------------------------ */
/* Proficiency badge catalogs — hardcoded per unit.                    */
/* Custom badges added in the portal are appended to these.            */
/* ------------------------------------------------------------------ */
export const BADGES: Record<UnitId, string[]> = {
  shaheen: [
    'Collector',
    'Artist',
    'Athlete',
    'Book Reader',
    'Gardener',
    'Toy Maker',
    'Observer',
    'Team Player',
    'Home Helper',
    'Safety Badge',
  ],
  boy: [
    'First Aid',
    'Cooking',
    'Camping',
    'Map Reading',
    'Signalling',
    'Pioneering',
    'Swimming',
    'Cyclist',
    'Pathfinder',
    'Firefighter',
    'Community Service',
    'Nature Study',
    'Citizenship',
    'Ambulance Man',
    'Handyman',
    'Interpreter',
  ],
  rover: [
    'Rover Service',
    'Community Development',
    'Disaster Management',
    'Leadership',
    'Public Health',
    'Environment Conservation',
    'Blood Donor',
    'Civil Defence',
    'Project Management',
    'Rambler',
  ],
}

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']

/* ------------------------------------------------------------------ */
/* Roles                                                                */
/* ------------------------------------------------------------------ */
export interface RoleMeta {
  label: string
  unitId: UnitId | null
  isAssistant: boolean
}

export const ROLE_META: Record<Role, RoleMeta> = {
  super_admin: { label: 'Super Admin', unitId: null, isAssistant: false },
  shaheen_leader: { label: 'Shaheen Unit Leader', unitId: 'shaheen', isAssistant: false },
  assistant_shaheen_leader: { label: 'Assistant Shaheen Unit Leader', unitId: 'shaheen', isAssistant: true },
  boy_leader: { label: 'Scout Unit Leader', unitId: 'boy', isAssistant: false },
  assistant_boy_leader: { label: 'Assistant Scout Unit Leader', unitId: 'boy', isAssistant: true },
  rover_leader: { label: 'Rover Unit Leader', unitId: 'rover', isAssistant: false },
  assistant_rover_leader: { label: 'Assistant Rover Unit Leader', unitId: 'rover', isAssistant: true },
  pending: { label: 'Pending approval', unitId: null, isAssistant: false },
}

export const ASSIGNABLE_ROLES: Role[] = [
  'super_admin',
  'shaheen_leader',
  'assistant_shaheen_leader',
  'boy_leader',
  'assistant_boy_leader',
  'rover_leader',
  'assistant_rover_leader',
]

export const roleLabel = (role: Role): string => ROLE_META[role]?.label ?? role

/** The unit a role is locked to (null = organization-wide). */
export const roleUnit = (role: Role): UnitId | null => ROLE_META[role]?.unitId ?? null

export type Capability =
  | 'view_all_units'
  | 'delete_member'
  | 'manage_users'
  | 'add_member'
  | 'edit_member'
  | 'manage_groupings'
  | 'take_attendance'
  | 'update_rank'
  | 'export_reports'
  | 'view_activity'

export function can(role: Role, capability: Capability): boolean {
  if (role === 'pending') return false
  const admin = role === 'super_admin'
  switch (capability) {
    case 'view_all_units':
    case 'delete_member':
    case 'manage_users':
      return admin
    default:
      return true
  }
}
