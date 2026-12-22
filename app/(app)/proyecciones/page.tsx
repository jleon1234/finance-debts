import Proyecciones from "@/components/proyecciones";
import { leerDeudas, leerGastos, leerIngresos } from "@/lib/datos";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function PaginaProyecciones() {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  if (!usuario) return <Proyecciones idioma={idioma} ingresos={[]} deudas={[]} />;

  const [i, d, g] = await Promise.all([leerIngresos(), leerDeudas(), leerGastos()]);
  return <Proyecciones idioma={idioma} ingresos={i.ingresos} deudas={d.deudas.filter((x) => !x.pausada)} gastos={g.gastos} pagos={d.pagos} errorCarga={i.error || d.error || g.error} />;
}
