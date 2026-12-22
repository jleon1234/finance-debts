import { cookies, headers } from "next/headers";
import { COOKIE_IDIOMA, type Idioma } from "./i18n";

// Primero lo que la persona eligió; si no ha elegido, el idioma de su navegador
export async function leerIdioma(): Promise<Idioma> {
  const elegido = (await cookies()).get(COOKIE_IDIOMA)?.value;
  if (elegido === "es" || elegido === "en") return elegido;
  return (await headers()).get("accept-language")?.toLowerCase().startsWith("en") ? "en" : "es";
}
