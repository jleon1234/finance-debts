"use client";

import { Check, MessageCircle, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { refrescar } from "@/app/actions";
import type { Respuesta, Turno } from "@/app/api/chat/route";
import { TEXTOS, type Idioma } from "@/lib/i18n";

type Mensaje = Turno & { hechos?: string[]; error?: boolean };

export default function Chat({ idioma }: { idioma: Idioma }) {
  const t = TEXTOS[idioma];
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => { fin.current?.scrollIntoView({ block: "nearest" }); }, [mensajes, pensando, abierto]);

  const enviar = async (nuevo: string) => {
    if (!nuevo.trim() || pensando) return;
    const lista: Mensaje[] = [...mensajes, { rol: "user", texto: nuevo.trim() }];
    setMensajes(lista);
    setTexto("");
    setPensando(true);

    let r: Respuesta;
    try {
      const respuesta = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hoy: new Date().toLocaleDateString("en-CA"),
          // Lo ya guardado va en el historial, para que no se anote dos veces
          turnos: lista.map((m) => ({ rol: m.rol, texto: [m.texto, ...(m.hechos ?? []).map((h) => `(✓ ${h})`)].join("\n") })),
        }),
      });
      r = await respuesta.json();
    } catch {
      r = { error: "chatFallo", hechos: [] };
    }

    setMensajes([...lista, { rol: "assistant", texto: r.error ? t[r.error] : r.texto ?? "", hechos: r.hechos, error: Boolean(r.error) }]);
    setPensando(false);
    if (r.hechos.length) void refrescar();
  };

  if (!abierto) {
    return (
      <button type="button" className="chat-boton" aria-label={t.abrirChat} onClick={() => setAbierto(true)}>
        <MessageCircle aria-hidden size={26} />
      </button>
    );
  }

  return (
    <section className="chat" role="dialog" aria-label={t.asistente} onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
      <div className="fila entre chat-titulo">
        <h2>{t.asistente}</h2>
        <button type="button" className="icono" aria-label={t.cerrarChat} onClick={() => setAbierto(false)}><X aria-hidden size={20} /></button>
      </div>

      <div className="chat-mensajes" aria-live="polite">
        {mensajes.length === 0 && (
          <>
            <p className="suave">{t.chatSaludo}</p>
            {t.chatEjemplos.map((e) => (
              <button type="button" key={e} className="chip" onClick={() => setTexto(e)}>{e}</button>
            ))}
          </>
        )}
        {mensajes.map((m, i) => (
          <div key={i} className={`burbuja ${m.rol}${m.error ? " mal" : ""}`}>
            {m.hechos?.map((h, n) => <p key={n} className="hecho"><Check aria-hidden size={16} />{h}</p>)}
            <p>{m.texto}</p>
          </div>
        ))}
        {pensando && <p className="suave chico">{t.pensando}</p>}
        <div ref={fin} />
      </div>

      <form className="fila" onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}>
        <input className="campo crece" autoFocus maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={t.chatEscribe} aria-label={t.chatEscribe} />
        <button className="icono" aria-label={t.enviar} disabled={pensando || !texto.trim()}><Send aria-hidden size={20} /></button>
      </form>
    </section>
  );
}
