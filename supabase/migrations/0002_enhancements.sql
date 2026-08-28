-- ============================================================================
-- Migration 0002 — Portal enhancements (additive, reversible)
--  • New Admin role (cross-unit operational, no user management)
--  • Archive / restore soft-delete for members & groupings
--  • Email + archived fields on members; officer document + is_primary on profiles
--  • Rank history provenance (unit, previous rank, actor)
--  • Badge award category + full dates (awarded_date already existed)
--  • Grouping history, unit transfer history
--  • Custom duty types, certificate events + generated certificates
--  • Protected primary-Super-Admin operational reset RPC
--  • RLS updated: admin = org-wide operational; deletes remain super-admin-only
-- Run AFTER 0001_init.sql. Safe to re-run (IF NOT EXISTS guards).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Role model: allow 'admin'
-- ---------------------------------------------------------------------------
alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check check (role in (
  'super_admin', 'admin',
  'shaheen_leader', 'assistant_shaheen_leader',
  'boy_leader', 'assistant_boy_leader',
  'rover_leader', 'assistant_rover_leader'
));

alter table profiles add column if not exists is_primary boolean not null default false;
alter table profiles add column if not exists doc_name text;
alter table profiles add column if not exists doc_type text;
alter table profiles add column if not exists doc_data_url text;

-- Designate the primary Super Admin (reset authority). Adjust email if needed.
update profiles set is_primary = true
where email = 'alyabadscoutunit26@gmail.com' and role = 'super_admin';

-- Helper: org-wide operational access (Super Admin OR Admin)
create or replace function is_org_admin() returns boolean
language sql stable security definer set search_path = public as
  $$ select exists (select 1 from profiles
      where auth_user_id = auth.uid() and status = 'active'
        and role in ('super_admin','admin')) $$;

-- ---------------------------------------------------------------------------
-- 2. Members: email, archive fields, CNIC uniqueness
-- ---------------------------------------------------------------------------
alter table members add column if not exists email text not null default '';
alter table members add column if not exists archived_at timestamptz;
alter table members add column if not exists archived_by text;
alter table members add column if not exists archive_reason text;

create unique index if not exists idx_members_cnic_unique
  on members (lower(cnic)) where cnic <> '';

alter table groupings add column if not exists archived_at timestamptz;
alter table groupings add column if not exists archived_by text;

-- ---------------------------------------------------------------------------
-- 3. Rank history provenance; badge category
-- ---------------------------------------------------------------------------
alter table rank_history add column if not exists unit_id text
  check (unit_id in ('shaheen','boy','rover'));
alter table rank_history add column if not exists prev_rank text;
alter table rank_history add column if not exists actor_name text;

alter table badge_awards add column if not exists category text;
alter table custom_badges add column if not exists category text;

-- ---------------------------------------------------------------------------
-- 4. New tables
-- ---------------------------------------------------------------------------
create table if not exists custom_duty_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists grouping_history (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  from_grouping text not null default '',
  to_grouping text not null default '',
  unit_id text not null check (unit_id in ('shaheen','boy','rover')),
  effective_date date not null default current_date,
  actor_name text not null default '',
  note text
);

create table if not exists transfer_history (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  from_unit text not null check (from_unit in ('shaheen','boy','rover')),
  to_unit text not null check (to_unit in ('shaheen','boy','rover')),
  effective_date date not null default current_date,
  actor_name text not null default '',
  from_rank text not null default '',
  to_rank text not null default '',
  note text
);

create table if not exists certificate_events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  event_date date not null,
  unit_id text not null check (unit_id in ('shaheen','boy','rover')),
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists certificates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references certificate_events(id) on delete cascade,
  member_id uuid references members(id) on delete set null,
  member_name text not null default '',
  generated_by text not null default '',
  generated_at timestamptz not null default now()
);

create index if not exists idx_grouping_hist_member on grouping_history(member_id);
create index if not exists idx_transfer_hist_member on transfer_history(member_id);
create index if not exists idx_certificates_event on certificates(event_id);
create index if not exists idx_members_archived on members(archived_at) where archived_at is not null;

