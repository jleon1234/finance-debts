"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { refrescar } from "@/app/actions";
import { confirmar, toast } from "@/components/avisos";
import type { Meta } from "@/lib/datos";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import { anotarGasto } from "@/lib/registrar";
import { aCentavos, dinero } from "@/lib/reparto";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { idioma: Idioma; usuario: string | null; metas: Meta[]; ahorro: number; hoy: string };

// Las cosas que quieres comprar. La plata sale de Ahorro: apartar solo la reserva.
export default function Metas({ idioma, usuario, metas, ahorro, hoy }: Props) {
  const t = TEXTOS[idioma];
  const [ocupado, setOcupado] = useState(false);
  const libre = ahorro - metas.reduce((s, m) => s + m.guardado, 0);
  const tabla = () => crearClienteNavegador().from("savings_goals");

  const guardar = async (accion: () => PromiseLike<{ error: unknown }>, listo: string) => {
    setOcupado(true);
    const { error } = await accion();
    setOcupado(false);
    toast(error ? t.errorCambio : listo, Boolean(error));
    if (!error) void refrescar();
    return !error;
  };

  const crear = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);
    const nombre = String(datos.get("nombre") ?? "").trim();
    const precio = aCentavos(String(datos.get("precio") ?? ""));
    if (!usuario || !nombre || precio <= 0) return;
    const ok = await guardar(
      () => tabla().insert({ user_id: usuario, name: nombre, target_amount: precio / 100, target_date: datos.get("fecha") || null }),
      t.metaCreada,
    );
    if (ok) formulario.reset();
  };

  const apartar = async (e: React.FormEvent<HTMLFormElement>, m: Meta) => {
    e.preventDefault();
    const formulario = e.currentTarget;
    const valor = Math.min(aCentavos(String(new FormData(formulario).get("monto") ?? "")), m.objetivo - m.guardado);
    if (!usuario || valor <= 0) return;
    if (valor > libre) return toast(t.noHayAhorro(dinero(Math.max(0, libre))), true);
    if (await guardar(() => tabla().update({ saved_amount: (m.guardado + valor) / 100 }).eq("id", m.id), t.apartadoListo)) formulario.reset();
  };

  const comprar = async (m: Meta) => {
    if (!usuario) return;
    if (m.objetivo > ahorro) return toast(t.noHayAhorro(dinero(Math.max(0, ahorro))), true);
    if (!(await confirmar(t.confirmarCompra(m.nombre, dinero(m.objetivo)), t.siComprar))) return;
    await guardar(async () => {
      const db = crearClienteNavegador();
      const gasto = await anotarGasto(db, usuario, { nombre: m.nombre, cuenta: "ahorro", centavos: m.objetivo, fecha: hoy });
      return gasto.error ? gasto : db.from("savings_goals").update({ status: "done" }).eq("id", m.id);
    }, t.compraAnotada);
  };

  const borrar = async (m: Meta) => {
    if (!(await confirmar(t.confirmarBorrarMeta(m.nombre), t.siBorrar, true))) return;
    await guardar(() => tabla().delete().eq("id", m.id), t.borrado);
  };

  // Cuánto apartar al mes para llegar a la fecha
  const alMes = (m: Meta) => {
    if (!m.fecha || !hoy) return 0;
    const [a, b] = [hoy, m.fecha].map((f) => Number(f.slice(0, 4)) * 12 + Number(f.slice(5, 7)));
    return Math.ceil((m.objetivo - m.guardado) / Math.max(1, b - a));
  };

  return (
    <section className="tarjeta plan">
      <h2>{t.misMetas}</h2>
      <p className="suave chico">{t.metasSalenDe(dinero(Math.max(0, libre)))}</p>
      <ul className="historial">
        {metas.map((m) => (
          <li key={m.id}>
            <div className="fila">
              <div className="crece">
                <strong>{m.nombre}</strong>
                <p className="suave chico">
                  {t.apartadoDe(dinero(m.guardado), dinero(m.objetivo))}
                  {m.fecha && ` · ${t.paraFecha(m.fecha)}`}
                  {m.guardado < m.objetivo && alMes(m) > 0 && ` · ${t.apartaAlMes(dinero(alMes(m)))}`}
                </p>
              </div>
              <button type="button" className="icono" aria-label={t.borrarMeta(m.nombre)} onClick={() => borrar(m)}><Trash2 aria-hidden size={18} /></button>
            </div>
            <div className="avance" role="progressbar" aria-label={m.nombre} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((m.guardado / m.objetivo) * 100) || 0)}>
              <span style={{ width: `${Math.min(100, (m.guardado / m.objetivo) * 100 || 0)}%` }} />
            </div>
            {m.guardado < m.objetivo ? (
              <form className="fila abono" onSubmit={(e) => void apartar(e, m)}>
                <input name="monto" inputMode="decimal" required placeholder={t.montoCampo} aria-label={`${t.apartar}: ${m.nombre}`} />
                <button className="chip" disabled={!usuario || ocupado}>{t.apartar}</button>
              </form>
            ) : (
              <button type="button" className="chip" disabled={!usuario || ocupado} onClick={() => comprar(m)}>{t.yaLoCompre}</button>
            )}
          </li>
        ))}
      </ul>

      <details className="agregar">
        <summary>+ {t.agregarMeta}</summary>
      <form className="nueva" onSubmit={crear}>
        <label>{t.queQuieres}<input name="nombre" required maxLength={80} placeholder={t.ejemploMeta} /></label>
        <div className="dos">
          <label>{t.cuantoCuesta}<input name="precio" inputMode="decimal" required /></label>
          <label>{t.paraCuando}<input name="fecha" type="date" /></label>
        </div>
        <button className="principal" disabled={!usuario || ocupado}>{t.agregarMeta}</button>
      </form>
      </details>
    </section>
  );
}
