import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/server";

// Aquí llega el enlace del correo de confirmación.
// redirect() usa rutas relativas: detrás de un hosting como Render, request.url apunta a localhost.
export async function GET(request: NextRequest) {
  const codigo = request.nextUrl.searchParams.get("code");
  let destino = "/login?aviso=enlace";
  if (codigo) {
    const supabase = await crearClienteServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) destino = "/";
  }
  redirect(destino);
}
