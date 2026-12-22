import Resumen from "@/components/resumen";
import { leerDeudas, leerGastos, leerIngresos, leerMetas } from "@/lib/datos";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function Inicio() {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  if (!usuario) return <Resumen idioma={idioma} usuario={null} ingresos={[]} deudas={[]} />;

  const [i, d, g, m] = await Promise.all([leerIngresos(), leerDeudas(), leerGastos(), leerMetas()]);
  return <Resumen idioma={idioma} usuario={usuario.id} ingresos={i.ingresos} deudas={d.deudas} pagos={d.pagos} gastos={g.gastos} metas={m.metas} errorCarga={i.error || d.error || g.error || m.error} />;
}
