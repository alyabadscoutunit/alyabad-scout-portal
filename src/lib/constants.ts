import type { Role, Unit, UnitId } from './types'

export const UNITS: Unit[] = [
  { id: 'shaheen', name: 'Shaheen Scouts', ageRange: '6–11 years', groupingLabel: 'Parwaaz', icon: '⛺' },
  { id: 'boy', name: 'Scouts', ageRange: '11–17 years', groupingLabel: 'Patrol', icon: '⚜' },
  { id: 'rover', name: 'Rover Scouts', ageRange: '17–25 years', groupingLabel: 'Patrol', icon: '⌂' },
]

export const unitById = (id: UnitId | null | undefined): Unit | undefined =>
  UNITS.find((u) => u.id === id)

export const unitName = (id: UnitId | null | undefined): string => unitById(id)?.name ?? '—'

/** Allowed unit-progression transfers (FR §16): Shaheen → Scout → Rover. */
export const TRANSFER_TARGETS: Record<UnitId, UnitId[]> = {
  shaheen: ['boy'],
  boy: ['rover'],
  rover: [],
}

/* ------------------------------------------------------------------ */
/* Member rank ladders — unit-specific (spec §4).                      */
/* ------------------------------------------------------------------ */
export const RANKS: Record<UnitId, string[]> = {
  shaheen: [
    'Shaheen Member',
    'Shaheen Assistant Parwaaz Leader (APL)',
    'Shaheen Parwaaz Leader (PL)',
    'Shaheen Senior Parwaaz Leader (SPL)',
  ],
  boy: [
    'Scout Member',
    'Scout Assistant Patrol Leader (APL)',
    'Scout Patrol Leader (PL)',
    'Scout Senior Patrol Leader (SPL)',
  ],
  rover: [
    'Rover Member',
    'Rover Assistant Patrol Leader (APL)',
    'Rover Patrol Leader (PL)',
    'Rover Senior Patrol Leader (SPL)',
    'Assistant Rover Leader (ARL)',
    'Rover Leader (RL)',
  ],
}

/* ------------------------------------------------------------------ */
/* Official badge catalog — Pakistan Scouts Rank & Proficiency Badges.  */
/* Source: Pakistan_Scouts_Rank_and_Proficiency_Badges document.        */
/* Custom badges added in the portal are appended per unit at runtime.  */
/* ------------------------------------------------------------------ */
export interface BadgeCategory {
  name: string
  badges: string[]
}

export const BADGE_CATALOG: Record<UnitId, BadgeCategory[]> = {
  shaheen: [
    {
      name: 'Rank Badges',
      badges: ['Membership Badge', 'Pehla Sitara', 'Doosra Sitara', 'Teesra Sitara', 'Allama Iqbal Scout Badge'],
    },
    {
      name: 'Proficiency – Ruhani Nashonuma',
      badges: ['Husn-e-Qiraat', 'Husn-e-Khwani', 'Seerat-e-Tayyaba', 'Akhlaqiyat'],
    },
    {
      name: 'Proficiency – Zehni Nashonuma',
      badges: [
        'Musawwari', 'Model Saazi', 'Tafreeh', 'Computer', 'Nishana Baazi', 'Fun-e-Taqreer',
        'Khattati', 'Cooking', 'Aero Modelling', 'Patang Baazi', 'Mushahida', 'Mosiqi', 'Kahani Likhna',
      ],
    },
    {
      name: 'Proficiency – Jismani Nashonuma',
      badges: ['Hifzan-e-Sehat', 'Tairaki', 'Khel'],
    },
    {
      name: 'Proficiency – Samaji Nashonuma',
      badges: [
        'Dosti', 'Shehriyat', 'Samaji Khidmat', 'Ghar Ka Maawan', 'Rahnuma',
        'Ibtidai Tibbi Imdad', 'Emergency Response',
      ],
    },
  ],
  boy: [
    {
      name: 'Rank Badges',
      badges: ['Membership Badge', 'Ittehad Badge', 'Tanzeem Badge', 'Yaqeen Badge', 'Quaid-e-Azam Scout Badge'],
    },
    {
      name: 'Proficiency – Ruhani Nashonuma',
      badges: [
        'Husn-e-Qiraat', 'Sirat-e-Mustaqeem', 'Husn-e-Naat Khwani', 'Dastoor-e-Muslim',
        'Uswa-e-Hasana', 'Akhlaqiyat',
      ],
    },
    {
      name: 'Proficiency – Zehni Nashonuma',
      badges: [
        'Art', 'Collection', 'Tafreeh', 'Guriyaan Banane Ka Fun', 'Jild Saazi', 'Carpenter',
        'Electricity', 'Dhat Kaari', 'Tailoring', 'Camping', 'Khana Pakana', 'Cycling',
        'Kitab Beeni', 'Trekking', 'Ziraat', 'Chob Kaari', 'Swimming', 'Ghar Sawari',
        'Computer', 'Painting', 'Tarjuma', "Me'maari", 'Electronics', 'Air Sports',
        'Aero Modelling', 'Archery', 'Maloomat-e-Aama', 'Murgh Baazi / Poultry',
        'Khut-o-Kitabah', 'Dairy Farming', 'Geriyaan Palna', 'Photography', 'Khattati',
      ],
    },
    {
      name: 'Proficiency – Jismani Nashonuma',
      badges: [
        'Hifzan-e-Sehat', 'Tairaki', 'Khel', 'Martial Arts', 'Nishana Baazi',
        'Watermanship / Water Sports', 'Hiking', 'Teer Andazi', 'Kashti Rani', 'Judo',
        'Ghar Sawari', 'Koocha Baazi',
      ],
    },
    {
      name: 'Proficiency – Samaji Nashonuma',
      badges: [
        'Ibtidai Tibbi Imdad', 'Awami Sehat', 'Gharelu Shehriyat', 'Dosti', 'Gharelu Muashrat',
        'Shehri Difa', 'Tahaffuz-e-Mahaul', 'Alami Saqafati', 'Insaniyat', 'Rescue',
        'Khusoosi Afrad Ki Dekh Bhaal', 'Qaumi Shehriyat', 'Fire Safety', 'Fireman Ship',
        'Rahbar', 'Alami Shehriyat', 'Muasharti Khidmat', 'Muasharti Shehriyat',
        'Hospital Work', 'Emergency Response',
      ],
    },
  ],
  rover: [
    {
      name: 'Rank Badges',
      badges: ['Membership Badge', 'Hamdam Badge', 'Istiqlal Badge', 'President Rover Scout Badge'],
    },
    {
      name: 'Proficiency – Ruhani Nashonuma',
      badges: ['Sadaqat', 'Akhlaqiyat'],
    },
    {
      name: 'Proficiency – Zehni Nashonuma',
      badges: ['Air Safety', 'Computer', 'Driving', 'Aeromodelling'],
    },
    {
      name: 'Proficiency – Jismani Nashonuma',
      badges: ['Tairaki', 'Cycling', 'Kashti Rani', 'Koocha Baazi'],
    },
    {
      name: 'Proficiency – Samaji Nashonuma',
      badges: [
        'Khwandagi', 'Sehat-o-Safai', 'Nashay Se Bachao', 'Tahaffuz-e-Mahaul', 'Shehri Kaari',
        'Haqeeqi Tibbi Imdadi', 'Rover Instructor', 'Shehri Difa', 'Awami Sehat', 'Emergency Response',
      ],
    },
  ],
}

