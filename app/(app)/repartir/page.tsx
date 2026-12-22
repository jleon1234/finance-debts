import Calculadora from "@/components/calculadora";
import { leerIdioma } from "@/lib/i18n-server";
import { limpiar } from "@/lib/reparto";
import { crearClienteServidor } from "@/lib/supabase/server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function Repartir() {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  if (!usuario) return <Calculadora idioma={idioma} usuario={null} inicial={limpiar(null)} />;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("preferencias").select("datos").eq("user_id", usuario.id).maybeSingle();

  return <Calculadora idioma={idioma} usuario={usuario} inicial={limpiar(data?.datos)} errorCarga={Boolean(error)} />;
}
