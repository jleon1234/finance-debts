"use client";

import { Gamepad2, Minus, PiggyBank, Plus, ShieldCheck, ShoppingBasket } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Cabecera from "@/components/cabecera";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import { aCentavos, CUENTAS, dinero, limitar, METODOS, repartir, type Estado, type Metodo } from "@/lib/reparto";
import { crearClienteNavegador } from "@/lib/supabase/client";

const ICONOS = { gastos: ShoppingBasket, gustos: Gamepad2, ahorro: PiggyBank, emergencia: ShieldCheck };

type Props = { idioma: Idioma; usuario: { id: string; correo: string } | null; inicial: Estado; errorCarga?: boolean };

export default function Calculadora({ idioma, usuario, inicial, errorCarga }: Props) {
  const t = TEXTOS[idioma];
  const [estado, setEstado] = useState(inicial);
  const [guardado, setGuardado] = useState<"" | "guardando" | "guardado" | "errorGuardar">("");
  const cambiado = useRef(false);
  const pendiente = useRef<Estado | null>(null);
  const [fecha, setFecha] = useState("");
  const [aviso, setAviso] = useState<"" | "sueldoGuardado" | "errorSueldo">("");
  const [guardandoSueldo, setGuardandoSueldo] = useState(false);

  // La fecha de hoy según el dispositivo
  useEffect(() => setFecha(new Date().toLocaleDateString("en-CA")), []);

  // Si cambias de pantalla antes de que se guarde, se guarda al salir
  useEffect(() => () => {
    if (pendiente.current && usuario && !errorCarga) {
      void crearClienteNavegador().from("preferencias")
        .upsert({ user_id: usuario.id, datos: pendiente.current, actualizado: new Date().toISOString() })
        .then();
    }
  }, [usuario, errorCarga]);

  // Guarda solo, un momento después del último cambio. Si no se pudo cargar, no pisa lo guardado.
  useEffect(() => {
    if (!cambiado.current || !usuario || errorCarga) return;
    setGuardado("guardando");
    pendiente.current = estado;
    const espera = setTimeout(async () => {
      pendiente.current = null;
      const { error } = await crearClienteNavegador()
        .from("preferencias")
        .upsert({ user_id: usuario.id, datos: estado, actualizado: new Date().toISOString() });
      setGuardado(error ? "errorGuardar" : "guardado");
    }, 700);
    return () => clearTimeout(espera);
  }, [estado, usuario, errorCarga]);

  const cambiar = (parcial: Partial<Estado>) => {
    cambiado.current = true;
    setAviso("");
    setEstado((e) => ({ ...e, ...parcial }));
  };

  const pct: readonly number[] = METODOS[estado.metodo].pct ?? estado.propio;
  const centavos = aCentavos(estado.monto);
  const partes = repartir(centavos, pct);
  const suma = pct.reduce((a, b) => a + b, 0);

  const ajustar = (i: number, valor: number) => {
    const propio = [...pct];
    propio[i] = limitar(valor);
    cambiar({ metodo: "propio", propio });
  };

  const listo = centavos > 0 && suma === 100 && fecha !== "";

  const guardarSueldo = async () => {
    setGuardandoSueldo(true);
    const [gastos, gustos, ahorro, emergencia] = partes;
    const { error } = await crearClienteNavegador()
      .from("ingresos")
      .insert({ fecha, periodo: estado.periodo, metodo: estado.metodo, gastos, gustos, ahorro, emergencia });
    setGuardandoSueldo(false);
    if (error) return setAviso("errorSueldo");
    cambiar({ monto: "" }); // evita guardar dos veces el mismo pago
    setAviso("sueldoGuardado");
  };

  // Franjas del círculo, cada una con el color de su cuenta
  let inicio = 0;
  const escala = 100 / Math.max(suma, 100);
  const franjas = CUENTAS.map((c, i) => {
    const desde = inicio;
    inicio += pct[i] * escala;
    return `${c.color} ${desde}% ${inicio}%`;
  });
  const circulo = `conic-gradient(${franjas.join(", ")}, rgba(255,255,255,.1) ${inicio}% 100%)`;

  return (
    <main className="pagina app">
      <Cabecera idioma={idioma} correo={usuario ? usuario.correo : null} />

      {errorCarga && (
        <p className="mensaje error" role="alert">
          {t.errorCarga}
        </p>
      )}

      <div className="columnas">
        <div className="panel">
          <section className="hero">
            <label htmlFor="monto">{t.cuanto}</label>
            <div className="monto">
              <span aria-hidden>$</span>
              <input
                id="monto" inputMode="decimal" autoComplete="off" placeholder="500"
                value={estado.monto} onChange={(e) => cambiar({ monto: e.target.value })}
              />
            </div>
            <div className="segmentos" role="group" aria-label={t.tipoPago}>
              <button type="button" aria-pressed={estado.periodo === "quincena"} onClick={() => cambiar({ periodo: "quincena" })}>
                {t.quincena}
              </button>
              <button type="button" aria-pressed={estado.periodo === "mes"} onClick={() => cambiar({ periodo: "mes" })}>
                {t.mensual}
              </button>
            </div>
          </section>

          <div className="metodos" role="group" aria-label={t.metodo}>
            {(Object.keys(METODOS) as Metodo[]).map((m) => (
              <button
                type="button" key={m} aria-pressed={estado.metodo === m}
                onClick={() => cambiar(m === "propio" ? { metodo: m, propio: [...pct] } : { metodo: m })}
              >
                {METODOS[m].nombre ?? (m === "propio" ? t.propio : t.ahorrador)}
              </button>
            ))}
          </div>

          <section className="tarjeta resumen">
            <div className="dona" style={{ background: circulo }} aria-hidden>
              <div><strong>{suma}%</strong><span>{t.repartido}</span></div>
            </div>
            <p role="status" className={suma === 100 ? "suave" : "mensaje error"}>
              {suma === 100 ? t.completo : suma < 100 ? t.falta(100 - suma) : t.sobra(suma - 100)}
            </p>
          </section>

          <section className="tarjeta guardar">
            <label htmlFor="fecha">{t.fecha}</label>
            <input id="fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            <button type="button" className="principal" disabled={!usuario || !listo || guardandoSueldo} onClick={guardarSueldo}>
              {guardandoSueldo ? t.guardando : t.guardarSueldo}
            </button>
            {!usuario ? <p className="suave chico">{t.demoNoGuarda}</p> : !listo && !aviso && <p className="suave chico">{t.paraGuardar}</p>}
            {aviso && <p className={`mensaje ${aviso === "errorSueldo" ? "error" : "ok"}`} role="status">{t[aviso]}</p>}
          </section>
        </div>

        <ul className="cuentas">
          {CUENTAS.map((c, i) => {
            const Icono = ICONOS[c.id];
            const texto = t.cuentas[c.id];
            return (
              <li key={c.id} className="tarjeta cuenta" style={{ "--color": c.color } as React.CSSProperties}>
                <div className="fila">
                  <div className="ficha"><Icono aria-hidden size={22} /></div>
                  <div className="crece">
                    <h2>{texto.nombre}</h2>
                    <p className="suave chico">{texto.detalle}</p>
                  </div>
                  <div className="valor">
                    <strong>{dinero(partes[i])}</strong>
                    {estado.periodo === "quincena" && centavos > 0 && <span>{t.alMes(dinero(partes[i] * 2))}</span>}
                  </div>
                </div>
                <div className="fila ajuste">
                  <button type="button" className="icono" aria-label={t.bajar(texto.nombre)} onClick={() => ajustar(i, pct[i] - 5)}>
                    <Minus aria-hidden size={18} />
                  </button>
                  <input
                    type="range" min={0} max={100} step={1} value={pct[i]}
                    aria-label={t.porcentaje(texto.nombre)} onChange={(e) => ajustar(i, Number(e.target.value))}
                  />
                  <button type="button" className="icono" aria-label={t.subir(texto.nombre)} onClick={() => ajustar(i, pct[i] + 5)}>
                    <Plus aria-hidden size={18} />
                  </button>
                  <b>{pct[i]}%</b>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="suave chico centro" role="status">{guardado && t[guardado]}</p>
    </main>
  );
}
