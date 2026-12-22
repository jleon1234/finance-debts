"use client";

import { useState } from "react";
import { refrescar } from "@/app/actions";
import type { Deuda } from "@/lib/deudas";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import type { Cuenta } from "@/lib/ingresos";
import { anotarExtra, anotarGasto, type Destino } from "@/lib/registrar";
import { aCentavos, CUENTAS, dinero } from "@/lib/reparto";
import type { Saldo } from "@/lib/saldos";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { idioma: Idioma; usuario: string | null; deudas: Deuda[]; saldo: Record<Cuenta, Saldo> };

export default function Registrar({ idioma, usuario, deudas, saldo }: Props) {
  const t = TEXTOS[idioma];
  const [tipo, setTipo] = useState<"gasto" | "extra">("gasto");
  const [destino, setDestino] = useState<Destino>("ahorro");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; mal?: boolean } | null>(null);
  const activas = deudas.filter((d) => d.saldo > 0);

  const guardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);
    const campo = (n: string) => String(datos.get(n) ?? "").trim();
    const centavos = aCentavos(campo("monto"));
    if (!usuario || centavos <= 0) return;
    const db = crearClienteNavegador();
    const fecha = new Date().toLocaleDateString("en-CA");

    let accion: () => PromiseLike<{ error: unknown }>;
    if (tipo === "gasto") {
      const cuenta = campo("cuenta") as Cuenta;
      const falta = centavos - saldo[cuenta].queda;
      if (falta > 0 && !window.confirm(t.tePasas(dinero(falta), t.cuentas[cuenta].nombre))) return;
      accion = () => anotarGasto(db, usuario, { nombre: campo("nombre"), cuenta, centavos, fecha });
    } else {
      const deuda = activas.find((d) => d.id === campo("deuda"));
      if (destino === "deuda" && !deuda) return;
      if (deuda && destino === "deuda" && centavos > deuda.saldo) return setAviso({ texto: t.masQueSaldo(dinero(deuda.saldo)), mal: true });
      accion = () => anotarExtra(db, usuario, { centavos, destino, deuda: deuda?.id, fecha });
    }

    setEnviando(true);
    const { error } = await accion();
    setEnviando(false);
    setAviso(error ? { texto: t.errorCambio, mal: true } : { texto: t.anotado });
    if (error) return;
    formulario.reset();
    void refrescar();
  };

  return (
    <form className="tarjeta nueva" onSubmit={guardar}>
      <div className="segmentos compacto" role="group" aria-label={t.queAnotar}>
        {(["gasto", "extra"] as const).map((x) => (
          <button type="button" key={x} aria-pressed={tipo === x} onClick={() => { setTipo(x); setAviso(null); }}>
            {x === "gasto" ? t.anotarGasto : t.ingresoExtra}
          </button>
        ))}
      </div>
      <div className="dos">
        <label>{t.montoCampo}<input name="monto" inputMode="decimal" required /></label>
        {tipo === "gasto" ? (
          <label>{t.deQueCuenta}
            <select name="cuenta" defaultValue="gustos">
              {CUENTAS.map((c) => <option key={c.id} value={c.id}>{t.cuentas[c.id].nombre} ({dinero(saldo[c.id].queda)})</option>)}
            </select>
          </label>
        ) : (
          <label>{t.aDonde}
            <select value={destino} onChange={(e) => setDestino(e.target.value as Destino)}>
              {activas.length > 0 && <option value="deuda">{t.aUnaDeuda}</option>}
              {CUENTAS.map((c) => <option key={c.id} value={c.id}>{t.cuentas[c.id].nombre}</option>)}
              <option value="repartido">{t.opRepartido}</option>
            </select>
          </label>
        )}
      </div>
      {tipo === "gasto" && <label>{t.enQue}<input name="nombre" required maxLength={80} /></label>}
      {tipo === "extra" && destino === "deuda" && (
        <label>{t.cualDeuda}
          <select name="deuda">{activas.map((d) => <option key={d.id} value={d.id}>{d.nombre} ({dinero(d.saldo)})</option>)}</select>
        </label>
      )}
      <button className="principal" disabled={!usuario || enviando}>{t.anotar}</button>
      {aviso && <p className={`mensaje ${aviso.mal ? "error" : "ok"}`} role="status">{aviso.texto}</p>}
      {!usuario && <p className="suave chico">{t.demoNoGuarda}</p>}
    </form>
  );
}
