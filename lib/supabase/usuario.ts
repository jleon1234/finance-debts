import { redirect } from "next/navigation";
import { cache } from "react";
import { modoDemo } from "./config";
import { crearClienteServidor } from "./server";

export type Usuario = { id: string; correo: string };

// getClaims comprueba la firma aquí mismo, sin preguntarle al servidor de Supabase en cada pantalla
export const usuarioActual = cache(async (): Promise<Usuario | null> => {
  if (modoDemo) return null;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login");
  return { id: data.claims.sub, correo: String(data.claims.email ?? "") };
});