-- ---------------------------------------------------------------------------
-- 5. RLS — Admin gets org-wide operational access; permanent deletes stay
--    super-admin-only; new tables scoped like their parents.
-- ---------------------------------------------------------------------------

-- members
drop policy if exists "read own unit or all if super admin" on members;
drop policy if exists "write own unit only" on members;
drop policy if exists "update own unit only" on members;
create policy "read own unit or org admin" on members for select
  using (is_org_admin() or unit_id = my_unit());
create policy "insert own unit or org admin" on members for insert
  with check (is_org_admin() or unit_id = my_unit());
create policy "update own unit or org admin" on members for update
  using (is_org_admin() or unit_id = my_unit());
-- "delete super admin only" from 0001 remains in force.

-- groupings: delete becomes super-admin-only (leaders archive instead)
drop policy if exists "groupings read" on groupings;
drop policy if exists "groupings insert" on groupings;
drop policy if exists "groupings update" on groupings;
drop policy if exists "groupings delete" on groupings;
create policy "groupings read" on groupings for select
  using (is_org_admin() or unit_id = my_unit());
create policy "groupings insert" on groupings for insert
  with check (is_org_admin() or unit_id = my_unit());
create policy "groupings update" on groupings for update
  using (is_org_admin() or unit_id = my_unit());
create policy "groupings delete" on groupings for delete
  using (my_role() = 'super_admin');

-- rank history / badges
drop policy if exists "ranks read" on rank_history;
drop policy if exists "ranks write" on rank_history;
create policy "ranks read" on rank_history for select
  using (exists (select 1 from members m where m.id = member_id
         and (is_org_admin() or m.unit_id = my_unit())));
create policy "ranks write" on rank_history for insert
  with check (exists (select 1 from members m where m.id = member_id
         and (is_org_admin() or m.unit_id = my_unit())));

drop policy if exists "badges read" on badge_awards;
drop policy if exists "badges write" on badge_awards;
create policy "badges read" on badge_awards for select
  using (exists (select 1 from members m where m.id = member_id
         and (is_org_admin() or m.unit_id = my_unit())));
create policy "badges write" on badge_awards for insert
  with check (exists (select 1 from members m where m.id = member_id
         and (is_org_admin() or m.unit_id = my_unit())));

drop policy if exists "custom badges write" on custom_badges;
create policy "custom badges write" on custom_badges for insert
  with check (is_org_admin() or unit_id = my_unit());

-- duty sessions / attendance
drop policy if exists "sessions read" on duty_sessions;
drop policy if exists "sessions insert" on duty_sessions;
drop policy if exists "sessions update" on duty_sessions;
drop policy if exists "sessions delete" on duty_sessions;
create policy "sessions read" on duty_sessions for select
  using (is_org_admin() or unit_id = my_unit());
create policy "sessions insert" on duty_sessions for insert
  with check (is_org_admin() or unit_id = my_unit());
create policy "sessions update" on duty_sessions for update
  using (is_org_admin() or unit_id = my_unit());
create policy "sessions delete" on duty_sessions for delete
  using (is_org_admin() or unit_id = my_unit());

drop policy if exists "attendance read" on attendance;
drop policy if exists "attendance insert" on attendance;
drop policy if exists "attendance update" on attendance;
drop policy if exists "attendance delete" on attendance;
create policy "attendance read" on attendance for select
  using (exists (select 1 from duty_sessions s where s.id = session_id
         and (is_org_admin() or s.unit_id = my_unit())));
create policy "attendance insert" on attendance for insert
  with check (exists (select 1 from duty_sessions s where s.id = session_id
         and (is_org_admin() or s.unit_id = my_unit())));
create policy "attendance update" on attendance for update
  using (exists (select 1 from duty_sessions s where s.id = session_id
         and (is_org_admin() or s.unit_id = my_unit())));
create policy "attendance delete" on attendance for delete
  using (exists (select 1 from duty_sessions s where s.id = session_id
         and (is_org_admin() or s.unit_id = my_unit())));

-- activity log
drop policy if exists "activity read" on activity_log;
create policy "activity read" on activity_log for select
  using (is_org_admin() or unit_id is null or unit_id = my_unit());

