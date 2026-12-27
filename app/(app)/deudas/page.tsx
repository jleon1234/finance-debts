import AvisoCuotas from "@/components/aviso-cuotas";
import Deudas from "@/components/deudas";
import { leerDeudas, leerFijos, leerGastos, leerIngresos, leerTraspasos } from "@/lib/datos";
import { sueldos } from "@/lib/ingresos";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function PaginaDeudas() {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  if (!usuario) return <Deudas idioma={idioma} usuario={null} deudas={[]} ultimo={null} pagos={[]} />;

  const [i, d, g, f, p] = await Promise.all([leerIngresos(), leerDeudas(), leerGastos(), leerFijos(), leerTraspasos()]);
  return (
    <Deudas
      idioma={idioma} usuario={usuario} deudas={d.deudas} pagos={d.pagos}
      ultimo={sueldos(i.ingresos)[0] ?? null} errorCarga={i.error || d.error || g.error || f.error || p.error}
      aviso={
        <AvisoCuotas
          idioma={idioma} deudas={d.deudas.filter((x) => !x.pausada)} ingresos={i.ingresos} gastos={g.gastos}
          pagos={d.pagos} fijos={f.fijos ?? []} traspasos={p.traspasos ?? []}
        />
      }
    />
  );
}
