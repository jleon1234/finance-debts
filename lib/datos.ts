import type { Deuda } from "./deudas";
import type { Ingreso } from "./ingresos";
import { esCuenta, type Traspaso } from "./saldos";
import { crearClienteServidor } from "./supabase/server";

export type Pago = { deuda: string; monto: number; fecha: string; cuenta: string };
const centavos = (n: unknown) => Math.round(Number(n) * 100);

export async function leerIngresos() {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("ingresos")
    .select("id, fecha, periodo, metodo, gastos, gustos, ahorro, emergencia, deuda")
    .order("fecha", { ascending: false })
    .order("creado", { ascending: false });
  return { ingresos: (data ?? []) as Ingreso[], error: Boolean(error) };
}

export async function leerDeudas() {
  const supabase = await crearClienteServidor();
  const [deudas, pagos] = await Promise.all([
    supabase.from("debts")
      .select("id, name, original_balance, current_balance, monthly_payment, annual_interest_rate, due_day, status, creditors(name)")
      .order("created_at"),
    supabase.from("debt_payments").select("debt_id, amount, paid_at, account"),
  ]);
  return {
    deudas: (deudas.data ?? []).map((d): Deuda => ({
      id: d.id,
      nombre: d.name,
      acreedor: (d.creditors as unknown as { name: string } | null)?.name ?? "",
      original: centavos(d.original_balance),
      saldo: centavos(d.current_balance),
      cuota: centavos(d.monthly_payment),
      interes: Number(d.annual_interest_rate),
      dia: d.due_day,
      pausada: d.status === "paused",
    })),
    pagos: (pagos.data ?? []).map((p): Pago => ({ deuda: p.debt_id, monto: centavos(p.amount), fecha: p.paid_at, cuenta: p.account })),
    error: Boolean(deudas.error || pagos.error),
  };
}

export type Gasto = { id: string; nombre: string; cuenta: string; monto: number; fecha: string };
export type Meta = { id: string; nombre: string; objetivo: number; guardado: number; fecha: string | null };

export async function leerGastos() {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("expenses")
    .select("id, name, category, amount, spent_at").order("spent_at", { ascending: false }).limit(1000);
  return {
    gastos: (data ?? []).map((g): Gasto => ({ id: g.id, nombre: g.name, // Lo anotado antes sin cuenta se cuenta como Gastos
      cuenta: esCuenta(g.category) ? g.category : "gastos", monto: centavos(g.amount), fecha: g.spent_at })),
    error: Boolean(error),
  };
}

export async function leerMetas() {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("savings_goals")
    .select("id, name, target_amount, saved_amount, target_date").eq("status", "active").order("created_at");
  return {
    metas: (data ?? []).map((m): Meta => ({
      id: m.id, nombre: m.name, objetivo: centavos(m.target_amount), guardado: centavos(m.saved_amount), fecha: m.target_date,
    })),
    error: Boolean(error),
  };
}

// pagado: fechas de los gastos anotados para ese pago fijo
export type Fijo = { id: string; nombre: string; monto: number; dia: number | null; cuenta: "gastos" | "gustos"; pagado: string[] };

// fijos es null mientras no se haya corrido supabase/fijos.sql: la app sigue funcionando sin esa sección
export async function leerFijos() {
  const supabase = await crearClienteServidor();
  const [fijos, gastos] = await Promise.all([
    supabase.from("pagos_fijos").select("id, nombre, monto, dia, cuenta").order("dia").order("creado"),
    supabase.from("expenses").select("fijo, spent_at").not("fijo", "is", null),
  ]);
  if (fijos.error?.code === "PGRST205" || fijos.error?.code === "42P01") return { fijos: null, error: false };
  return {
    fijos: (fijos.data ?? []).map((f): Fijo => ({
      id: f.id, nombre: f.nombre, monto: Number(f.monto), dia: f.dia, cuenta: f.cuenta,
      pagado: (gastos.data ?? []).filter((g) => g.fijo === f.id).map((g) => g.spent_at),
    })),
    error: Boolean(fijos.error || gastos.error),
  };
}

// null mientras no se haya corrido supabase/traspasos.sql
export async function leerTraspasos() {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("traspasos").select("de, a, monto, fecha");
  if (error?.code === "PGRST205" || error?.code === "42P01") return { traspasos: null, error: false };
  return { traspasos: (data ?? []).map((x) => ({ ...x, monto: Number(x.monto) }) as Traspaso), error: Boolean(error) };
}
