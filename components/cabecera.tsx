"use client";

import { LogOut, PiggyBank } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { salir } from "@/app/login/actions";
import SelectorIdioma from "@/components/selector-idioma";
import { TEXTOS, type Idioma } from "@/lib/i18n";

export default function Cabecera({ idioma, correo }: { idioma: Idioma; correo: string | null }) {
  const t = TEXTOS[idioma];
  const ruta = usePathname();

  return (
    <>
      <header className="cabecera">
        <div className="logo"><PiggyBank aria-hidden size={24} /></div>
        <div className="crece">
          <h1>Reparte</h1>
          <p className="suave chico">{correo ?? t.demo}</p>
        </div>
        <SelectorIdioma idioma={idioma} />
        {correo !== null && (
          <form action={salir}>
            <button className="icono" aria-label={t.cerrarSesion}><LogOut aria-hidden size={20} /></button>
          </form>
        )}
      </header>
      <nav className="segmentos navegacion">
        <Link href="/" aria-current={ruta === "/" ? "page" : undefined}>{t.repartir}</Link>
        <Link href="/resumen" aria-current={ruta === "/resumen" ? "page" : undefined}>{t.resumen}</Link>
      </nav>
    </>
  );
}
