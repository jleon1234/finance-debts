import { PiggyBank } from "lucide-react";
import Instalar from "@/components/instalar";
import SelectorIdioma from "@/components/selector-idioma";
import { TEXTOS } from "@/lib/i18n";
import { leerIdioma } from "@/lib/i18n-server";
import Formulario from "./formulario";

export default async function Login({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  const idioma = await leerIdioma();
  const t = TEXTOS[idioma];
  return (
    <main className="pagina centrada">
      <div className="esquina fila"><Instalar idioma={idioma} /><SelectorIdioma idioma={idioma} /></div>
      <div className="logo grande"><PiggyBank aria-hidden size={36} /></div>
      <h1 className="titulo">Reparte</h1>
      <p className="suave">{t.lema}</p>
      {aviso === "enlace" && (
        <p className="mensaje error" role="alert">
          {t.enlaceMalo}
        </p>
      )}
      <Formulario idioma={idioma} />
    </main>
  );
}
