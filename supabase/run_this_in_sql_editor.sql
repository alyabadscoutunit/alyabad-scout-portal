-- ============================================================================
-- Alyabad Scout Group Management Portal — Supabase schema, triggers, and RLS
-- Run this in the Supabase SQL editor (or `supabase db push`) on a new project.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Profiles (portal users / leaders) — linked to auth.users
-- ---------------------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  email text not null unique,
  full_name text not null default '',
  father_name text not null default '',
  cnic text not null default '',
  dob date,
  phone text not null default '',
  address text not null default '',
  role text check (role in (
    'super_admin',
    'shaheen_leader', 'assistant_shaheen_leader',
    'boy_leader', 'assistant_boy_leader',
    'rover_leader', 'assistant_rover_leader'
  )),
  unit_id text check (unit_id in ('shaheen','boy','rover')),
  status text not null default 'pending' check (status in ('active','pending','disabled')),
  joined_date date,
  auth_provider text not null default 'password' check (auth_provider in ('password','google')),
  created_at timestamptz not null default now()
);

-- Helper functions, marked STABLE so Postgres can inline them into RLS.
create or replace function my_role() returns text language sql stable security definer set search_path = public as
  $$ select role from profiles where auth_user_id = auth.uid() and status = 'active' $$;

create or replace function my_unit() returns text language sql stable security definer set search_path = public as
  $$ select unit_id from profiles where auth_user_id = auth.uid() and status = 'active' $$;

create or replace function is_active_leader() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from profiles where auth_user_id = auth.uid() and status = 'active' and role is not null) $$;

-- FR-A2/A3: on first sign-in, link to a pre-invited profile by email,
-- otherwise create a Pending profile with no role/unit.
create or replace function handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  invited profiles%rowtype;
begin
  select * into invited from profiles where lower(email) = lower(new.email) limit 1;
  if found then
    update profiles set
      auth_user_id = new.id,
      status = case when invited.role is not null then 'active' else invited.status end,
      auth_provider = case when new.raw_app_meta_data->>'provider' = 'google' then 'google' else auth_provider end
    where id = invited.id;
  else
    insert into profiles (auth_user_id, email, full_name, status, auth_provider)
    values (
      new.id,
      new.email,
      coalesce(new.raw_user_meta_data->>'full_name', ''),
      'pending',
      case when new.raw_app_meta_data->>'provider' = 'google' then 'google' else 'password' end
    );
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- 2. Groupings (Parwaaz / Patrols)
-- ---------------------------------------------------------------------------
create table if not exists groupings (
  id uuid primary key default gen_random_uuid(),
  unit_id text not null check (unit_id in ('shaheen','boy','rover')),
  name text not null,
  leader_member_id uuid,
  created_at timestamptz not null default now(),
  unique (unit_id, name)
);

-- ---------------------------------------------------------------------------
-- 3. Members — GR ID auto-generated: GR-YYYY-NNNN, org-wide per year, never reused
-- ---------------------------------------------------------------------------
create table if not exists gr_counters (
  year int primary key,
  last_seq int not null default 0
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  gr_id text unique,
  full_name text not null,
  father_name text not null default '',
  cnic text not null default '',
  dob date,
  gender text not null default 'Male' check (gender in ('Male','Female')),
  blood_group text not null default 'Unknown',
  phone text not null default '',
  guardian_phone text not null default '',
  address text not null default '',
  religion text not null default '',
  school text not null default '',
  unit_id text not null check (unit_id in ('shaheen','boy','rover')),
  grouping_id uuid references groupings(id) on delete set null,
  status text not null default 'Active' check (status in ('Active','Inactive','Left','Transferred')),
  member_since date,
  photo_data_url text,
  doc_name text,
  doc_type text,
  doc_data_url text,
  created_at timestamptz not null default now()
);

alter table groupings
  drop constraint if exists groupings_leader_fk,
  add constraint groupings_leader_fk
  foreign key (leader_member_id) references members(id) on delete set null;

-- FR-M1: sequence + trigger formats GR-YYYY-NNNN on insert. Row-locked so
-- concurrent registrations never collide; deleted IDs are never reused.
create or replace function assign_gr_id() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  y int := extract(year from coalesce(new.member_since, current_date));
  seq int;
