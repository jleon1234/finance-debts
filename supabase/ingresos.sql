-- Historial de sueldos. Pega esto en Supabase -> SQL Editor y dale Run.
-- Los montos van en centavos. Se guarda el reparto de ese día, aunque luego cambies de método.
create table if not exists public.ingresos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha date not null,
  periodo text not null check (periodo in ('quincena', 'mes')),
  metodo text not null,
  gastos bigint not null check (gastos >= 0),
  gustos bigint not null check (gustos >= 0),
  ahorro bigint not null check (ahorro >= 0),
  emergencia bigint not null check (emergencia >= 0),
  creado timestamptz not null default now()
);

create index if not exists ingresos_usuario_fecha on public.ingresos (user_id, fecha desc);

alter table public.ingresos enable row level security;

revoke all on public.ingresos from anon;
grant select, insert, delete on public.ingresos to authenticated;

-- Cada persona solo puede ver, crear y borrar lo suyo
create policy "ver mis ingresos" on public.ingresos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mis ingresos" on public.ingresos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "borrar mis ingresos" on public.ingresos
  for delete to authenticated using ((select auth.uid()) = user_id);
