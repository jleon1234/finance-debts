// Se usa desde los formularios (navegador) y desde el chat (servidor)
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Cuenta } from "./ingresos";
import { CUENTAS, limpiar, METODOS, repartir } from "./reparto";

export type Destino = Cuenta | "repartido" | "deuda";

export async function anotarGasto(db: SupabaseClient, usuario: string, g: { nombre: string; cuenta: Cuenta; centavos: number; fecha: string; fijo?: string }) {
  return db.from("expenses").insert({ user_id: usuario, name: g.nombre, category: g.cuenta, amount: g.centavos / 100, spent_at: g.fecha, ...(g.fijo && { fijo: g.fijo }) });
}

export async function anotarExtra(
  db: SupabaseClient, usuario: string,
  e: { centavos: number; destino: Destino; deuda?: string; fecha: string },
) {
  let partes = CUENTAS.map((c) => (c.id === e.destino ? e.centavos : 0));
  if (e.destino === "repartido") {
    const { data } = await db.from("preferencias").select("datos").eq("user_id", usuario).maybeSingle();
    const estado = limpiar(data?.datos);
    partes = repartir(e.centavos, METODOS[estado.metodo].pct ?? estado.propio);
  }
  if (e.destino === "deuda") {
    const pago = await db.from("debt_payments")
      .insert({ user_id: usuario, debt_id: e.deuda, amount: e.centavos / 100, paid_at: e.fecha, account: "extra" });
    if (pago.error) return pago;
  }
  return db.from("ingresos").insert({
    fecha: e.fecha, periodo: "extra", metodo: e.destino, deuda: e.destino === "deuda" ? e.centavos : 0,
    ...Object.fromEntries(CUENTAS.map((c, i) => [c.id, partes[i]])),
  });
}
