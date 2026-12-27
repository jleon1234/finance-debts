"use client";

import { Check, Trash2 } from "lucide-react";
import { useState } from "react";
import { refrescar } from "@/app/actions";
import { confirmar, toast } from "@/components/avisos";
import type { Fijo } from "@/lib/datos";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import { anotarGasto } from "@/lib/registrar";
import { aCentavos, dinero } from "@/lib/reparto";
import type { Saldo } from "@/lib/saldos";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { idioma: Idioma; usuario: string | null; fijos: Fijo[]; saldo: Record<"gastos" | "gustos", Saldo>; hoy: string };

export const pagadoEn = (f: Fijo, mes: string) => f.pagado.some((fecha) => fecha.startsWith(mes));

// Lo que se paga todos los meses: se anota una vez y cada mes se marca como pagado
export default function Fijos({ idioma, usuario, fijos, saldo, hoy }: Props) {
  const t = TEXTOS[idioma];
  const [ocupado, setOcupado] = useState(false);
  const mes = hoy.slice(0, 7);
  const total = fijos.reduce((s, f) => s + f.monto, 0);
  const falta = fijos.filter((f) => !pagadoEn(f, mes)).reduce((s, f) => s + f.monto, 0);

  const guardar = async (accion: () => PromiseLike<{ error: unknown }>, listo: string) => {
    setOcupado(true);
    const { error } = await accion();
    toast(error ? t.errorCambio : listo, Boolean(error));
    if (!error) await refrescar();
    setOcupado(false);
    return !error;
  };

  const crear = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);
    const nombre = String(datos.get("nombre") ?? "").trim();
    const monto = aCentavos(String(datos.get("monto") ?? ""));
    if (!usuario || !nombre || monto <= 0) return;
    const ok = await guardar(
      () => crearClienteNavegador().from("pagos_fijos").insert({ user_id: usuario, nombre, monto, dia: Number(datos.get("dia")) || null, cuenta: String(datos.get("cuenta")) }),
      t.fijoAgregado,
    );
    if (ok) formulario.reset();
  };

  const pagar = async (f: Fijo) => {
    if (!usuario) return;
    const excede = f.monto - saldo[f.cuenta].queda;
    const cuenta = t.cuentas[f.cuenta].nombre;
    const pregunta = excede > 0 ? t.tePasas(dinero(excede), cuenta) : t.confirmarFijo(f.nombre, dinero(f.monto), cuenta);
    if (!(await confirmar(pregunta, excede > 0 ? t.siAnotar : t.siPagar))) return;
    await guardar(() => anotarGasto(crearClienteNavegador(), usuario, { nombre: f.nombre, cuenta: f.cuenta, centavos: f.monto, fecha: hoy, fijo: f.id }), t.pagoAnotado);
  };

  const borrar = async (f: Fijo) => {
    if (!(await confirmar(t.confirmarBorrarFijo(f.nombre), t.siBorrar, true))) return;
    await guardar(() => crearClienteNavegador().from("pagos_fijos").delete().eq("id", f.id), t.borrado);
  };

  return (
    <section className="tarjeta plan">
      <h2>{t.pagosFijos}</h2>
      <p className="suave chico">{fijos.length === 0 ? t.sinFijos : t.fijosResumen(dinero(total), dinero(falta))}</p>
      <ul className="historial">
        {fijos.map((f) => (
          <li key={f.id}>
            <div className="fila">
              <div className="crece">
                <strong>{f.nombre}: {dinero(f.monto)}</strong>
                <p className="suave chico">{t.cuentas[f.cuenta].nombre}{f.dia ? ` · ${t.venceDia(f.dia)}` : ""}</p>
              </div>
              {pagadoEn(f, mes) ? (
                <span className="listo"><Check aria-hidden size={18} />{t.pagadoListo}</span>
              ) : (
                <button type="button" className="chip" disabled={!usuario || !hoy || ocupado} onClick={() => pagar(f)}>{t.pagar}</button>
              )}
              <button type="button" className="icono" aria-label={t.borrarFijo(f.nombre)} disabled={ocupado} onClick={() => borrar(f)}><Trash2 aria-hidden size={18} /></button>
            </div>
          </li>
        ))}
      </ul>

      <details className="agregar">
        <summary>+ {t.agregarFijo}</summary>
      <form className="nueva" onSubmit={crear}>
        <label>{t.nombreFijo}<input name="nombre" required maxLength={80} placeholder={t.ejemploFijo} /></label>
        <div className="dos">
          <label>{t.montoCampo}<input name="monto" inputMode="decimal" required /></label>
          <label>{t.diaFijo}<input name="dia" type="number" min={1} max={31} /></label>
        </div>
        <label>
          {t.deQueCuenta}
          <select name="cuenta">
            <option value="gastos">{t.cuentas.gastos.nombre}</option>
            <option value="gustos">{t.cuentas.gustos.nombre}</option>
          </select>
        </label>
        <button className="principal" disabled={!usuario || ocupado}>{t.agregarFijo}</button>
      </form>
      </details>
    </section>
  );
}
