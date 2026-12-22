"use client";

import { Info, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import type { Cuenta } from "@/lib/ingresos";

// El nombre de la cuenta se toca y explica para qué es
export default function Explicar({ idioma, cuenta }: { idioma: Idioma; cuenta: Cuenta }) {
  const t = TEXTOS[idioma];
  const { nombre } = t.cuentas[cuenta];
  const guia = t.guias[cuenta];
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <button type="button" className="explicar" aria-label={t.paraQueEs(nombre)} onClick={() => setAbierto(true)}>
        {nombre} <Info aria-hidden size={16} />
      </button>
      {/* Fuera del texto que contiene el botón: un <dialog> no puede ir dentro de un <p> o <h2> */}
      {abierto && createPortal(
      <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={() => setAbierto(false)} className="ayuda guia" aria-label={t.paraQueEs(nombre)}>
        <div className="fila entre">
          <h2>{nombre}</h2>
          <button type="button" className="icono" aria-label={t.cerrar} onClick={() => setAbierto(false)}><X aria-hidden size={20} /></button>
        </div>
        <h3>{t.paraQue}</h3>
        <p>{guia.para}</p>
        <h3>{t.cuandoTocar}</h3>
        <p>{guia.cuando}</p>
        <h3>{t.ejemplos}</h3>
        <p>{guia.ejemplos}</p>
      </dialog>,
        document.body,
      )}
    </>
  );
}
