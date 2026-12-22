"use client";

import { useEffect, useState } from "react";
import Registrar from "@/components/registrar";
import type { Gasto, Pago } from "@/lib/datos";
import type { Deuda } from "@/lib/deudas";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import type { Ingreso } from "@/lib/ingresos";
import { saldos, type Traspaso } from "@/lib/saldos";

type Props = {
  idioma: Idioma; usuario: string | null; ingresos: Ingreso[]; deudas: Deuda[];
  gastos: Gasto[]; pagos: Pago[]; traspasos: Traspaso[] | null; errorCarga?: boolean;
};

export default function Anotar({ idioma, usuario, ingresos, deudas, gastos, pagos, traspasos, errorCarga }: Props) {
  const t = TEXTOS[idioma];
  const [hoy, setHoy] = useState("");
  // La fecha se toma en el dispositivo, no en el servidor (otra zona horaria)
  useEffect(() => setHoy(new Date().toLocaleDateString("en-CA")), []);
  const saldo = saldos(ingresos, gastos, pagos, hoy.slice(0, 7), traspasos ?? []);

  return (
    <div className="vista">
      <h1>{t.anotarRapido}</h1>
      {errorCarga && <p className="mensaje error" role="alert">{t.errorHistorial}</p>}
      {/* Sin la fecha los saldos de este mes saldrían en cero */}
      {hoy && <Registrar idioma={idioma} usuario={usuario} deudas={deudas} saldo={saldo} conTraspasos={traspasos !== null} />}
    </div>
  );
}
