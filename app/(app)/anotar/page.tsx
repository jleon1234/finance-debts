import Anotar from "@/components/anotar";
import { leerDeudas, leerGastos, leerIngresos, leerTraspasos } from "@/lib/datos";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

// Solo el formulario, para abrirlo rápido desde un atajo del celular
export default async function PaginaAnotar() {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  if (!usuario) return <Anotar idioma={idioma} usuario={null} ingresos={[]} deudas={[]} gastos={[]} pagos={[]} traspasos={[]} />;

  const [i, d, g, p] = await Promise.all([leerIngresos(), leerDeudas(), leerGastos(), leerTraspasos()]);
  return (
    <Anotar
      idioma={idioma} usuario={usuario.id} ingresos={i.ingresos} deudas={d.deudas.filter((x) => !x.pausada)}
      gastos={g.gastos} pagos={d.pagos} traspasos={p.traspasos} errorCarga={i.error || d.error || g.error || p.error}
    />
  );
}
