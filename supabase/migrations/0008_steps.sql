-- Passos do dia (opcional). Um registro por pessoa por dia, com o total de passos
-- e o gasto extra estimado (calculado no app, ver src/lib/steps.ts):
--   os primeiros 3.000 passos já estão no gasto diário do perfil (dia a dia);
--   acima disso: distância = passos × comprimento do passo (≈ 41% da altura)
--   e gasto ≈ 0,5 kcal por kg por km (custo líquido da caminhada).
-- O gasto extra soma no gasto e na meta do dia, como os exercícios, e entra no ranking.

create table if not exists public.cc_steps (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  steps integer not null check (steps between 0 and 100000),
  calories integer not null check (calories between 0 and 5000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.cc_steps enable row level security;

create policy "cc_steps_select_own" on public.cc_steps
  for select to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member()));
create policy "cc_steps_insert_own" on public.cc_steps
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.cc_is_member()));
create policy "cc_steps_update_own" on public.cc_steps
  for update to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member())) with check ((select auth.uid()) = user_id);
create policy "cc_steps_delete_own" on public.cc_steps
  for delete to authenticated using ((select auth.uid()) = user_id and (select public.cc_is_member()));

-- Ranking: a meta do dia passa a somar também o gasto extra dos passos.
create or replace function public.cc_family_ranking(
  p_start date,
  p_end date,
  p_tz text default 'America/Sao_Paulo'
)
returns table (
  user_id uuid,
  name text,
  is_me boolean,
  goal text,
  days_counted integer,
  days_logged integer,
  days_on_target integer,
  score numeric,
  avg_pct numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  with members as (
    select
      p.id as uid, p.name, p.goal, p.sex, p.birth_date, p.height_cm, p.weight_kg, p.activity_level,
      greatest(p_start, (m.joined_at at time zone p_tz)::date) as eff_start
    from public.cc_members m
    join public.cc_profiles p on p.id = m.user_id
    where public.cc_is_member()            -- só membros da família podem ver
      and p_end >= p_start
      and p_end - p_start <= 62
  ),
  energy as (
    select mb.*,
      (10 * mb.weight_kg + 6.25 * mb.height_cm
        - 5 * extract(year from age(p_end, mb.birth_date))
        + case when mb.sex = 'male' then 5 else -161 end)
      * case mb.activity_level
          when 'sedentary' then 1.2
          when 'light' then 1.375
          when 'moderate' then 1.55
          when 'active' then 1.725
          else 1.9
        end as tdee
    from members mb
  ),
  targets as (
    select e.uid, e.name, e.goal, e.eff_start,
      round(greatest(
        e.tdee + case e.goal when 'lose' then -500 when 'gain' then 300 else 0 end,
        least(case when e.sex = 'male' then 1500 else 1200 end, e.tdee)
      )) as base_target
    from energy e
  ),
  days as (
    select t.uid, d::date as day, t.base_target
    from targets t
    cross join lateral generate_series(t.eff_start, p_end, interval '1 day') as d
  ),
  meals as (
    select ml.user_id as uid, (ml.eaten_at at time zone p_tz)::date as day, sum(ml.calories)::numeric as kcal
    from public.cc_meals ml
    where ml.eaten_at >= (p_start::timestamp at time zone p_tz)
      and ml.eaten_at < ((p_end + 1)::timestamp at time zone p_tz)
    group by 1, 2
  ),
  ex as (
    select x.user_id as uid, (x.done_at at time zone p_tz)::date as day, sum(x.calories)::numeric as kcal
    from public.cc_exercises x
    where x.done_at >= (p_start::timestamp at time zone p_tz)
      and x.done_at < ((p_end + 1)::timestamp at time zone p_tz)
    group by 1, 2
  ),
  st as (
    select s.user_id as uid, s.day, s.calories::numeric as kcal
    from public.cc_steps s
    where s.day between p_start and p_end
  ),
  scored as (
    select d.uid,
      case when ml.kcal is null then 0
        else greatest(0, least(100, round(
          100 - greatest(0, abs(ml.kcal / (d.base_target + coalesce(x.kcal, 0) + coalesce(st.kcal, 0)) - 1) - 0.10) * 250
        )))
      end as pts,
      ml.kcal / (d.base_target + coalesce(x.kcal, 0) + coalesce(st.kcal, 0)) as ratio
    from days d
    left join meals ml on ml.uid = d.uid and ml.day = d.day
    left join ex x on x.uid = d.uid and x.day = d.day
    left join st on st.uid = d.uid and st.day = d.day
  )
  select
    t.uid,
    t.name,
    t.uid = (select auth.uid()),
    t.goal,
    count(s.uid)::integer,
    count(s.ratio)::integer,
    (count(*) filter (where s.ratio is not null and s.pts = 100))::integer,
    coalesce(round(avg(s.pts), 1), 0),
    round(avg(s.ratio) * 100)
  from targets t
  left join scored s on s.uid = t.uid
  group by t.uid, t.name, t.goal
$$;

revoke all on function public.cc_family_ranking(date, date, text) from public, anon;
grant execute on function public.cc_family_ranking(date, date, text) to authenticated;
