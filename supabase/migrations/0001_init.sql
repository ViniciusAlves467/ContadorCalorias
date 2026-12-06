-- Contador de Calorias da Família
-- Todas as tabelas/funções/bucket usam o prefixo "cc_" porque o projeto Supabase
-- é compartilhado com outro app. Nada fora desse prefixo é alterado.

-- Quem faz parte da família (só a Edge Function family-signup insere aqui)
create table if not exists public.cc_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now()
);

-- Perfil com os dados usados para calcular o gasto calórico diário (TDEE)
create table if not exists public.cc_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  sex text not null check (sex in ('male', 'female')),
  birth_date date not null,
  height_cm numeric(5, 1) not null check (height_cm between 80 and 250),
  weight_kg numeric(5, 1) not null check (weight_kg between 20 and 350),
  activity_level text not null check (
    activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')
  ),
  goal text not null default 'maintain' check (goal in ('lose', 'maintain', 'gain')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Refeições registradas (com a estimativa feita pela IA a partir da foto)
create table if not exists public.cc_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_at timestamptz not null default now(),
  meal_type text not null default 'snack' check (
    meal_type in ('breakfast', 'lunch', 'snack', 'dinner')
  ),
  name text not null,
  note text,
  items jsonb not null default '[]'::jsonb,
  calories integer not null check (calories between 0 and 10000),
  protein_g numeric(6, 1),
  carbs_g numeric(6, 1),
  fat_g numeric(6, 1),
  confidence text,
  ai_notes text,
  photo_path text,
  created_at timestamptz not null default now()
);

create index if not exists cc_meals_user_eaten_at_idx on public.cc_meals (user_id, eaten_at desc);

-- Histórico de peso
create table if not exists public.cc_weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  weight_kg numeric(5, 1) not null,
  logged_at timestamptz not null default now()
);

create index if not exists cc_weight_logs_user_idx on public.cc_weight_logs (user_id, logged_at desc);

-- É membro da família?
create or replace function public.cc_is_member()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (select 1 from public.cc_members m where m.user_id = (select auth.uid()));
$$;

revoke all on function public.cc_is_member() from public, anon;
grant execute on function public.cc_is_member() to authenticated;

-- updated_at automático
create or replace function public.cc_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists cc_profiles_set_updated_at on public.cc_profiles;
create trigger cc_profiles_set_updated_at
before update on public.cc_profiles
for each row execute function public.cc_set_updated_at();

-- Row Level Security: só membros, e cada um só vê os próprios dados
alter table public.cc_members enable row level security;
alter table public.cc_profiles enable row level security;
alter table public.cc_meals enable row level security;
alter table public.cc_weight_logs enable row level security;

create policy "cc_members_select_own" on public.cc_members
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "cc_profiles_select_own" on public.cc_profiles
  for select to authenticated using ((select auth.uid()) = id and (select public.cc_is_member()));
create policy "cc_profiles_insert_own" on public.cc_profiles
  for insert to authenticated with check ((select auth.uid()) = id and (select public.cc_is_member()));
create policy "cc_profiles_update_own" on public.cc_profiles
  for update to authenticated
  using ((select auth.uid()) = id and (select public.cc_is_member()))
  with check ((select auth.uid()) = id);

create policy "cc_meals_select_own" on public.cc_meals
  for select to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member()));
create policy "cc_meals_insert_own" on public.cc_meals
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.cc_is_member()));
create policy "cc_meals_update_own" on public.cc_meals
  for update to authenticated
  using ((select auth.uid()) = user_id and (select public.cc_is_member()))
  with check ((select auth.uid()) = user_id);
create policy "cc_meals_delete_own" on public.cc_meals
  for delete to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member()));

create policy "cc_weight_logs_select_own" on public.cc_weight_logs
  for select to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member()));
create policy "cc_weight_logs_insert_own" on public.cc_weight_logs
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.cc_is_member()));
create policy "cc_weight_logs_delete_own" on public.cc_weight_logs
  for delete to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member()));

-- Storage: bucket privado para as fotos das refeições (pasta = id do usuário)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cc-meal-photos', 'cc-meal-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "cc_meal_photos_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'cc-meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cc_meal_photos_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'cc-meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.cc_is_member())
  );
create policy "cc_meal_photos_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cc-meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
