import { CUENTAS } from "./reparto";

export type Cuenta = (typeof CUENTAS)[number]["id"];
export type Ingreso = Record<Cuenta, number> & { id: string; fecha: string; periodo: "quincena" | "mes" | "extra"; metodo: string; deuda?: number };

export const totalDe = (i: Record<Cuenta, number> & { deuda?: number }) => CUENTAS.reduce((s, c) => s + i[c.id], i.deuda ?? 0);

// El último sueldo de verdad; los extras no cuentan para el plan ni los promedios
export type Sueldo = Ingreso & { periodo: "quincena" | "mes" };
export const sueldos = (lista: Ingreso[]) => lista.filter((i): i is Sueldo => i.periodo !== "extra");

export function sumar(lista: Ingreso[]) {
  const suma: Record<Cuenta, number> = { gastos: 0, gustos: 0, ahorro: 0, emergencia: 0 };
  for (const i of lista) for (const c of CUENTAS) suma[c.id] += i[c.id];
  return suma;
}

// Los últimos meses que tienen registros, del más viejo al más nuevo
export function porMes(lista: Ingreso[], cuantos = 6) {
  const meses = [...new Set(lista.map((i) => i.fecha.slice(0, 7)))].sort().slice(-cuantos);
  return meses.map((mes) => ({ mes, ...sumar(lista.filter((i) => i.fecha.startsWith(mes))) }));
}
