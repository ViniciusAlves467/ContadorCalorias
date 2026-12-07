-- Ranking da família.
-- Cada pessoa só lê os próprios registros (RLS). Para o ranking, esta função
-- calcula no servidor apenas a PONTUAÇÃO de cada membro — ninguém vê o que o
-- outro comeu, só nome, pontos e % da meta.
--
-- Pontuação do dia (0–100), comparando o consumido com a meta do dia
-- (meta de consumo do perfil + calorias gastas em exercício naquele dia):
--   até 10% de diferença da meta  -> 100 pontos ("na meta")
--   acima disso perde 2,5 pontos por ponto percentual (20% -> 75, 30% -> 50, 50% -> 0)
--   dia sem nenhuma refeição registrada -> 0 pontos (e "sem registro")
-- A pontuação de um período é a média dos dias (a partir da entrada na família).
-- A mesma regra está em src/lib/score.ts.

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
  scored as (
    select d.uid,
      case when ml.kcal is null then 0
        else greatest(0, least(100, round(
          100 - greatest(0, abs(ml.kcal / (d.base_target + coalesce(x.kcal, 0)) - 1) - 0.10) * 250
        )))
      end as pts,
      ml.kcal / (d.base_target + coalesce(x.kcal, 0)) as ratio
    from days d
    left join meals ml on ml.uid = d.uid and ml.day = d.day
    left join ex x on x.uid = d.uid and x.day = d.day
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
