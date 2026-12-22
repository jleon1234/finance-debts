import { redirect } from "next/navigation";
import Calculadora from "@/components/calculadora";
import { leerIdioma } from "@/lib/i18n-server";
import { limpiar } from "@/lib/reparto";
import { modoDemo } from "@/lib/supabase/config";
import { crearClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const idioma = await leerIdioma();
  if (modoDemo) return <Calculadora idioma={idioma} usuario={null} inicial={limpiar(null)} />;

  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase.from("preferencias").select("datos").eq("user_id", user.id).maybeSingle();

  return (
    <Calculadora
      idioma={idioma}
      usuario={{ id: user.id, correo: user.email ?? "" }}
      inicial={limpiar(data?.datos)}
      errorCarga={Boolean(error)}
    />
  );
}
