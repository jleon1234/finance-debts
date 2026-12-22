import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { leerDeudas, leerFijos, leerGastos, leerIngresos, leerMetas, leerTraspasos } from "./datos";
import { TEXTOS, type Idioma } from "./i18n";
import { sueldos } from "./ingresos";
import { anotarExtra, anotarGasto } from "./registrar";
import { saldos } from "./saldos";
import { CUENTAS, dinero, limpiar, METODOS, repartir } from "./reparto";
import type { crearClienteServidor } from "./supabase/server";

export type Hecho = string;
type Contexto = {
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>;
  usuario: string; hoy: string; idioma: Idioma; hechos: Hecho[];
};

const centavos = (n: number) => Math.round(n * 100);
const monto = z.number().positive().max(100_000_000).describe("Monto en dólares, por ejemplo 25.5");
const cuenta = z.enum(["gastos", "gustos", "ahorro", "emergencia"]).describe("Cuenta de donde sale la plata");
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("AAAA-MM-DD; si no se dice, es hoy");

export async function instrucciones({ hoy, idioma }: Contexto) {
  const [i, d, g, m, f, p] = await Promise.all([leerIngresos(), leerDeudas(), leerGastos(), leerMetas(), leerFijos(), leerTraspasos()]);
  const datos = {
    te_queda: saldos(i.ingresos, g.gastos, d.pagos, hoy.slice(0, 7), p.traspasos ?? []),
    sueldos_recientes: sueldos(i.ingresos).slice(0, 8),
    extras_recientes: i.ingresos.filter((x) => x.periodo === "extra").slice(0, 5),
    deudas: d.deudas,
    gastos_recientes: g.gastos.slice(0, 30),
    metas: m.metas,
    pagos_fijos: (f.fijos ?? []).map(({ pagado, ...x }) => ({ ...x, pagado_este_mes: pagado.some((p) => p.startsWith(hoy.slice(0, 7))) })),
    lectura_incompleta: i.error || d.error || g.error || m.error,
  };
  return `Eres el asistente de Reparte, una app de finanzas personales. Responde en ${idioma === "es" ? "español sencillo" : "English"}, en pocas líneas y sin formato markdown.

Puedes guardar datos con las herramientas. Guarda solo lo que la persona pida guardar o diga que ya hizo. Si falta un dato necesario (como el monto o cuál deuda), pregúntalo en vez de inventarlo. "Voy a gastar X" es una consulta: dile si le alcanza mirando te_queda (Gustos, o Gastos si es algo necesario) y pregunta si quiere anotarlo. te_queda ya descuenta gastos y pagos: en gastos y gustos es de este mes, en ahorro y emergencia es lo acumulado. Si en una cuenta queda poco, nada o está en negativo, avísalo claro, por ejemplo "ya no puedes gastar más en Gustos este mes". Si falta saber de qué cuenta salió un gasto o a dónde va un ingreso extra, pregunta. Pasar plata de una cuenta a otra se hace en el Inicio, en "Pasar plata". No puedes borrar ni editar; para eso están las pantallas de la app. No mueves dinero real: solo anotas.

pagos_fijos son los pagos de cada mes; los que no están pagados este mes todavía van a salir de su cuenta, así que no cuentes esa plata como libre. Se agregan y se marcan como pagados en el Inicio de la app, no con tus herramientas. Las deudas con pausada=true no se están pagando: no las incluyas en cuotas, planes ni totales salvo que pregunten por ellas. Las metas son cosas que quiere comprar y salen de la cuenta Ahorro (nunca de Emergencia); "guardado" en cada meta es lo ya apartado de Ahorro, así que no está libre. Apartar o marcar como comprada se hace en el Inicio de la app. Para recomendar una meta de ahorro usa su promedio de sueldos, lo que ya guarda y sus deudas (conviene un fondo de emergencia de 3 a 6 meses de gastos, y pagar primero las deudas con interés alto). Di una cifra y un plazo concretos, explica en una frase por qué, y aclara que es una estimación y no asesoría profesional.

Hoy es ${hoy}. Datos actuales de la persona, con los montos en centavos (100 = $1):
${JSON.stringify(datos)}`;
}

