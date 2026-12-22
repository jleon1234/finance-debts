"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Cabecera from "@/components/cabecera";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import { porMes, sumar, totalDe, type Ingreso } from "@/lib/ingresos";
import { CUENTAS, dinero, METODOS, type Metodo } from "@/lib/reparto";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = { idioma: Idioma; correo: string | null; ingresos: Ingreso[]; errorCarga?: boolean };
type Filtro = "mes" | "anio" | "todo";

export default function Resumen({ idioma, correo, ingresos, errorCarga }: Props) {
  const t = TEXTOS[idioma];
  const router = useRouter();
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

  const formatear = (fecha: string, opciones: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(idioma, { ...opciones, timeZone: "UTC" }).format(new Date(fecha));

  const borrar = async (i: Ingreso) => {
    if (!window.confirm(t.confirmarBorrar(dinero(totalDe(i))))) return;
    const { error } = await crearClienteNavegador().from("ingresos").delete().eq("id", i.id);
    setErrorBorrar(Boolean(error));
    if (error) return;
    setBorrados((b) => [...b, i.id]);
    router.refresh();
  };

  return (
    <main className="pagina app">
      <Cabecera idioma={idioma} correo={correo} />

      {errorCarga && <p className="mensaje error" role="alert">{t.errorHistorial}</p>}
      {errorBorrar && <p className="mensaje error" role="alert">{t.errorBorrar}</p>}

      {!errorCarga && vivos.length === 0 ? (
        <section className="tarjeta vacio">
          <p>{t.sinRegistros}</p>
          <Link href="/" className="principal">{t.guardarPrimero}</Link>
        </section>
      ) : vivos.length > 0 && (
        <>
          <div className="segmentos" role="group" aria-label={t.periodoVista}>
            {(["mes", "anio", "todo"] as const).map((f) => (
              <button type="button" key={f} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{t.filtros[f]}</button>
            ))}
          </div>

          <section className="hero">
            <p>{t.llevasGuardado}</p>
            <p className="gran-total">{dinero(suma.ahorro + suma.emergencia)}</p>
            <p className="chico">{t.deRecibido(dinero(totalDe(suma)), visibles.length)}</p>
          </section>

          <ul className="totales">
            {CUENTAS.map((c) => (
              <li key={c.id} className="tarjeta cuenta" style={{ "--color": c.color } as React.CSSProperties}>
                <p className="suave chico">{t.cuentas[c.id].nombre}</p>
                <p className="valor"><strong>{dinero(suma[c.id])}</strong></p>
              </li>
            ))}
          </ul>

          <div className="columnas">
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
        </>
      )}
    </main>
  );
}
