import Proyecciones from "@/components/proyecciones";
import { leerDeudas, leerGastos, leerIngresos, leerTraspasos } from "@/lib/datos";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function PaginaProyecciones() {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  if (!usuario) return <Proyecciones idioma={idioma} ingresos={[]} deudas={[]} />;

  const [i, d, g, p] = await Promise.all([leerIngresos(), leerDeudas(), leerGastos(), leerTraspasos()]);
  return <Proyecciones idioma={idioma} ingresos={i.ingresos} deudas={d.deudas.filter((x) => !x.pausada)} gastos={g.gastos} pagos={d.pagos} traspasos={p.traspasos ?? []} errorCarga={p.error || i.error || d.error || g.error} />;
}
