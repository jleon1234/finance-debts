import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/server";

// Aquí llega el enlace del correo de confirmación
export async function GET(request: NextRequest) {
  const codigo = request.nextUrl.searchParams.get("code");
  if (codigo) {
    const supabase = await crearClienteServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.redirect(new URL("/login?aviso=enlace", request.url));
}
