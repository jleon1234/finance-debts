import { redirect } from "next/navigation";
import Resumen from "@/components/resumen";
import { leerIdioma } from "@/lib/i18n-server";
import type { Ingreso } from "@/lib/ingresos";
import { modoDemo } from "@/lib/supabase/config";
import { crearClienteServidor } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PaginaResumen() {
  const idioma = await leerIdioma();
  if (modoDemo) return <Resumen idioma={idioma} correo={null} ingresos={[]} />;

  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("ingresos")
    .select("id, fecha, periodo, metodo, gastos, gustos, ahorro, emergencia")
    .order("fecha", { ascending: false })
    .order("creado", { ascending: false });

  return <Resumen idioma={idioma} correo={user.email ?? ""} ingresos={(data ?? []) as Ingreso[]} errorCarga={Boolean(error)} />;
}
