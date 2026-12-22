-- Pega esto en Supabase -> SQL Editor y dale Run.
create table if not exists public.preferencias (
  user_id uuid primary key references auth.users (id) on delete cascade,
  datos jsonb not null,
  actualizado timestamptz not null default now()
);

alter table public.preferencias enable row level security;

grant select, insert, update on public.preferencias to authenticated;

-- Cada persona solo puede ver y cambiar lo suyo
create policy "ver lo mio" on public.preferencias
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear lo mio" on public.preferencias
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cambiar lo mio" on public.preferencias
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
