"use client";

import { useEffect, useState } from "react";
import type { Deuda } from "@/lib/deudas";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import type { Gasto, Pago } from "@/lib/datos";
import type { Ingreso } from "@/lib/ingresos";
import { saldos, type Traspaso } from "@/lib/saldos";
import { promedios, proyectar } from "@/lib/proyecciones";
import { aCentavos, dinero, limitar } from "@/lib/reparto";

type Props = { idioma: Idioma; ingresos: Ingreso[]; deudas: Deuda[]; gastos?: Gasto[]; pagos?: Pago[]; traspasos?: Traspaso[]; errorCarga?: boolean };

export default function Proyecciones({ idioma, ingresos, deudas, gastos = [], pagos = [], traspasos = [], errorCarga }: Props) {
  const t = TEXTOS[idioma];
  const base = promedios(ingresos);
  const [ingreso, setIngreso] = useState(base.ingresoMensual ? String(base.ingresoMensual / 100) : "");
  const [pct, setPct] = useState(base.pctAhorro);
  const [extra, setExtra] = useState("");
  const [meses, setMeses] = useState(12);
  const [marcado, setMarcado] = useState<number | null>(null);
  const [hoy, setHoy] = useState<Date | null>(null);
  useEffect(() => setHoy(new Date()), []);

  const hay = saldos(ingresos, gastos, pagos, "", traspasos);
  const { puntos, libreEn } = proyectar({
    guardado: Math.max(0, hay.ahorro.queda + hay.emergencia.queda), ingresoMensual: aCentavos(ingreso),
    pctAhorro: pct, deudas, extra: aCentavos(extra), meses,
  });

  const nombreMes = (n: number) =>
    hoy ? new Intl.DateTimeFormat(idioma, { month: "short", year: "2-digit" }).format(new Date(hoy.getFullYear(), hoy.getMonth() + n, 1)) : "";

  const final = puntos[puntos.length - 1];
  const punto = puntos[Math.min(marcado ?? puntos.length - 1, puntos.length - 1)];
  const tope = Math.max(1, ...puntos.map((p) => Math.max(p.ahorrado, p.deuda)));
  const linea = (campo: "ahorrado" | "deuda") =>
    puntos.map((p, i) => `${(i / meses) * 100},${100 - (p[campo] / tope) * 100}`).join(" ");

  return (
    <div className="vista">
      <h1>{t.proyecciones}</h1>
      {errorCarga && <p className="mensaje error" role="alert">{t.errorHistorial}</p>}

      <div className="indicadores">
        <section className="hero">
          <p>{t.tendrasGuardado(meses)}</p>
          <p className="gran-total">{dinero(final.ahorrado)}</p>
        </section>
        <section className="tarjeta">
          <p className="suave chico">{t.deudaEntonces}</p>
          <p className="cifra">{dinero(final.deuda)}</p>
        </section>
        <section className="tarjeta">
          <p className="suave chico">{t.libreDeDeudas}</p>
          <p className="cifra">{libreEn === 0 ? t.yaLibre : libreEn === null ? t.sinFecha : nombreMes(libreEn) || "…"}</p>
        </section>
      </div>

      <div className="columnas">
        <section className="tarjeta plan">
          <h2>{t.supuestos}</h2>
          <label htmlFor="ingreso">{t.ingresoMensual}</label>
          <input id="ingreso" className="campo" inputMode="decimal" placeholder="1000" value={ingreso} onChange={(e) => setIngreso(e.target.value)} />
          <label htmlFor="pct">{t.porcentajeGuardado(pct)}</label>
          <input id="pct" type="range" min={0} max={100} value={pct} onChange={(e) => setPct(limitar(Number(e.target.value)))} />
          <label htmlFor="extra">{t.extraDeudas}</label>
          <input id="extra" className="campo" inputMode="decimal" placeholder="0" value={extra} onChange={(e) => setExtra(e.target.value)} />
          <p className="suave chico">{t.notaProyeccion}</p>
        </section>

        <section className="tarjeta plan">
          <div className="segmentos compacto" role="group" aria-label={t.plazo}>
            {[6, 12, 24].map((m) => (
              <button type="button" key={m} aria-pressed={meses === m} onClick={() => { setMeses(m); setMarcado(null); }}>
                {t.nMeses(m)}
              </button>
            ))}
          </div>
          <p className="leyenda chico">
            <span><i className="ahorro" />{t.guardadoSerie}: {dinero(punto.ahorrado)}</span>
            <span><i className="emergencia" />{t.deudaSerie}: {dinero(punto.deuda)}</span>
            <span className="suave">{nombreMes(punto.mes)}</span>
          </p>
          <p className="suave chico">{dinero(tope)}</p>
          <svg
            className="lineas" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={t.graficoProyeccion}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setMarcado(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * meses));
            }}
            onPointerLeave={() => setMarcado(null)}
          >
            {[0, 50, 100].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} className="guia" />)}
            {marcado !== null && <line x1={(punto.mes / meses) * 100} x2={(punto.mes / meses) * 100} y1="0" y2="100" className="guia fuerte" />}
            <polyline points={linea("ahorrado")} stroke="#10a574" />
            <polyline points={linea("deuda")} stroke="#c98500" />
          </svg>
          <p className="fila entre suave chico"><span>{nombreMes(0)}</span><span>{nombreMes(meses)}</span></p>
          <details>
            <summary>{t.verTabla}</summary>
            <table>
              <thead><tr><th>{t.mes}</th><th>{t.guardadoSerie}</th><th>{t.deudaSerie}</th></tr></thead>
              <tbody>
                {puntos.slice(1).map((p) => (
                  <tr key={p.mes}><td>{nombreMes(p.mes)}</td><td>{dinero(p.ahorrado)}</td><td>{dinero(p.deuda)}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      </div>
    </div>
  );
}
