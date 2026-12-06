-- Contador de Calorias: schema inicial

-- Perfil com os dados usados para calcular o gasto calórico diário (TDEE)
create table if not exists public.profiles (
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
create table if not exists public.meals (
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

create index if not exists meals_user_eaten_at_idx on public.meals (user_id, eaten_at desc);

-- Histórico de peso (cada atualização de peso no perfil gera um registro)
create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  weight_kg numeric(5, 1) not null,
  logged_at timestamptz not null default now()
);

create index if not exists weight_logs_user_idx on public.weight_logs (user_id, logged_at desc);

-- updated_at automático
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Row Level Security: cada pessoa só vê e altera os próprios dados
alter table public.profiles enable row level security;
alter table public.meals enable row level security;
alter table public.weight_logs enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "meals_select_own" on public.meals
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "meals_insert_own" on public.meals
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "meals_update_own" on public.meals
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "meals_delete_own" on public.meals
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "weight_logs_select_own" on public.weight_logs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "weight_logs_insert_own" on public.weight_logs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "weight_logs_delete_own" on public.weight_logs
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Storage: bucket privado para as fotos das refeições (pasta = id do usuário)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "meal_photos_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meal_photos_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meal_photos_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
