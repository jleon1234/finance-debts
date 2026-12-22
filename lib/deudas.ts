// Todos los montos en centavos
export type Deuda = { id: string; nombre: string; acreedor: string; original: number; saldo: number; cuota: number; interes: number; dia: number | null; pausada?: boolean };
export type Estrategia = "interes" | "pequena";

export type Linea = { id: string; gastos: number; gustos: number; extra: number; total: number; pagado: number; pendiente: number };

type Entrada = {
  deudas: Deuda[]; gastos: number; gustos: number; periodo: "quincena" | "mes";
  pctExtra: number; estrategia: Estrategia; pagado: Record<string, number>;
};

// Las cuotas salen de Gastos (si no alcanza, de Gustos). El extra sale de Gustos y va a una deuda a la vez.
export function planear({ deudas, gastos, gustos, periodo, pctExtra, estrategia, pagado }: Entrada) {
  const orden = deudas
    // Saldo al empezar el periodo, para que el plan no cambie al ir marcando pagos
    .map((d) => ({ ...d, base: d.saldo + (pagado[d.id] ?? 0) }))
    .filter((d) => d.base > 0)
    .sort((a, b) => (estrategia === "interes" ? b.interes - a.interes || a.base - b.base : a.base - b.base || b.interes - a.interes));

  let libreGastos = gastos, libreGustos = gustos, faltante = 0;
  const lineas = orden.map((d) => {
    const cuota = Math.min(d.base, periodo === "quincena" ? Math.ceil(d.cuota / 2) : d.cuota);
    const deGastos = Math.min(cuota, libreGastos);
    libreGastos -= deGastos;
    const deGustos = Math.min(cuota - deGastos, libreGustos);
    libreGustos -= deGustos;
    faltante += cuota - deGastos - deGustos;
    return { id: d.id, base: d.base, gastos: deGastos, gustos: deGustos, extra: 0 };
  });

  let bolsa = Math.floor((libreGustos * pctExtra) / 100);
  for (const l of lineas) {
    l.extra = Math.min(bolsa, l.base - l.gastos - l.gustos);
    bolsa -= l.extra;
    libreGustos -= l.extra;
  }

  const resultado: Linea[] = lineas.map(({ base: _, ...l }) => {
    const total = l.gastos + l.gustos + l.extra;
    const hecho = pagado[l.id] ?? 0;
    return { ...l, total, pagado: hecho, pendiente: Math.max(0, total - hecho) };
  });
  return { lineas: resultado, libreGastos, libreGustos, faltante };
}

// Meses que faltan pagando solo la cuota. null si la cuota no alcanza a bajar la deuda.
export function mesesRestantes(saldo: number, cuota: number, interesAnual: number) {
  if (saldo <= 0) return 0;
  let resto = saldo;
  for (let mes = 1; mes <= 600; mes++) {
    resto += Math.round((resto * interesAnual) / 1200) - cuota;
    if (resto <= 0) return mes;
  }
  return null;
}

// Las cuotas de este mes (AAAA-MM) y de qué cuenta alcanza para pagar lo que falta
export function cuotasDelMes(deudas: Deuda[], pagos: { deuda: string; monto: number; fecha: string }[], mes: string, quedaGastos: number, quedaGustos: number) {
  const lista = deudas.flatMap((d) => {
    const pagado = pagos.filter((p) => p.deuda === d.id && p.fecha.startsWith(mes)).reduce((s, p) => s + p.monto, 0);
    const cuota = Math.min(d.cuota, d.saldo + pagado);
    return cuota > 0 ? [{ id: d.id, nombre: d.nombre, dia: d.dia, cuota, falta: Math.max(0, cuota - pagado) }] : [];
  });
  const total = lista.reduce((s, l) => s + l.cuota, 0);
  const falta = lista.reduce((s, l) => s + l.falta, 0);
  const deGastos = Math.min(falta, Math.max(0, quedaGastos));
  const deGustos = Math.min(falta - deGastos, Math.max(0, quedaGustos));
  return { lista, total, falta, deGastos, deGustos, sinCubrir: falta - deGastos - deGustos };
}
