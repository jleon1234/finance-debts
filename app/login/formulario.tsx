"use client";

import { useActionState, useState } from "react";
import { TEXTOS, type Idioma } from "@/lib/i18n";
import { entrar, type Resultado } from "./actions";

export default function Formulario({ idioma }: { idioma: Idioma }) {
  const t = TEXTOS[idioma];
  const [modo, setModo] = useState<"entrar" | "registro">("entrar");
  const [resultado, accion, enviando] = useActionState<Resultado, FormData>(entrar, {});
  const registro = modo === "registro";

  return (
    <form action={accion} className="tarjeta formulario">
      <div className="segmentos" role="group" aria-label={t.entrarOCrear}>
        <button type="button" aria-pressed={!registro} onClick={() => setModo("entrar")}>{t.entrar}</button>
        <button type="button" aria-pressed={registro} onClick={() => setModo("registro")}>{t.crearCuenta}</button>
      </div>
      <input type="hidden" name="modo" value={modo} />

      <label htmlFor="correo">{t.correo}</label>
      <input id="correo" name="correo" type="email" autoComplete="email" required defaultValue={resultado.correo} />

      <label htmlFor="clave">{t.clave}</label>
      <input
        id="clave" name="clave" type="password" required minLength={registro ? 8 : undefined}
        autoComplete={registro ? "new-password" : "current-password"}
      />
      {registro && <p className="suave chico">{t.minimo}</p>}

      {resultado.error && <p className="mensaje error" role="alert">{t.errores[resultado.error]}</p>}
      {resultado.aviso && <p className="mensaje ok" role="status">{t.revisaCorreo}</p>}

      <button className="principal" disabled={enviando}>
        {enviando ? t.espera : registro ? t.crearMiCuenta : t.entrar}
      </button>
    </form>
  );
}