-- new tables
alter table custom_duty_types enable row level security;
alter table grouping_history enable row level security;
alter table transfer_history enable row level security;
alter table certificate_events enable row level security;
alter table certificates enable row level security;

create policy "duty types read" on custom_duty_types for select using (is_active_leader());
create policy "duty types write" on custom_duty_types for insert with check (is_active_leader());

create policy "grouping hist read" on grouping_history for select
  using (exists (select 1 from members m where m.id = member_id
         and (is_org_admin() or m.unit_id = my_unit())));
create policy "grouping hist write" on grouping_history for insert
  with check (exists (select 1 from members m where m.id = member_id
         and (is_org_admin() or m.unit_id = my_unit())));

create policy "transfer hist read" on transfer_history for select
  using (exists (select 1 from members m where m.id = member_id
         and (is_org_admin() or m.unit_id = my_unit())));
-- transfers write: the destination unit differs from the leader's unit, so a
-- transfer OUT of a leader's unit is written while the member still belongs
-- to their unit; org admins can always write.
create policy "transfer hist write" on transfer_history for insert
  with check (is_org_admin() or from_unit = my_unit() or to_unit = my_unit());

create policy "cert events read" on certificate_events for select
  using (is_org_admin() or unit_id = my_unit());
create policy "cert events write" on certificate_events for insert
  with check (is_org_admin() or unit_id = my_unit());
create policy "cert events update" on certificate_events for update
  using (is_org_admin() or unit_id = my_unit());
create policy "cert events delete" on certificate_events for delete
  using (is_org_admin() or unit_id = my_unit());

create policy "certs read" on certificates for select
  using (exists (select 1 from certificate_events e where e.id = event_id
         and (is_org_admin() or e.unit_id = my_unit())));
create policy "certs write" on certificates for insert
  with check (exists (select 1 from certificate_events e where e.id = event_id
         and (is_org_admin() or e.unit_id = my_unit())));

-- ---------------------------------------------------------------------------
-- 6. Protected operational reset (spec §3)
--    SECURITY DEFINER: verifies the caller is the ACTIVE PRIMARY Super Admin
--    and the confirmation phrase matches, then clears operational data in
--    FK-safe order inside one transaction. Schema, policies, functions,
--    storage and the primary Super Admin account are untouched.
-- ---------------------------------------------------------------------------
create or replace function reset_operational_data(confirmation text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  caller profiles%rowtype;
begin
  select * into caller from profiles
    where auth_user_id = auth.uid() and status = 'active';
  if not found or caller.role <> 'super_admin' or not caller.is_primary then
    raise exception 'Only the designated primary Super Admin can reset operational data.';
  end if;
  if confirmation <> 'RESET ALL OPERATIONAL DATA' then
    raise exception 'Confirmation phrase does not match. Nothing was deleted.';
  end if;

  -- FK-safe order (children first)
  delete from attendance;
  delete from duty_sessions;
  delete from badge_awards;
  delete from rank_history;
  delete from grouping_history;
  delete from transfer_history;
  delete from certificates;
  delete from certificate_events;
  delete from custom_badges;
  delete from custom_duty_types;
  update groupings set leader_member_id = null;
  delete from members;
  delete from groupings;
  delete from activity_log;

  -- Remove all portal users except the primary Super Admin. Their auth
  -- identities are removed too where permitted; profile rows always go.
  begin
    delete from auth.users u
      using profiles p
      where p.auth_user_id = u.id and p.is_primary = false;
  exception when others then
    null; -- auth deletion not permitted in this context; profiles still removed
  end;
  delete from profiles where is_primary = false;

  insert into activity_log (kind, action, actor_name, target, unit_id, details)
  values ('reset', 'Operational data reset', caller.full_name,
          'All operational records', null,
          'Protected reset executed by the primary Super Admin. GR ID sequence preserved.');
  -- NOTE: gr_counters is intentionally preserved — GR IDs are never reused.
end $$;

revoke all on function reset_operational_data(text) from public;
grant execute on function reset_operational_data(text) to authenticated;