export function herramientas({ supabase, usuario, hoy, idioma, hechos }: Contexto) {
  const t = TEXTOS[idioma];
  const anotar = (error: { message: string } | null, hecho: string) => {
    if (error) throw new Error(`No se guardó: ${error.message}`);
    hechos.push(hecho);
    return `Guardado: ${hecho}`;
  };

  return [
    betaZodTool({
      name: "agregar_deuda",
      description: "Anota una deuda nueva.",
      inputSchema: z.object({
        nombre: z.string().min(1).max(80),
        acreedor: z.string().max(80).optional(),
        saldo: monto,
        cuota_mensual: z.number().min(0).optional(),
        interes_anual: z.number().min(0).max(500).optional(),
        dia_pago: z.number().int().min(1).max(31).optional(),
      }),
      run: async (e) => {
        let creditor_id: string | null = null;
        if (e.acreedor) {
          const { data, error } = await supabase.from("creditors")
            .upsert({ user_id: usuario, name: e.acreedor }, { onConflict: "user_id,name" })
            .select("id").single();
          if (error) throw new Error(`No se guardó: ${error.message}`);
          creditor_id = data.id;
        }
        const { error } = await supabase.from("debts").insert({
          user_id: usuario, creditor_id, name: e.nombre,
          original_balance: e.saldo, current_balance: e.saldo,
          monthly_payment: e.cuota_mensual ?? 0, annual_interest_rate: e.interes_anual ?? 0, due_day: e.dia_pago ?? null,
        });
        return anotar(error, t.hechoDeuda(e.nombre, dinero(centavos(e.saldo))));
      },
    }),
    betaZodTool({
      name: "registrar_pago",
      description: "Anota un pago ya hecho a una deuda existente. Usa el id de la deuda.",
      inputSchema: z.object({ deuda_id: z.string(), monto, cuenta: cuenta.optional(), fecha }),
      run: async (e) => {
        // Solo deudas propias; el saldo se lee de nuevo por si ya hubo otro pago
        const { deudas } = await leerDeudas();
        const deuda = deudas.find((d) => d.id === e.deuda_id);
        if (!deuda) throw new Error("Esa deuda no existe.");
        if (centavos(e.monto) > deuda.saldo) throw new Error(`El pago supera el saldo (${dinero(deuda.saldo)}). Pregunta antes de anotar.`);
        const { error } = await supabase.from("debt_payments")
          .insert({ user_id: usuario, debt_id: deuda.id, amount: e.monto, paid_at: e.fecha ?? hoy, account: e.cuenta ?? "gastos" });
        return anotar(error, t.hechoPago(dinero(centavos(e.monto)), deuda.nombre));
      },
    }),
    betaZodTool({
      name: "registrar_gasto",
      description: "Anota un gasto que la persona ya hizo o pidió anotar.",
      inputSchema: z.object({ nombre: z.string().min(1).max(80), cuenta, monto, fecha }),
      run: async (e) => {
        const { error } = await anotarGasto(supabase, usuario, { nombre: e.nombre, cuenta: e.cuenta, centavos: centavos(e.monto), fecha: e.fecha ?? hoy });
        return anotar(error, t.hechoGasto(dinero(centavos(e.monto)), e.nombre));
      },
    }),
    betaZodTool({
      name: "registrar_ingreso_extra",
      description: "Anota plata extra que entró (no es el sueldo). destino: una cuenta, 'repartido' con sus porcentajes, o 'deuda' para abonarla (con deuda_id).",
      inputSchema: z.object({
        monto, destino: z.enum(["gastos", "gustos", "ahorro", "emergencia", "repartido", "deuda"]),
        deuda_id: z.string().optional(), fecha,
      }),
      run: async (e) => {
        if (e.destino === "deuda") {
          const { deudas } = await leerDeudas();
          const deuda = deudas.find((d) => d.id === e.deuda_id);
          if (!deuda) throw new Error("Esa deuda no existe.");
          if (centavos(e.monto) > deuda.saldo) throw new Error(`Supera el saldo (${dinero(deuda.saldo)}). Pregunta qué hacer con lo que sobra.`);
        }
        const { error } = await anotarExtra(supabase, usuario, { centavos: centavos(e.monto), destino: e.destino, deuda: e.deuda_id, fecha: e.fecha ?? hoy });
        return anotar(error, t.hechoExtra(dinero(centavos(e.monto))));
      },
    }),
    betaZodTool({
      name: "crear_meta",
      description: "Crea una meta de ahorro cuando la persona la acepte o la pida.",
      inputSchema: z.object({ nombre: z.string().min(1).max(80), objetivo: monto, fecha_objetivo: fecha }),
      run: async (e) => {
        const { error } = await supabase.from("savings_goals")
          .insert({ user_id: usuario, name: e.nombre, target_amount: e.objetivo, target_date: e.fecha_objetivo ?? null });
        return anotar(error, t.hechoMeta(e.nombre, dinero(centavos(e.objetivo))));
      },
    }),
    betaZodTool({
      name: "guardar_sueldo",
      description: "Guarda un sueldo o quincena recibido, repartido con el método que la persona usa.",
      inputSchema: z.object({ monto, periodo: z.enum(["quincena", "mes"]), fecha }),
      run: async (e) => {
        const { data } = await supabase.from("preferencias").select("datos").eq("user_id", usuario).maybeSingle();
        const estado = limpiar(data?.datos);
        const partes = repartir(centavos(e.monto), METODOS[estado.metodo].pct ?? estado.propio);
        const { error } = await supabase.from("ingresos").insert({
          fecha: e.fecha ?? hoy, periodo: e.periodo, metodo: estado.metodo,
          ...Object.fromEntries(CUENTAS.map((c, n) => [c.id, partes[n]])),
        });
        return anotar(error, t.hechoSueldo(dinero(centavos(e.monto))));
      },
    }),
  ];
}
