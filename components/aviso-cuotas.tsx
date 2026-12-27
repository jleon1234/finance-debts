"use client";

import { useEffect, useState } from "react";
import Cuotas from "@/components/cuotas";
import { pagadoEn } from "@/components/fijos";
import type { Fijo, Gasto, Pago } from "@/lib/datos";
import type { Deuda } from "@/lib/deudas";
import type { Idioma } from "@/lib/i18n";
import type { Ingreso } from "@/lib/ingresos";
import { saldos, type Traspaso } from "@/lib/saldos";

type Props = { idioma: Idioma; deudas: Deuda[]; ingresos: Ingreso[]; gastos: Gasto[]; pagos: Pago[]; fijos: Fijo[]; traspasos: Traspaso[] };

// El anuncio de las cuotas del mes, con lo que de verdad queda en Gastos y Gustos
export default function AvisoCuotas({ idioma, deudas, ingresos, gastos, pagos, fijos, traspasos }: Props) {
  const [mes, setMes] = useState("");
  // El mes se toma en el dispositivo, no en el servidor (otra zona horaria)
  useEffect(() => setMes(new Date().toLocaleDateString("en-CA").slice(0, 7)), []);
  if (!mes) return null;

  const saldo = saldos(ingresos, gastos, pagos, mes, traspasos);
  // Los pagos fijos que faltan este mes ya están comprometidos
  const porPagar = (cuenta: Fijo["cuenta"]) =>
    fijos.filter((f) => f.cuenta === cuenta && !pagadoEn(f, mes)).reduce((s, f) => s + f.monto, 0);

  return (
    <Cuotas
      idioma={idioma} deudas={deudas} pagos={pagos} mes={mes} sinSueldo={saldo.gastos.entro === 0} fijos={porPagar("gastos")}
      gastos={saldo.gastos.queda - porPagar("gastos")} gustos={saldo.gustos.queda - porPagar("gustos")}
    />
  );
}
