import { Plus } from "lucide-react";
import Link from "next/link";
import Avisos from "@/components/avisos";
import Chat from "@/components/chat";
import Navegacion from "@/components/navegacion";
import { TEXTOS } from "@/lib/i18n";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function MarcoApp({ children }: { children: React.ReactNode }) {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  return (
    <div className="marco">
      <Navegacion idioma={idioma} correo={usuario ? usuario.correo : null} />
      <main className="contenido">{children}</main>
      <Link href="/anotar" className="mas-boton" aria-label={TEXTOS[idioma].anotarRapido}><Plus aria-hidden size={28} /></Link>
      <Chat idioma={idioma} />
      <Avisos idioma={idioma} />
    </div>
  );
}
