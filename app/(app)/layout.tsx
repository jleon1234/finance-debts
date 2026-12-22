import Avisos from "@/components/avisos";
import Chat from "@/components/chat";
import Navegacion from "@/components/navegacion";
import { leerIdioma } from "@/lib/i18n-server";
import { usuarioActual } from "@/lib/supabase/usuario";

export default async function MarcoApp({ children }: { children: React.ReactNode }) {
  const [idioma, usuario] = await Promise.all([leerIdioma(), usuarioActual()]);
  return (
    <div className="marco">
      <Navegacion idioma={idioma} correo={usuario ? usuario.correo : null} />
      <main className="contenido">{children}</main>
      <Chat idioma={idioma} />
      <Avisos idioma={idioma} />
    </div>
  );
}
