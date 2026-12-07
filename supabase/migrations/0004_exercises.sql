-- Exercícios físicos registrados (gasto estimado por MET × peso × tempo)
create table if not exists public.cc_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  done_at timestamptz not null default now(),
  activity text not null,
  name text not null,
  intensity text not null check (intensity in ('light', 'moderate', 'vigorous')),
  duration_min integer not null check (duration_min between 1 and 1440),
  met numeric(4, 1) not null,
  weight_kg numeric(5, 1) not null,
  calories integer not null check (calories between 0 and 10000),
  created_at timestamptz not null default now()
);
create index if not exists cc_exercises_user_done_at_idx on public.cc_exercises (user_id, done_at desc);

alter table public.cc_exercises enable row level security;

create policy "cc_exercises_select_own" on public.cc_exercises
  for select to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member()));
create policy "cc_exercises_insert_own" on public.cc_exercises
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.cc_is_member()));
create policy "cc_exercises_update_own" on public.cc_exercises
  for update to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member())) with check ((select auth.uid()) = user_id);
create policy "cc_exercises_delete_own" on public.cc_exercises
  for delete to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member()));
