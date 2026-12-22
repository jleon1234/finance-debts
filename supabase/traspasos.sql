-- Pasar plata de una cuenta a otra. Pega esto en Supabase -> SQL Editor y dale Run.
-- El monto va en centavos.
create table if not exists public.traspasos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  de text not null check (de in ('gastos', 'gustos', 'ahorro', 'emergencia')),
  a text not null check (a in ('gastos', 'gustos', 'ahorro', 'emergencia')),
  monto bigint not null check (monto > 0),
  fecha date not null,
  creado timestamptz not null default now(),
  check (de <> a)
);

alter table public.traspasos enable row level security;

revoke all on public.traspasos from anon, authenticated;
grant select, insert on public.traspasos to authenticated;

create policy "ver mis traspasos" on public.traspasos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mis traspasos" on public.traspasos
  for insert to authenticated with check ((select auth.uid()) = user_id);
