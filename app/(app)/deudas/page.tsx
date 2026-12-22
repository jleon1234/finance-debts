import Deudas from "@/components/deudas";
import { leerDeudas, leerIngresos } from "@/lib/datos";
import { sueldos } from "@/lib/ingresos";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function PaginaDeudas() {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  if (!usuario) return <Deudas idioma={idioma} usuario={null} deudas={[]} ultimo={null} pagos={[]} />;

  const [i, d] = await Promise.all([leerIngresos(), leerDeudas()]);
  return (
    <Deudas
      idioma={idioma} usuario={usuario} deudas={d.deudas} pagos={d.pagos}
      ultimo={sueldos(i.ingresos)[0] ?? null} errorCarga={i.error || d.error}
    />
  );
}
