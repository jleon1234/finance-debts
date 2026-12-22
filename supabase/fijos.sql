-- Pagos fijos de cada mes (internet, plan...). Pega esto en Supabase -> SQL Editor y dale Run.
-- El monto va en centavos.
create table if not exists public.pagos_fijos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 80),
  monto bigint not null check (monto > 0),
  dia int check (dia between 1 and 31),
  cuenta text not null default 'gastos' check (cuenta in ('gastos', 'gustos')),
  creado timestamptz not null default now()
);

alter table public.pagos_fijos enable row level security;

revoke all on public.pagos_fijos from anon;
grant select, insert, delete on public.pagos_fijos to authenticated;

drop policy if exists "ver mis pagos fijos" on public.pagos_fijos;
create policy "ver mis pagos fijos" on public.pagos_fijos
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "crear mis pagos fijos" on public.pagos_fijos;
create policy "crear mis pagos fijos" on public.pagos_fijos
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "borrar mis pagos fijos" on public.pagos_fijos;
create policy "borrar mis pagos fijos" on public.pagos_fijos
  for delete to authenticated using ((select auth.uid()) = user_id);

-- El gasto recuerda a qué pago fijo corresponde
alter table public.expenses add column if not exists fijo uuid references public.pagos_fijos (id) on delete set null;
