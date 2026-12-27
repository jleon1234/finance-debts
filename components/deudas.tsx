"use client";

import { Check, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { refrescar } from "@/app/actions";
import { confirmar, toast } from "@/components/avisos";
import { mesesRestantes, planear, type Deuda, type Estrategia } from "@/lib/deudas";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import type { Pago } from "@/lib/datos";
import type { Cuenta, Sueldo } from "@/lib/ingresos";
import { aCentavos, CUENTAS, dinero } from "@/lib/reparto";
import { crearClienteNavegador } from "@/lib/supabase/client";

type Props = {
  aviso?: React.ReactNode;
  idioma: Idioma;
  usuario: { id: string; correo: string } | null;
  deudas: Deuda[];
  ultimo: Sueldo | null;
  pagos: Pago[];
  errorCarga?: boolean;
};

export default function Deudas({ idioma, usuario, deudas, ultimo, pagos, errorCarga, aviso }: Props) {
  const t = TEXTOS[idioma];
  const [estrategia, setEstrategia] = useState<Estrategia>("interes");
  const [pctExtra, setPctExtra] = useState(30);
  const [abonos, setAbonos] = useState<Record<string, string>>({});
  const [origen, setOrigen] = useState<Record<string, Cuenta>>({});
  const [editando, setEditando] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [recargando, iniciarRecarga] = useTransition();
  const ocupado = enviando || recargando; // evita pagar dos veces antes de que llegue el saldo nuevo

  // Lo ya pagado desde la fecha del último sueldo
  const pagado: Record<string, number> = {};
  if (ultimo) for (const p of pagos) if (p.cuenta !== "extra" && p.fecha >= ultimo.fecha) pagado[p.deuda] = (pagado[p.deuda] ?? 0) + p.monto;

  const plan = ultimo
    ? planear({ deudas: deudas.filter((d) => !d.pausada), gastos: ultimo.gastos, gustos: ultimo.gustos, periodo: ultimo.periodo, pctExtra, estrategia, pagado })
    : null;
  const nombre = (id: string) => deudas.find((d) => d.id === id)?.nombre ?? "";
  const activas = deudas.filter((d) => d.saldo > 0 && !d.pausada);
  const enPausa = deudas.filter((d) => d.pausada).reduce((s, d) => s + d.saldo, 0);
  const total = activas.reduce((s, d) => s + d.saldo, 0);

  // Ejecuta un cambio en la base y vuelve a leer los datos
  const guardar = async (accion: () => PromiseLike<{ error: unknown }>, listo: string) => {
    setEnviando(true);
    const { error } = await accion();
    toast(error ? t.errorCambio : listo, Boolean(error));
    if (!error) iniciarRecarga(() => refrescar());
    setEnviando(false);
    return !error;
  };

  // "partes" dice de qué cuenta sale cada pedazo del pago
  const pagar = async (deuda: Deuda, monto: number, partes: [Cuenta, number][]) => {
    const valor = Math.min(monto, deuda.saldo);
    if (valor <= 0 || !usuario || !(await confirmar(t.confirmarPago(dinero(valor), deuda.nombre), t.siPagar))) return;
    void guardar(() =>
      crearClienteNavegador().from("debt_payments").insert(
        partes.filter(([, v]) => v > 0).map(([account, v]) => ({
          user_id: usuario.id, debt_id: deuda.id, amount: v / 100, account,
          paid_at: new Date().toLocaleDateString("en-CA"),
        })),
      ),
      t.pagoAnotado,
    ).then((ok) => ok && setAbonos((a) => ({ ...a, [deuda.id]: "" })));
  };

  const pausar = (deuda: Deuda, pausada: boolean) =>
    void guardar(() => crearClienteNavegador().from("debts").update({ status: pausada ? "paused" : "active" }).eq("id", deuda.id), pausada ? t.deudaPausada : t.deudaActivada);

  const borrar = async (deuda: Deuda) => {
    if (!(await confirmar(t.confirmarBorrarDeuda(deuda.nombre), t.siBorrar, true))) return;
    void guardar(() => crearClienteNavegador().from("debts").delete().eq("id", deuda.id), t.borrado);
  };

  const leer = (formulario: HTMLFormElement) => {
    const datos = new FormData(formulario);
    const campo = (n: string) => String(datos.get(n) ?? "").trim();
    return {
      nombre: campo("nombre"),
      acreedor: campo("acreedor"),
      saldo: aCentavos(campo("saldo")),
      cuota: aCentavos(campo("cuota")) / 100,
      interes: Math.max(0, Number(campo("interes").replace(",", ".")) || 0),
      dia: Number(campo("dia")) || null,
    };
  };

  // Crea (sin "deuda") o actualiza una deuda
  const escribir = (d: ReturnType<typeof leer>, deuda?: Deuda) =>
    guardar(async () => {
      const supabase = crearClienteNavegador();
      let creditor_id: string | null = null;
      if (d.acreedor) {
        const { data, error } = await supabase.from("creditors")
          .upsert({ user_id: usuario!.id, name: d.acreedor }, { onConflict: "user_id,name" })
          .select("id").single();
        if (error) return { error };
        creditor_id = data.id;
      }
      const fila = {
        creditor_id, name: d.nombre, current_balance: d.saldo / 100,
        monthly_payment: d.cuota, annual_interest_rate: d.interes, due_day: d.dia,
      };
      // Corregir el saldo conserva lo que ya se había pagado
      return deuda
        ? supabase.from("debts")
            .update({ ...fila, original_balance: Math.max(d.saldo, deuda.original + d.saldo - deuda.saldo) / 100 })
            .eq("id", deuda.id)
        : supabase.from("debts").insert({ ...fila, user_id: usuario!.id, original_balance: d.saldo / 100 });
    }, deuda ? t.cambiosGuardados : t.deudaAgregada);

  const agregar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = leer(formulario);
    if (!usuario || !datos.nombre || datos.saldo <= 0) return;
    if (await escribir(datos)) formulario.reset();
  };

  const cambiar = async (e: React.FormEvent<HTMLFormElement>, deuda: Deuda) => {
    e.preventDefault();
    const datos = leer(e.currentTarget);
    if (!usuario || !datos.nombre) return;
    if (await escribir(datos, deuda)) setEditando(null);
  };

  return (
    <div className="vista">
      {errorCarga && <p className="mensaje error" role="alert">{t.errorDeudas}</p>}

      <h1>{t.deudas}</h1>

      <section className="hero">
        <p>{t.debesEnTotal}</p>
        <p className="gran-total">{dinero(total)}</p>
        <p className="chico">{t.cuantasDeudas(activas.length)}</p>
        {enPausa > 0 && <p>{t.pausadoAparte(dinero(enPausa))}</p>}
      </section>

      {aviso}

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
                          <button type="button" className="chip" disabled={ocupado} onClick={() => {
                            const deGastos = Math.min(l.pendiente, Math.max(0, l.gastos - l.pagado));
                            pagar(deudas.find((d) => d.id === l.id)!, l.pendiente, [["gastos", deGastos], ["gustos", l.pendiente - deGastos]]);
                          }}>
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
                      <button type="button" className="icono" aria-expanded={editando === d.id} aria-label={t.editarDeuda(d.nombre)} onClick={() => setEditando(editando === d.id ? null : d.id)}>
                        <Pencil aria-hidden size={18} />
                      </button>
                      <button type="button" className="icono" disabled={ocupado} aria-label={t.borrarDeuda(d.nombre)} onClick={() => borrar(d)}>
                        <Trash2 aria-hidden size={18} />
                      </button>
                    </div>
                    {editando === d.id && (
                      <form className="nueva editar" onSubmit={(e) => void cambiar(e, d)}>
                        <Campos t={t} deuda={d} />
                        <button className="principal" disabled={!usuario || ocupado}>{t.guardarCambios}</button>
                        <button type="button" className="chip" onClick={() => setEditando(null)}>{t.cancelar}</button>
                      </form>
                    )}
                    {d.saldo > 0 && (
                      <label className="pausa">
                        <input type="checkbox" checked={Boolean(d.pausada)} disabled={!usuario || ocupado} onChange={(e) => pausar(d, e.target.checked)} />
                        {t.enPausa}
                      </label>
                    )}
                    <div className="avance" role="progressbar" aria-label={d.nombre} aria-valuenow={Math.round(avance)} aria-valuemin={0} aria-valuemax={100}>
                      <span style={{ width: `${avance}%` }} />
                    </div>
                    <p className="chico">
                      {d.saldo > 0 ? t.debes(dinero(d.saldo), dinero(d.original)) : t.saldada}
                      {d.saldo > 0 && <span className="suave"> · {meses === null ? t.cuotaNoBaja : t.mesesFaltan(meses)}</span>}
                    </p>
                    {d.saldo > 0 && (
                      <form className="fila abono" onSubmit={(e) => {
                        e.preventDefault();
                        const valor = Math.min(aCentavos(abonos[d.id] ?? ""), d.saldo);
                        pagar(d, valor, [[origen[d.id] ?? "gastos", valor]]);
                      }}>
                        <input
                          inputMode="decimal" placeholder={t.otroMonto} aria-label={`${t.otroMonto}: ${d.nombre}`}
                          value={abonos[d.id] ?? ""} onChange={(e) => setAbonos((a) => ({ ...a, [d.id]: e.target.value }))}
                        />
                        <select aria-label={`${t.deQueCuenta}: ${d.nombre}`} value={origen[d.id] ?? "gastos"} onChange={(e) => setOrigen((o) => ({ ...o, [d.id]: e.target.value as Cuenta }))}>
                          {CUENTAS.map((c) => <option key={c.id} value={c.id}>{t.cuentas[c.id].nombre}</option>)}
                        </select>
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
            <Campos t={t} />
            <button className="principal" disabled={!usuario || ocupado}>{t.agregarDeuda}</button>
            {!usuario && <p className="suave chico">{t.demoNoGuarda}</p>}
          </form>
        </div>
      </div>
    </div>
  );
}

function Campos({ t, deuda }: { t: (typeof TEXTOS)[Idioma]; deuda?: Deuda }) {
  return (
    <>
      <label>{t.nombreDeuda}<input name="nombre" required maxLength={80} placeholder={t.ejemploDeuda} defaultValue={deuda?.nombre} /></label>
      <label>{t.acreedor}<input name="acreedor" maxLength={80} defaultValue={deuda?.acreedor} /></label>
      <div className="dos">
        <label>{deuda ? t.saldoActual : t.cuantoDebes}<input name="saldo" inputMode="decimal" required defaultValue={deuda && deuda.saldo / 100} /></label>
        <label>{t.cuotaMensual}<input name="cuota" inputMode="decimal" required defaultValue={deuda && deuda.cuota / 100} /></label>
        <label>{t.interesOpcional}<input name="interes" inputMode="decimal" defaultValue={deuda?.interes || undefined} /></label>
        <label>{t.diaPago}<input name="dia" type="number" min={1} max={31} defaultValue={deuda?.dia ?? undefined} /></label>
      </div>
    </>
  );
}
