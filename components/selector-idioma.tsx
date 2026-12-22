"use client";

import { useRouter } from "next/navigation";
import { COOKIE_IDIOMA, TEXTOS, type Idioma } from "@/lib/i18n";

export default function SelectorIdioma({ idioma }: { idioma: Idioma }) {
  const router = useRouter();
  const t = TEXTOS[idioma];

  const cambiar = () => {
    document.cookie = `${COOKIE_IDIOMA}=${idioma === "es" ? "en" : "es"}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };

  return (
    <button type="button" className="icono" onClick={cambiar} aria-label={t.cambiarIdioma}>
      {t.otroIdioma}
    </button>
  );
}
