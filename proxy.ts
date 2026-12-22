import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hayConfig, modoDemo, SUPABASE_KEY, SUPABASE_URL } from "./lib/supabase/config";

export async function proxy(request: NextRequest) {
  const ruta = request.nextUrl.pathname;
  const publica = ruta === "/login" || ruta.startsWith("/auth/");
  const irA = (destino: string) => NextResponse.redirect(new URL(destino, request.url));

  if (modoDemo) return NextResponse.next();
  if (!hayConfig) return publica ? NextResponse.next() : irA("/login");

  let respuesta = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getClaims(); // también renueva la sesión si venció
  const user = data?.claims;

  const redirigir = !user && !publica ? "/login" : user && ruta === "/login" ? "/" : null;
  if (!redirigir) return respuesta;
  const redireccion = irA(redirigir);
  respuesta.cookies.getAll().forEach((c) => redireccion.cookies.set(c));
  return redireccion;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|manifest.webmanifest|.*\\.(?:png|ico|svg)$).*)"],
};
