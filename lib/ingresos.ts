import { CUENTAS } from "./reparto";

export type Cuenta = (typeof CUENTAS)[number]["id"];
export type Ingreso = Record<Cuenta, number> & { id: string; fecha: string; periodo: "quincena" | "mes"; metodo: string };

export const totalDe = (i: Record<Cuenta, number>) => CUENTAS.reduce((s, c) => s + i[c.id], 0);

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