/** Flat list of all official badges for a unit. */
export const officialBadges = (unitId: UnitId): string[] =>
  BADGE_CATALOG[unitId].flatMap((c) => c.badges)

export const CUSTOM_BADGE_CATEGORY = 'Custom Badges'

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']

/* ------------------------------------------------------------------ */
/* Roles & permission matrix (spec §1)                                 */
/*                                                                     */
/* | Capability                | SuperAdmin | Admin | Leaders/Assts |  */
/* |---------------------------|-----------|-------|----------------|  */
/* | View/operate all units    | yes       | yes   | own unit only  |  */
/* | Manage users & approvals  | yes       | no    | no             |  */
/* | User Access / Settings    | yes       | no    | no             |  */
/* | Permanent delete          | yes       | no    | no             |  */
/* | Reset operational data    | primary   | no    | no             |  */
/* | Archive / restore         | yes       | yes   | own unit       |  */
/* | Members/attendance/ranks/ | yes       | yes   | own unit       |  */
/* |  badges/reports/cards/    |           |       |                |  */
/* |  certificates/badge-reg   |           |       |                |  */
/* Assistants have IDENTICAL permissions to their primary leader.      */
/* ------------------------------------------------------------------ */
export interface RoleMeta {
  label: string
  unitId: UnitId | null
  isAssistant: boolean
}

export const ROLE_META: Record<Role, RoleMeta> = {
  super_admin: { label: 'Super Admin', unitId: null, isAssistant: false },
  admin: { label: 'Admin', unitId: null, isAssistant: false },
  shaheen_leader: { label: 'Shaheen Scout Leader', unitId: 'shaheen', isAssistant: false },
  assistant_shaheen_leader: { label: 'Assistant Shaheen Scout Leader', unitId: 'shaheen', isAssistant: true },
  boy_leader: { label: 'Scout Leader', unitId: 'boy', isAssistant: false },
  assistant_boy_leader: { label: 'Assistant Scout Leader', unitId: 'boy', isAssistant: true },
  rover_leader: { label: 'Rover Leader', unitId: 'rover', isAssistant: false },
  assistant_rover_leader: { label: 'Assistant Rover Leader', unitId: 'rover', isAssistant: true },
  pending: { label: 'Pending approval', unitId: null, isAssistant: false },
}

export const ASSIGNABLE_ROLES: Role[] = [
  'super_admin',
  'admin',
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
  | 'delete_permanent'
  | 'manage_users'
  | 'reset_operational_data'
  | 'archive_restore'
  | 'add_member'
  | 'edit_member'
  | 'manage_groupings'
  | 'take_attendance'
  | 'update_rank'
  | 'export_reports'
  | 'view_activity'
  | 'generate_certificates'
  | 'badge_registration'

export function can(role: Role, capability: Capability): boolean {
  if (role === 'pending') return false
  switch (capability) {
    case 'view_all_units':
      return role === 'super_admin' || role === 'admin'
    case 'delete_permanent':
    case 'manage_users':
    case 'reset_operational_data':
      return role === 'super_admin'
    default:
      return true
  }
}