begin
  if new.gr_id is not null and new.gr_id <> '' then
    return new;
  end if;
  insert into gr_counters (year, last_seq) values (y, 0) on conflict (year) do nothing;
  update gr_counters set last_seq = last_seq + 1 where year = y returning last_seq into seq;
  new.gr_id := 'GR-' || y || '-' || lpad(seq::text, 4, '0');
  return new;
end $$;

drop trigger if exists members_gr_id on members;
create trigger members_gr_id before insert on members
  for each row execute function assign_gr_id();

-- ---------------------------------------------------------------------------
-- 4. Rank history & badge awards
-- ---------------------------------------------------------------------------
create table if not exists rank_history (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  rank text not null,
  effective_date date not null default current_date,
  note text
);

create table if not exists badge_awards (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  badge text not null,
  year int not null,
  awarded_date date not null default current_date
);

create table if not exists custom_badges (
  id uuid primary key default gen_random_uuid(),
  unit_id text not null check (unit_id in ('shaheen','boy','rover')),
  name text not null,
  created_at timestamptz not null default now(),
  unique (unit_id, name)
);

-- ---------------------------------------------------------------------------
-- 5. Duty sessions & attendance
-- ---------------------------------------------------------------------------
create table if not exists duty_sessions (
  id uuid primary key default gen_random_uuid(),
  unit_id text not null check (unit_id in ('shaheen','boy','rover')),
  duty_type text not null check (duty_type in (
    'Weekly Meeting','Camp','Hike','Community Service','Training Session',
    'Chandraat Duty','Friday Duty','Khushyali Duty','Extra Duty'
  )),
  duty_date date not null,
  duty_time text not null default '17:00',
  status text not null default 'Upcoming' check (status in ('Upcoming','Draft','Submitted')),
  created_at timestamptz not null default now()
);

