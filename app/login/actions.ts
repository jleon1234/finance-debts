"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ClaveError } from "@/lib/i18n";
import { hayConfig } from "@/lib/supabase/config";
import { crearClienteServidor } from "@/lib/supabase/server";

export type Resultado = { error?: ClaveError; aviso?: boolean; correo?: string };

export async function entrar(_: Resultado, datos: FormData): Promise<Resultado> {
  const correo = String(datos.get("correo") ?? "").trim();
  const clave = String(datos.get("clave") ?? "");
  const registro = datos.get("modo") === "registro";

  if (!hayConfig) return { correo, error: "sinConfig" };
  if (!correo || !clave) return { correo, error: "faltanDatos" };
  if (registro && clave.length < 8) return { correo, error: "claveCorta" };

  const supabase = await crearClienteServidor();
  if (registro) {
    const origen = (await headers()).get("origin") ?? "";
    const { data, error } = await supabase.auth.signUp({
      email: correo,
      password: clave,
      options: { emailRedirectTo: `${origen}/auth/callback` },
    });
    if (error) return { correo, error: error.status ? "registro" : "conexion" };
    if (!data.session) return { correo, aviso: true };
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email: correo, password: clave });
    if (error) {
      return {
        correo,
        error: error.code === "email_not_confirmed" ? "sinConfirmar" : error.status ? "credenciales" : "conexion",
      };
    }
  }
  redirect("/");
}

export async function salir() {
  if (hayConfig) {
    const supabase = await crearClienteServidor();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
