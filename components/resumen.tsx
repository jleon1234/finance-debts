"use client";

import { Gamepad2, PiggyBank, ShieldCheck, ShoppingBasket, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { refrescar } from "@/app/actions";
import { confirmar, toast } from "@/components/avisos";
import Explicar from "@/components/explicar";
import Fijos from "@/components/fijos";
import Metas from "@/components/metas";
import type { Fijo, Gasto, Meta, Pago } from "@/lib/datos";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import { porMes, sumar, totalDe, type Ingreso } from "@/lib/ingresos";
import { CUENTAS, dinero, METODOS, type Metodo } from "@/lib/reparto";
import { esCuenta, saldos, type Traspaso } from "@/lib/saldos";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { idioma: Idioma; usuario: string | null; pagos?: Pago[]; ingresos: Ingreso[]; gastos?: Gasto[]; metas?: Meta[]; fijos?: Fijo[] | null; traspasos?: Traspaso[] | null; errorCarga?: boolean };
type Filtro = "mes" | "anio" | "todo";
const ICONOS = { gastos: ShoppingBasket, gustos: Gamepad2, ahorro: PiggyBank, emergencia: ShieldCheck };

export default function Resumen({ idioma, usuario, pagos = [], ingresos, gastos = [], metas = [], fijos = [], traspasos = [], errorCarga }: Props) {
  const t = TEXTOS[idioma];
  const [filtro, setFiltro] = useState<Filtro>("todo");
  const [hoy, setHoy] = useState("");
  const [borrados, setBorrados] = useState<string[]>([]);

  // La fecha se toma en el dispositivo, no en el servidor (otra zona horaria)
  useEffect(() => setHoy(new Date().toLocaleDateString("en-CA")), []);

  const vivos = ingresos.filter((i) => !borrados.includes(i.id));
  const prefijo = filtro === "mes" ? hoy.slice(0, 7) : filtro === "anio" ? hoy.slice(0, 4) : "";
  const visibles = vivos.filter((i) => i.fecha.startsWith(prefijo));
  const suma = sumar(visibles);
  const meses = porMes(vivos);
  const tope = Math.max(1, ...meses.map((m) => m.ahorro + m.emergencia));

  const saldo = saldos(vivos, gastos.filter((g) => !borrados.includes(g.id)), pagos, hoy.slice(0, 7), traspasos ?? []);
  const avisos = (["gastos", "gustos"] as const).flatMap((id) => {
    const { entro, salio, queda } = saldo[id];
    const nombre = t.cuentas[id].nombre;
    if (queda < 0) return [t.tePasaste(dinero(-queda), nombre)];
    if (salio > 0 && queda === 0) return [t.sinSaldo(nombre)];
    return entro > 0 && queda <= entro * 0.2 ? [t.quedaPoco(dinero(queda), nombre)] : [];
  });
  const vivas = metas.filter((m) => !borrados.includes(m.id));
  const apartado = vivas.reduce((s, m) => s + m.guardado, 0);
  const formatear = (fecha: string, opciones: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(idioma, { ...opciones, timeZone: "UTC" }).format(new Date(fecha));

  const borrarGasto = async (g: Gasto) => {
    if (!(await confirmar(t.confirmarBorrarGasto(g.nombre, dinero(g.monto)), t.siBorrar, true))) return;
    const { error } = await crearClienteNavegador().from("expenses").delete().eq("id", g.id);
    if (error) return toast(t.errorBorrar, true);
    setBorrados((b) => [...b, g.id]);
    toast(t.borrado);
    void refrescar();
  };

  const borrar = async (i: Ingreso) => {
    if (!(await confirmar(t.confirmarBorrar(dinero(totalDe(i))) + (i.deuda ? " " + t.pagoQueda : ""), t.siBorrar, true))) return;
    const { error } = await crearClienteNavegador().from("ingresos").delete().eq("id", i.id);
    if (error) return toast(t.errorBorrar, true);
    setBorrados((b) => [...b, i.id]);
    toast(t.borrado);
    void refrescar();
  };

  return (
    <div className="vista">
      <div className="titulo-vista">
        <h1>{t.resumen}</h1>
        <div className="segmentos compacto" role="group" aria-label={t.periodoVista}>
          {(["mes", "anio", "todo"] as const).map((f) => (
            <button type="button" key={f} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{t.filtros[f]}</button>
          ))}
        </div>
      </div>

      {errorCarga && <p className="mensaje error" role="alert">{t.errorHistorial}</p>}

      {!errorCarga && vivos.length === 0 && (
        <section className="tarjeta vacio">
          <p>{t.sinRegistros}</p>
          <Link href="/repartir" className="principal">{t.guardarPrimero}</Link>
        </section>
      )}

      <section className="hero">
          <p>{t.llevasGuardado}</p>
          <p className="gran-total">{dinero(saldo.ahorro.queda + saldo.emergencia.queda)}</p>
          <PiggyBank className="hero-dibujo" aria-hidden size={120} strokeWidth={1.4} />
          <p className="chico">{t.recibido}: {dinero(totalDe(suma))} · {t.pagos(visibles.length)}</p>
      </section>

      {hoy && avisos.map((a) => <p key={a} className="mensaje error" role="alert">{a}</p>)}

      <h2>{t.cuantoQueda}</h2>
      <ul className="totales">
        {CUENTAS.map((c) => {
          const Icono = ICONOS[c.id];
          const { entro, salio, queda } = saldo[c.id];
          const resto = entro > 0 ? Math.round(Math.min(1, Math.max(0, queda / entro)) * 100) : 0;
          return (
            <li key={c.id} className="tarjeta cuenta viva" style={{ "--color": c.color } as React.CSSProperties}>
              <div className="ficha"><Icono aria-hidden size={22} /></div>
              <p className="chico"><Explicar idioma={idioma} cuenta={c.id} /></p>
              <p className="valor"><strong>{hoy ? dinero(queda) : "…"}</strong></p>
              <div className="nivel" role="progressbar" aria-label={t.cuentas[c.id].nombre} aria-valuemin={0} aria-valuemax={100} aria-valuenow={resto}>
                <span style={{ width: `${resto}%` }} />
              </div>
              <p className="suave chico">{t.entroSalio(dinero(entro), dinero(salio))}</p>
              {c.id === "ahorro" && apartado > 0 && <p className="suave chico">{t.enMetas(dinero(apartado))}</p>}
            </li>
          );
        })}
      </ul>

      <div className="dos-mitades">
        {fijos && <Fijos idioma={idioma} usuario={usuario} fijos={fijos} saldo={saldo} hoy={hoy} />}
        <Metas idioma={idioma} usuario={usuario} metas={vivas} ahorro={saldo.ahorro.queda} hoy={hoy} />
      </div>

      <div className="dos-mitades">
            <section className="tarjeta grafico">
              <h2>{t.ahorroPorMes}</h2>
              <p className="leyenda chico">
                <span><i className="ahorro" />{t.cuentas.ahorro.nombre}</span>
                <span><i className="emergencia" />{t.cuentas.emergencia.nombre}</span>
              </p>
              <ul className="barras">
                {meses.map((m) => (
                  <li
                    key={m.mes} tabIndex={0}
                    title={`${t.cuentas.ahorro.nombre}: ${dinero(m.ahorro)}\n${t.cuentas.emergencia.nombre}: ${dinero(m.emergencia)}`}
                    aria-label={`${formatear(m.mes + "-01", { month: "long", year: "numeric" })}. ${t.cuentas.ahorro.nombre}: ${dinero(m.ahorro)}. ${t.cuentas.emergencia.nombre}: ${dinero(m.emergencia)}.`}
                  >
                    <span className="chico">{formatear(m.mes + "-01", { month: "short", year: "2-digit" })}</span>
                    <span className="pista">
                      <span className="ahorro" style={{ width: `${(m.ahorro / tope) * 100}%` }} />
                      <span className="emergencia" style={{ width: `${(m.emergencia / tope) * 100}%` }} />
                    </span>
                    <b className="chico">{dinero(m.ahorro + m.emergencia)}</b>
                  </li>
                ))}
              </ul>
            </section>

          {gastos.length > 0 && (
                <section className="tarjeta">
                  <h2>{t.gastosRecientes}</h2>
                  <ul className="historial">
                    {gastos.filter((g) => !borrados.includes(g.id)).slice(0, 5).map((g) => (
                      <li key={g.id}>
                        <div className="fila">
                          <div className="crece">
                            <div className="fila entre"><strong>{g.nombre}</strong><span>{dinero(g.monto)}</span></div>
                            <p className="suave chico">{esCuenta(g.cuenta) && t.cuentas[g.cuenta].nombre} · {g.fecha}</p>
                          </div>
                          <button type="button" className="icono" aria-label={t.borrarGasto(g.nombre)} onClick={() => borrarGasto(g)}><Trash2 aria-hidden size={18} /></button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
          )}
      </div>

          <details className="tarjeta plegado">
              <summary>{t.historial}</summary>
              {visibles.length === 0 && <p className="suave">{t.sinEnPeriodo}</p>}
              <ul className="historial">
                {visibles.map((i) => (
                  <li key={i.id}>
                    <div className="fila">
                      <div className="crece">
                        <strong>{dinero(totalDe(i))}</strong>
                        <p className="suave chico">
                          {formatear(i.fecha, { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                          {i.periodo === "extra"
                            ? t.ingresoExtra
                            : `${i.periodo === "mes" ? t.mensual : t.quincena} · ${METODOS[i.metodo as Metodo]?.nombre ?? (i.metodo === "ahorrador" ? t.ahorrador : t.propio)}`}
                        </p>
                      </div>
                      <button type="button" className="icono" aria-label={t.borrar(dinero(totalDe(i)))} onClick={() => borrar(i)}>
                        <Trash2 aria-hidden size={18} />
                      </button>
                    </div>
                    <p className="chico detalle-reparto">
                      {!!i.deuda && <span>{t.aUnaDeuda}: {dinero(i.deuda)}</span>}
                      {CUENTAS.filter((c) => i[c.id] > 0).map((c) => (
                        <span key={c.id}><i style={{ background: c.color }} />{t.cuentas[c.id].nombre} {dinero(i[c.id])}</span>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
          </details>
    </div>
  );
}
