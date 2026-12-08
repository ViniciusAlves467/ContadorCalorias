-- Reconhecimento de pratos aprendido com a família (gratuito).
-- O celular gera uma "impressão digital" da foto (vetor de 1024 números, modelo
-- MobileNetV3 via MediaPipe). A FOTO NÃO É ENVIADA NEM GUARDADA — só o vetor,
-- junto com o nome do prato e os alimentos/porções que a pessoa escolheu.
-- A biblioteca é compartilhada entre os membros da família; o app não mostra
-- quem ensinou cada exemplo nas sugestões.

create extension if not exists vector with schema extensions;

create table if not exists public.cc_food_samples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  items jsonb not null default '[]'::jsonb,
  calories integer not null check (calories between 0 and 10000),
  protein_g numeric(6, 1),
  carbs_g numeric(6, 1),
  fat_g numeric(6, 1),
  embedding extensions.vector(1024) not null,
  source text not null default 'meal' check (source in ('meal', 'train')),
  created_at timestamptz not null default now()
);

create index if not exists cc_food_samples_embedding_idx
  on public.cc_food_samples using hnsw (embedding extensions.vector_cosine_ops);
create index if not exists cc_food_samples_user_idx on public.cc_food_samples (user_id);

alter table public.cc_food_samples enable row level security;

create policy "cc_food_samples_select_family" on public.cc_food_samples
  for select to authenticated using (public.cc_is_member());
create policy "cc_food_samples_insert_own" on public.cc_food_samples
  for insert to authenticated with check (user_id = (select auth.uid()) and public.cc_is_member());
create policy "cc_food_samples_update_own" on public.cc_food_samples
  for update to authenticated using (user_id = (select auth.uid()) and public.cc_is_member())
  with check (user_id = (select auth.uid()));
create policy "cc_food_samples_delete_own" on public.cc_food_samples
  for delete to authenticated using (user_id = (select auth.uid()) and public.cc_is_member());

-- Pratos mais parecidos com a foto (similaridade de cosseno: 1 = idêntico).
-- security invoker: respeita o RLS acima (só membros da família).
create or replace function public.cc_match_food(
  p_embedding extensions.vector(1024),
  p_limit integer default 12
)
returns table (
  id uuid,
  label text,
  items jsonb,
  calories integer,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  similarity double precision,
  is_mine boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    s.id, s.label, s.items, s.calories, s.protein_g, s.carbs_g, s.fat_g,
    1 - (s.embedding operator(extensions.<=>) p_embedding) as similarity,
    s.user_id = (select auth.uid()) as is_mine
  from public.cc_food_samples s
  order by s.embedding operator(extensions.<=>) p_embedding
  limit least(greatest(p_limit, 1), 50);
$$;

revoke all on function public.cc_match_food(extensions.vector, integer) from public, anon;
grant execute on function public.cc_match_food(extensions.vector, integer) to authenticated;
