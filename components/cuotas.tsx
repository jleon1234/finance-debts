import { CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";
import { cuotasDelMes, type Deuda } from "@/lib/deudas";
import type { Pago } from "@/lib/datos";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import { dinero } from "@/lib/reparto";

type Props = { idioma: Idioma; deudas: Deuda[]; pagos: Pago[]; mes: string; gastos: number; gustos: number; fijos: number; sinSueldo: boolean };

// Anuncio del Inicio: cuánto son las cuotas del mes y con qué plata pagarlas
export default function Cuotas({ idioma, deudas, pagos, mes, gastos, gustos, fijos, sinSueldo }: Props) {
  const t = TEXTOS[idioma];
  const c = cuotasDelMes(deudas, pagos, mes, gastos, gustos);
  if (c.total === 0) return null;

  const bien = c.falta === 0 || c.deGastos === c.falta;
  const consejo = c.falta === 0 ? t.cuotasPagadas
    : sinSueldo ? t.cuotasSinSueldo
    : bien ? t.cuotasAlcanza(dinero(gastos - c.falta))
    : [t.cuotasNoAlcanza(dinero(c.falta - c.deGastos)), c.deGustos > 0 && t.cogeDeGustos(dinero(c.deGustos)), c.sinCubrir > 0 && t.aunFalta(dinero(c.sinCubrir))].filter(Boolean).join(" ");
  const Icono = bien ? CircleCheck : CircleAlert;

  return (
    <section className={bien ? "tarjeta anuncio" : "tarjeta anuncio ojo"}>
      <div className="fila">
        <Icono aria-hidden size={24} />
        <h2 className="crece">{t.cuotasTitulo(dinero(c.total))}</h2>
      </div>
      <p className="suave chico">{t.cuotasResumen(dinero(c.total - c.falta), dinero(c.falta), dinero(Math.max(0, gastos)))}</p>
      {fijos > 0 && <p className="suave chico">{t.sinContarFijos(dinero(fijos))}</p>}
      <ul className="suave chico">
        {c.lista.map((l) => (
          <li key={l.id}>
            {l.nombre}: {dinero(l.cuota)}{l.dia ? ` · ${t.venceDia(l.dia)}` : ""}{l.falta === 0 ? ` · ${t.pagadoListo}` : ""}
          </li>
        ))}
      </ul>
      <p className="consejo">{consejo}</p>
      {c.falta > 0 && <Link href="/deudas" className="chip">{t.irAPagar}</Link>}
    </section>
  );
}
