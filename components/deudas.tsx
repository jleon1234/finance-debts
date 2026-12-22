"use client";

import { Check, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { refrescar } from "@/app/actions";
import { mesesRestantes, planear, type Deuda, type Estrategia } from "@/lib/deudas";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import type { Ingreso } from "@/lib/ingresos";
import { aCentavos, dinero } from "@/lib/reparto";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = {
  idioma: Idioma;
  usuario: { id: string; correo: string } | null;
  deudas: Deuda[];
  ultimo: Ingreso | null;
  pagos: { deuda: string; monto: number; fecha: string }[];
  errorCarga?: boolean;
};

export default function Deudas({ idioma, usuario, deudas, ultimo, pagos, errorCarga }: Props) {
  const t = TEXTOS[idioma];
  const [estrategia, setEstrategia] = useState<Estrategia>("interes");
  const [pctExtra, setPctExtra] = useState(30);
  const [abonos, setAbonos] = useState<Record<string, string>>({});
  const [error, setError] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [recargando, iniciarRecarga] = useTransition();
  const ocupado = enviando || recargando; // evita pagar dos veces antes de que llegue el saldo nuevo

  // Lo ya pagado desde la fecha del último sueldo
  const pagado: Record<string, number> = {};
  if (ultimo) for (const p of pagos) if (p.fecha >= ultimo.fecha) pagado[p.deuda] = (pagado[p.deuda] ?? 0) + p.monto;

  const plan = ultimo
    ? planear({ deudas, gastos: ultimo.gastos, gustos: ultimo.gustos, periodo: ultimo.periodo, pctExtra, estrategia, pagado })
    : null;
  const nombre = (id: string) => deudas.find((d) => d.id === id)?.nombre ?? "";
  const activas = deudas.filter((d) => d.saldo > 0);
  const total = activas.reduce((s, d) => s + d.saldo, 0);

  // Ejecuta un cambio en la base y vuelve a leer los datos
  const guardar = async (accion: () => PromiseLike<{ error: unknown }>) => {
    setEnviando(true);
    const { error } = await accion();
    setError(Boolean(error));
    if (!error) iniciarRecarga(() => refrescar());
    setEnviando(false);
    return !error;
  };

  const pagar = (deuda: Deuda, monto: number) => {
    const valor = Math.min(monto, deuda.saldo);
    if (valor <= 0 || !usuario || !window.confirm(t.confirmarPago(dinero(valor), deuda.nombre))) return;
    void guardar(() =>
      crearClienteNavegador().from("debt_payments").insert({
        user_id: usuario.id, debt_id: deuda.id, amount: valor / 100,
        paid_at: new Date().toLocaleDateString("en-CA"),
      }),
    ).then((ok) => ok && setAbonos((a) => ({ ...a, [deuda.id]: "" })));
  };

  const borrar = (deuda: Deuda) => {
    if (!window.confirm(t.confirmarBorrarDeuda(deuda.nombre))) return;
    void guardar(() => crearClienteNavegador().from("debts").delete().eq("id", deuda.id));
  };

  const agregar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!usuario) return;
    const formulario = e.currentTarget;
    const campo = (n: string) => String(new FormData(formulario).get(n) ?? "").trim();
    const saldo = aCentavos(campo("saldo")) / 100;
    if (!campo("nombre") || saldo <= 0) return;

    const ok = await guardar(async () => {
      const supabase = crearClienteNavegador();
      let creditor_id: string | null = null;
      if (campo("acreedor")) {
        const { data, error } = await supabase.from("creditors")
          .upsert({ user_id: usuario.id, name: campo("acreedor") }, { onConflict: "user_id,name" })
          .select("id").single();
        if (error) return { error };
        creditor_id = data.id;
      }
      return supabase.from("debts").insert({
        user_id: usuario.id, creditor_id, name: campo("nombre"),
        original_balance: saldo, current_balance: saldo,
        monthly_payment: aCentavos(campo("cuota")) / 100,
        annual_interest_rate: Math.max(0, Number(campo("interes").replace(",", ".")) || 0),
        due_day: Number(campo("dia")) || null,
      });
    });
    if (ok) formulario.reset();
  };

  return (
    <div className="vista">
      {errorCarga && <p className="mensaje error" role="alert">{t.errorDeudas}</p>}
      {error && <p className="mensaje error" role="alert">{t.errorCambio}</p>}

      <h1>{t.deudas}</h1>

      <section className="hero">
        <p>{t.debesEnTotal}</p>
        <p className="gran-total">{dinero(total)}</p>
        <p className="chico">{t.cuantasDeudas(activas.length)}</p>
      </section>

      <div className="columnas">
        <div className="panel">
          <section className="tarjeta plan">
            <h2>{t.planTitulo}</h2>
            {!ultimo ? (
              <p className="suave">{t.sinSueldo} <Link href="/repartir">{t.irARepartir}</Link></p>
            ) : activas.length === 0 && plan!.lineas.length === 0 ? (
              <p className="suave">{t.sinDeudas}</p>
            ) : (
              <>
                <p className="suave chico">{t.segunSueldo(dinero(ultimo.gastos), dinero(ultimo.gustos))}</p>
                <div className="segmentos" role="group" aria-label={t.estrategia}>
                  <button type="button" aria-pressed={estrategia === "interes"} onClick={() => setEstrategia("interes")}>{t.porInteres}</button>
                  <button type="button" aria-pressed={estrategia === "pequena"} onClick={() => setEstrategia("pequena")}>{t.porPequena}</button>
                </div>
                <label htmlFor="extra">{t.extraDeGustos(pctExtra)}</label>
                <input id="extra" type="range" min={0} max={100} step={5} value={pctExtra} onChange={(e) => setPctExtra(Number(e.target.value))} />

                <ul className="historial">
                  {plan!.lineas.filter((l) => l.total > 0 || l.pagado > 0).map((l) => (
                    <li key={l.id}>
                      <div className="fila">
                        <div className="crece">
                          <strong>{nombre(l.id)}: {dinero(l.total)}</strong>
                          <p className="suave chico">
                            {[
                              l.gastos > 0 && t.deGastos(dinero(l.gastos)),
                              l.gustos > 0 && t.deGustos(dinero(l.gustos)),
                              l.extra > 0 && t.extraGustos(dinero(l.extra)),
                              l.pagado > 0 && t.yaPagaste(dinero(l.pagado)),
                            ].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        {l.pendiente > 0 ? (
                          <button type="button" className="chip" disabled={ocupado} onClick={() => pagar(deudas.find((d) => d.id === l.id)!, l.pendiente)}>
                            {t.marcarPagado(dinero(l.pendiente))}
                          </button>
                        ) : (
                          <span className="listo"><Check aria-hidden size={18} />{t.pagadoListo}</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>

                {plan!.faltante > 0 && <p className="mensaje error" role="alert">{t.noAlcanza(dinero(plan!.faltante))}</p>}
                <p className="mensaje ok">{t.teQueda(dinero(plan!.libreGastos), dinero(plan!.libreGustos))}</p>
              </>
            )}
          </section>
        </div>

        <div className="panel">
          <section className="tarjeta">
            <h2>{t.misDeudas}</h2>
            {deudas.length === 0 && <p className="suave">{t.sinDeudas}</p>}
            <ul className="historial">
              {deudas.map((d) => {
                const meses = mesesRestantes(d.saldo, d.cuota, d.interes);
                const avance = d.original > 0 ? Math.min(100, Math.max(0, (1 - d.saldo / d.original) * 100)) : 0;
                return (
                  <li key={d.id}>
                    <div className="fila">
                      <div className="crece">
                        <strong>{d.nombre}</strong>
                        <p className="suave chico">
                          {[d.acreedor, t.cuotaAlMes(dinero(d.cuota)), d.interes > 0 && t.interesAnual(d.interes), d.dia && t.vence(d.dia)]
                            .filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <button type="button" className="icono" disabled={ocupado} aria-label={t.borrarDeuda(d.nombre)} onClick={() => borrar(d)}>
                        <Trash2 aria-hidden size={18} />
                      </button>
                    </div>
                    <div className="avance" role="progressbar" aria-label={d.nombre} aria-valuenow={Math.round(avance)} aria-valuemin={0} aria-valuemax={100}>
                      <span style={{ width: `${avance}%` }} />
                    </div>
                    <p className="chico">
                      {d.saldo > 0 ? t.debes(dinero(d.saldo), dinero(d.original)) : t.saldada}
                      {d.saldo > 0 && <span className="suave"> · {meses === null ? t.cuotaNoBaja : t.mesesFaltan(meses)}</span>}
                    </p>
                    {d.saldo > 0 && (
                      <form className="fila abono" onSubmit={(e) => { e.preventDefault(); pagar(d, aCentavos(abonos[d.id] ?? "")); }}>
                        <input
                          inputMode="decimal" placeholder={t.otroMonto} aria-label={`${t.otroMonto}: ${d.nombre}`}
                          value={abonos[d.id] ?? ""} onChange={(e) => setAbonos((a) => ({ ...a, [d.id]: e.target.value }))}
                        />
                        <button className="chip" disabled={ocupado}>{t.abonar}</button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <form className="tarjeta nueva" onSubmit={agregar}>
            <h2>{t.nuevaDeuda}</h2>
            <label>{t.nombreDeuda}<input name="nombre" required maxLength={80} placeholder={t.ejemploDeuda} /></label>
            <label>{t.acreedor}<input name="acreedor" maxLength={80} /></label>
            <div className="dos">
              <label>{t.cuantoDebes}<input name="saldo" inputMode="decimal" required /></label>
              <label>{t.cuotaMensual}<input name="cuota" inputMode="decimal" required /></label>
              <label>{t.interesOpcional}<input name="interes" inputMode="decimal" /></label>
              <label>{t.diaPago}<input name="dia" type="number" min={1} max={31} /></label>
            </div>
            <button className="principal" disabled={!usuario || ocupado}>{t.agregarDeuda}</button>
            {!usuario && <p className="suave chico">{t.demoNoGuarda}</p>}
          </form>
        </div>
      </div>
    </div>
  );
}
