"use client";

import { ChartLine, CreditCard, LayoutDashboard, LogOut, PiggyBank, Split } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { salir } from "@/app/login/actions";
import Instalar from "@/components/instalar";
import SelectorIdioma from "@/components/selector-idioma";
import { TEXTOS, type Idioma } from "@/lib/i18n";

const ENLACES = [
  { href: "/", clave: "resumen", Icono: LayoutDashboard },
  { href: "/repartir", clave: "repartir", Icono: Split },
  { href: "/deudas", clave: "deudas", Icono: CreditCard },
  { href: "/proyecciones", clave: "proyecciones", Icono: ChartLine },
] as const;

// Respuesta inmediata al tocar, mientras llega la pantalla
function Cargando() {
  return <i aria-hidden className={useLinkStatus().pending ? "punto activo" : "punto"} />;
}

export default function Navegacion({ idioma, correo }: { idioma: Idioma; correo: string | null }) {
  const t = TEXTOS[idioma];
  const ruta = usePathname();

  return (
    <header className="lateral">
      <div className="marca">
        <div className="logo"><PiggyBank aria-hidden size={24} /></div>
        <div className="crece">
          <p className="nombre-app">Reparte</p>
          <p className="suave chico">{correo ?? t.demo}</p>
        </div>
      </div>
      <nav className="menu">
        {ENLACES.map(({ href, clave, Icono }) => (
          <Link key={href} href={href} aria-current={ruta === href ? "page" : undefined}>
            <Icono aria-hidden size={22} />
            <span>{t[clave]}</span>
            <Cargando />
          </Link>
        ))}
      </nav>
      <div className="acciones">
        <Instalar idioma={idioma} />
        <SelectorIdioma idioma={idioma} />
        {correo !== null && (
          <form action={salir}>
            <button className="icono" aria-label={t.cerrarSesion}><LogOut aria-hidden size={20} /></button>
          </form>
        )}
      </div>
    </header>
  );
}
