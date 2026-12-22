import type { Cuenta, Ingreso } from "./ingresos";
import { CUENTAS } from "./reparto";

export type Saldo = { entro: number; salio: number; queda: number };
type Salida = { cuenta: string; monto: number; fecha: string };

export type Traspaso = { de: Cuenta; a: Cuenta; monto: number; fecha: string };

export const esCuenta = (c: string): c is Cuenta => CUENTAS.some((x) => x.id === c);

// Gastos y Gustos son del mes (AAAA-MM). Ahorro y Emergencia se van acumulando.
export function saldos(ingresos: Ingreso[], gastos: Salida[], pagos: Salida[], mes: string, traspasos: Traspaso[] = []) {
  const r = {} as Record<Cuenta, Saldo>;
  for (const { id } of CUENTAS) {
    const cuenta = (x: { fecha: string }) => id === "ahorro" || id === "emergencia" || x.fecha.startsWith(mes);
    const movidos = traspasos.filter(cuenta);
    const entro = ingresos.filter(cuenta).reduce((s, i) => s + i[id], 0) + movidos.filter((x) => x.a === id).reduce((s, x) => s + x.monto, 0);
    const salio = [...gastos, ...pagos].filter((x) => x.cuenta === id && cuenta(x)).reduce((s, x) => s + x.monto, 0)
      + movidos.filter((x) => x.de === id).reduce((s, x) => s + x.monto, 0);
    r[id] = { entro, salio, queda: entro - salio };
  }
  return r;
}
