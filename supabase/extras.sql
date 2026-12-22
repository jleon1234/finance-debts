-- Ingresos extra y de qué cuenta sale cada pago. Pega esto en Supabase -> SQL Editor y dale Run (una sola vez).
alter table public.ingresos drop constraint if exists ingresos_periodo_check;
alter table public.ingresos add constraint ingresos_periodo_check check (periodo in ('quincena', 'mes', 'extra'));
-- Parte de un extra que se fue directo a una deuda (centavos)
alter table public.ingresos add column if not exists deuda bigint not null default 0 check (deuda >= 0);
-- 'extra' = se pagó con un ingreso extra: no se descuenta de ninguna cuenta
alter table public.debt_payments add column if not exists account text not null default 'gastos'
  check (account in ('gastos', 'gustos', 'ahorro', 'emergencia', 'extra'));
