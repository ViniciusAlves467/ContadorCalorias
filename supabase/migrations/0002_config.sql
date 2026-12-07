-- Configurações privadas do app (só a service role / Edge Functions acessa)
create table if not exists public.cc_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.cc_config enable row level security;
revoke all on public.cc_config from anon, authenticated;

-- Código que a família digita para criar conta (troque à vontade)
insert into public.cc_config (key, value) values ('family_code', 'TROQUE-ESTE-CODIGO')
on conflict (key) do nothing;
