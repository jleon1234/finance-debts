import Proyecciones from "@/components/proyecciones";
import { leerDeudas, leerIngresos } from "@/lib/datos";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function PaginaProyecciones() {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  if (!usuario) return <Proyecciones idioma={idioma} ingresos={[]} deudas={[]} />;

  const [i, d] = await Promise.all([leerIngresos(), leerDeudas()]);
  return <Proyecciones idioma={idioma} ingresos={i.ingresos} deudas={d.deudas} errorCarga={i.error || d.error} />;
}
