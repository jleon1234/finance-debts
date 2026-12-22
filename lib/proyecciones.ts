import type { Deuda } from "./deudas";
import { sueldos, totalDe, type Ingreso } from "./ingresos";

// Lo que suele entrar al mes y qué parte se guarda, según los últimos 6 pagos
export function promedios(ingresos: Ingreso[]) {
  const ultimos = sueldos(ingresos).slice(0, 6);
  if (!ultimos.length) return { ingresoMensual: 0, pctAhorro: 20 };
  const mensual = ultimos.reduce((s, i) => s + totalDe(i) * (i.periodo === "quincena" ? 2 : 1), 0) / ultimos.length;
  const total = ultimos.reduce((s, i) => s + totalDe(i), 0);
  const guardado = ultimos.reduce((s, i) => s + i.ahorro + i.emergencia, 0);
  return { ingresoMensual: Math.round(mensual), pctAhorro: total ? Math.round((guardado / total) * 100) : 20 };
}

type Entrada = { guardado: number; ingresoMensual: number; pctAhorro: number; deudas: Deuda[]; extra: number; meses: number };

// Mes a mes: lo guardado crece y las deudas bajan. Al terminar una, su cuota pasa a la siguiente.
export function proyectar({ guardado, ingresoMensual, pctAhorro, deudas, extra, meses }: Entrada) {
  const activas = deudas.filter((d) => d.saldo > 0).sort((a, b) => b.interes - a.interes);
  const saldos = activas.map((d) => d.saldo);
  const presupuesto = activas.reduce((s, d) => s + d.cuota, 0) + extra;
  const total = () => saldos.reduce((a, b) => a + b, 0);

  const puntos = [{ mes: 0, ahorrado: guardado, deuda: total() }];
  let libreEn: number | null = activas.length ? null : 0;

  for (let mes = 1; mes <= 600 && (mes <= meses || libreEn === null); mes++) {
    let bolsa = presupuesto;
    activas.forEach((d, i) => {
      saldos[i] += Math.round((saldos[i] * d.interes) / 1200);
      const pago = Math.min(d.cuota, saldos[i], bolsa);
      saldos[i] -= pago;
      bolsa -= pago;
    });
    saldos.forEach((s, i) => {
      const pago = Math.min(s, bolsa);
      saldos[i] -= pago;
      bolsa -= pago;
    });
    if (libreEn === null && total() === 0) libreEn = mes;
    if (mes <= meses) puntos.push({ mes, ahorrado: guardado + Math.round((ingresoMensual * pctAhorro * mes) / 100), deuda: total() });
  }
  return { puntos, libreEn };
}
