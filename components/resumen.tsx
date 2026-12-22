"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { refrescar } from "@/app/actions";
import type { Gasto, Meta } from "@/lib/datos";
import type { Deuda } from "@/lib/deudas";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import { porMes, sumar, totalDe, type Ingreso } from "@/lib/ingresos";
import { CUENTAS, dinero, METODOS, type Metodo } from "@/lib/reparto";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { idioma: Idioma; ingresos: Ingreso[]; deudas: Deuda[]; gastos?: Gasto[]; metas?: Meta[]; errorCarga?: boolean };
type Filtro = "mes" | "anio" | "todo";

export default function Resumen({ idioma, ingresos, deudas, gastos = [], metas = [], errorCarga }: Props) {
  const t = TEXTOS[idioma];
  const [filtro, setFiltro] = useState<Filtro>("todo");
  const [hoy, setHoy] = useState("");
  const [borrados, setBorrados] = useState<string[]>([]);
  const [errorBorrar, setErrorBorrar] = useState(false);

  // La fecha se toma en el dispositivo, no en el servidor (otra zona horaria)
  useEffect(() => setHoy(new Date().toLocaleDateString("en-CA")), []);

  const vivos = ingresos.filter((i) => !borrados.includes(i.id));
  const prefijo = filtro === "mes" ? hoy.slice(0, 7) : filtro === "anio" ? hoy.slice(0, 4) : "";
  const visibles = vivos.filter((i) => i.fecha.startsWith(prefijo));
  const suma = sumar(visibles);
  const meses = porMes(vivos);
  const tope = Math.max(1, ...meses.map((m) => m.ahorro + m.emergencia));

  const debe = deudas.reduce((s, d) => s + d.saldo, 0);
  const pendientes = deudas.filter((d) => d.saldo > 0);

  const formatear = (fecha: string, opciones: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(idioma, { ...opciones, timeZone: "UTC" }).format(new Date(fecha));

  const borrar = async (i: Ingreso) => {
    if (!window.confirm(t.confirmarBorrar(dinero(totalDe(i))))) return;
    const { error } = await crearClienteNavegador().from("ingresos").delete().eq("id", i.id);
    setErrorBorrar(Boolean(error));
    if (error) return;
    setBorrados((b) => [...b, i.id]);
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
      {errorBorrar && <p className="mensaje error" role="alert">{t.errorBorrar}</p>}

      {!errorCarga && vivos.length === 0 && (
        <section className="tarjeta vacio">
          <p>{t.sinRegistros}</p>
          <Link href="/repartir" className="principal">{t.guardarPrimero}</Link>
        </section>
      )}

      <div className="indicadores">
        <section className="hero">
          <p>{t.llevasGuardado}</p>
          <p className="gran-total">{dinero(suma.ahorro + suma.emergencia)}</p>
        </section>
        <section className="tarjeta">
          <p className="suave chico">{t.recibido}</p>
          <p className="cifra">{dinero(totalDe(suma))}</p>
          <p className="suave chico">{t.pagos(visibles.length)}</p>
        </section>
        <Link href="/deudas" className="tarjeta enlace">
          <p className="suave chico">{t.debesEnTotal}</p>
          <p className="cifra">{dinero(debe)}</p>
          <p className="suave chico">{t.cuantasDeudas(pendientes.length)}</p>
        </Link>
      </div>

      <ul className="totales">
        {CUENTAS.map((c) => (
          <li key={c.id} className="tarjeta cuenta" style={{ "--color": c.color } as React.CSSProperties}>
            <p className="suave chico">{t.cuentas[c.id].nombre}</p>
            <p className="valor"><strong>{dinero(suma[c.id])}</strong></p>
          </li>
        ))}
      </ul>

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

            <section className="tarjeta">
              <h2>{t.misDeudas}</h2>
              {pendientes.length === 0 && <p className="suave">{t.sinDeudas} <Link href="/deudas">{t.agregarDeuda}</Link></p>}
              <ul className="historial">
                {pendientes.map((d) => (
                  <li key={d.id}>
                    <div className="fila entre"><strong>{d.nombre}</strong><span>{dinero(d.saldo)}</span></div>
                    <div className="avance" aria-hidden>
                      <span style={{ width: `${d.original ? Math.max(0, (1 - d.saldo / d.original) * 100) : 0}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {(metas.length > 0 || gastos.length > 0) && (
            <div className="dos-mitades">
              {metas.length > 0 && (
                <section className="tarjeta">
                  <h2>{t.misMetas}</h2>
                  <ul className="historial">
                    {metas.map((m) => (
                      <li key={m.id}>
                        <div className="fila entre"><strong>{m.nombre}</strong><span>{dinero(m.objetivo)}</span></div>
                        {m.fecha && <p className="suave chico">{t.paraFecha(m.fecha)}</p>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {gastos.length > 0 && (
                <section className="tarjeta">
                  <h2>{t.gastosRecientes}</h2>
                  <ul className="historial">
                    {gastos.slice(0, 6).map((g) => (
                      <li key={g.id}>
                        <div className="fila entre"><strong>{g.nombre}</strong><span>{dinero(g.monto)}</span></div>
                        <p className="suave chico">{g.categoria} · {g.fecha}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          <section className="tarjeta">
              <h2>{t.historial}</h2>
              {visibles.length === 0 && <p className="suave">{t.sinEnPeriodo}</p>}
              <ul className="historial">
                {visibles.map((i) => (
                  <li key={i.id}>
                    <div className="fila">
                      <div className="crece">
                        <strong>{dinero(totalDe(i))}</strong>
                        <p className="suave chico">
                          {formatear(i.fecha, { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                          {i.periodo === "mes" ? t.mensual : t.quincena} ·{" "}
                          {METODOS[i.metodo as Metodo]?.nombre ?? (i.metodo === "ahorrador" ? t.ahorrador : t.propio)}
                        </p>
                      </div>
                      <button type="button" className="icono" aria-label={t.borrar(dinero(totalDe(i)))} onClick={() => borrar(i)}>
                        <Trash2 aria-hidden size={18} />
                      </button>
                    </div>
                    <p className="chico detalle-reparto">
                      {CUENTAS.map((c) => (
                        <span key={c.id}><i style={{ background: c.color }} />{t.cuentas[c.id].nombre} {dinero(i[c.id])}</span>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
          </section>
    </div>
  );
}