create table if not exists attendance (
  session_id uuid not null references duty_sessions(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  status text not null check (status in ('Present','Late','Leave','Absent')),
  primary key (session_id, member_id)
);

-- ---------------------------------------------------------------------------
-- 6. Activity log
-- ---------------------------------------------------------------------------
create table if not exists activity_log (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  action text not null,
  actor_name text not null,
  target text not null,
  unit_id text check (unit_id in ('shaheen','boy','rover')),
  details text not null default '',
  at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 7. Indexes for the common lookups (FR: 1–2s search on hundreds of members)
-- ---------------------------------------------------------------------------
create index if not exists idx_members_unit on members(unit_id);
create index if not exists idx_members_name on members(lower(full_name));
create index if not exists idx_rank_member on rank_history(member_id);
create index if not exists idx_badge_member on badge_awards(member_id);
create index if not exists idx_sessions_unit_date on duty_sessions(unit_id, duty_date);
create index if not exists idx_attendance_member on attendance(member_id);
create index if not exists idx_activity_at on activity_log(at desc);

-- ---------------------------------------------------------------------------
-- 8. Row Level Security — the BRD's RBAC matrix, enforced server-side.
--    Pattern: read/write scoped to my_unit(), delete restricted to super_admin.
-- ---------------------------------------------------------------------------
alter table profiles enable row level security;
alter table groupings enable row level security;
alter table members enable row level security;
alter table rank_history enable row level security;
alter table badge_awards enable row level security;
alter table custom_badges enable row level security;
alter table duty_sessions enable row level security;
alter table attendance enable row level security;
alter table activity_log enable row level security;
alter table gr_counters enable row level security; -- no policies: only triggers (definer) touch it

-- profiles: users read their own row; super admin manages everyone
create policy "read own profile" on profiles for select
  using (auth_user_id = auth.uid() or my_role() = 'super_admin');
create policy "admin insert profiles" on profiles for insert
  with check (my_role() = 'super_admin');
create policy "admin update profiles" on profiles for update
  using (my_role() = 'super_admin');
create policy "admin delete profiles" on profiles for delete
  using (my_role() = 'super_admin');

-- members (FR-M4/M5)
create policy "read own unit or all if super admin" on members for select
  using (my_role() = 'super_admin' or unit_id = my_unit());
create policy "write own unit only" on members for insert
  with check (my_role() = 'super_admin' or unit_id = my_unit());
create policy "update own unit only" on members for update
  using (my_role() = 'super_admin' or unit_id = my_unit());
create policy "delete super admin only" on members for delete
  using (my_role() = 'super_admin');

-- groupings (FR-G2)
create policy "groupings read" on groupings for select
  using (my_role() = 'super_admin' or unit_id = my_unit());
create policy "groupings insert" on groupings for insert
  with check (my_role() = 'super_admin' or unit_id = my_unit());
create policy "groupings update" on groupings for update
  using (my_role() = 'super_admin' or unit_id = my_unit());
create policy "groupings delete" on groupings for delete
  using (my_role() = 'super_admin' or unit_id = my_unit());

-- rank history & badges (FR-R3) — scoped through the member's unit
create policy "ranks read" on rank_history for select
  using (exists (select 1 from members m where m.id = member_id
         and (my_role() = 'super_admin' or m.unit_id = my_unit())));
create policy "ranks write" on rank_history for insert
  with check (exists (select 1 from members m where m.id = member_id
         and (my_role() = 'super_admin' or m.unit_id = my_unit())));
create policy "ranks delete" on rank_history for delete
  using (my_role() = 'super_admin');

create policy "badges read" on badge_awards for select
  using (exists (select 1 from members m where m.id = member_id
         and (my_role() = 'super_admin' or m.unit_id = my_unit())));
create policy "badges write" on badge_awards for insert
  with check (exists (select 1 from members m where m.id = member_id
         and (my_role() = 'super_admin' or m.unit_id = my_unit())));
create policy "badges delete" on badge_awards for delete
  using (my_role() = 'super_admin');

create policy "custom badges read" on custom_badges for select using (is_active_leader());
create policy "custom badges write" on custom_badges for insert
  with check (my_role() = 'super_admin' or unit_id = my_unit());

-- duty sessions & attendance (FR-D1/D2)
create policy "sessions read" on duty_sessions for select
  using (my_role() = 'super_admin' or unit_id = my_unit());
create policy "sessions insert" on duty_sessions for insert
  with check (my_role() = 'super_admin' or unit_id = my_unit());
create policy "sessions update" on duty_sessions for update
  using (my_role() = 'super_admin' or unit_id = my_unit());
create policy "sessions delete" on duty_sessions for delete
  using (my_role() = 'super_admin' or unit_id = my_unit());

create policy "attendance read" on attendance for select
  using (exists (select 1 from duty_sessions s where s.id = session_id
         and (my_role() = 'super_admin' or s.unit_id = my_unit())));
create policy "attendance insert" on attendance for insert
  with check (exists (select 1 from duty_sessions s where s.id = session_id
         and (my_role() = 'super_admin' or s.unit_id = my_unit())));
create policy "attendance update" on attendance for update
  using (exists (select 1 from duty_sessions s where s.id = session_id
         and (my_role() = 'super_admin' or s.unit_id = my_unit())));
create policy "attendance delete" on attendance for delete
  using (exists (select 1 from duty_sessions s where s.id = session_id
         and (my_role() = 'super_admin' or s.unit_id = my_unit())));

-- activity log (FR-L2): leaders see their unit + org-wide entries; admin sees all
create policy "activity read" on activity_log for select
  using (my_role() = 'super_admin' or unit_id is null or unit_id = my_unit());
create policy "activity write" on activity_log for insert
  with check (is_active_leader());

-- ---------------------------------------------------------------------------
-- 9. Bootstrap: after creating your own account in Supabase Auth, promote it:
--    update profiles set role = 'super_admin', status = 'active'
--    where email = 'you@example.com';
-- ---------------------------------------------------------------------------


-- ============================================================================
-- BOOTSTRAP YOUR SUPER ADMIN (edit the email, then keep this in the same run)
-- After running this SQL: go to Authentication -> Users -> "Add user" and
-- create the SAME email with a password. The trigger links it automatically
-- and the account is active as Super Admin immediately.
-- ============================================================================
insert into profiles (email, full_name, role, unit_id, status, joined_date, auth_provider)
values ('YOUR-EMAIL-HERE@example.com', 'Super Admin', 'super_admin', null, 'active', current_date, 'password')
on conflict (email) do update set role = 'super_admin', status = 'active';
