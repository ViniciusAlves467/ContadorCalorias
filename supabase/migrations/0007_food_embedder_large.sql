-- Troca o modelo de visão pelo MobileNetV3 Large (mais preciso: o prato certo
-- aparece entre as 3 sugestões em ~80% das fotos de teste, contra ~71% do Small).
-- A impressão digital passa de 1024 para 1280 números. Exemplos antigos (do
-- modelo anterior) não são comparáveis com os novos, então são removidos.

delete from public.cc_food_samples where extensions.vector_dims(embedding) <> 1280;

drop index if exists public.cc_food_samples_embedding_idx;
drop function if exists public.cc_match_food(extensions.vector, integer);

alter table public.cc_food_samples
  alter column embedding type extensions.vector(1280);

create index cc_food_samples_embedding_idx
  on public.cc_food_samples using hnsw (embedding extensions.vector_cosine_ops);

create or replace function public.cc_match_food(
  p_embedding extensions.vector(1280),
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
