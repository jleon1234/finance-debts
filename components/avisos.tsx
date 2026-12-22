"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TEXTOS, type Idioma } from "@/lib/i18n";

type Toast = { id: number; texto: string; mal: boolean };
type Pregunta = { texto: string; boton: string; peligro: boolean; responder: (si: boolean) => void };

// <Avisos> se conecta aquí; el resto de la app solo llama a toast() y confirmar()
let mostrarToast: (texto: string, mal: boolean) => void = () => {};
let preguntar: (p: Pregunta) => void = (p) => p.responder(false);

export const toast = (texto: string, mal = false) => mostrarToast(texto, mal);
export const confirmar = (texto: string, boton: string, peligro = false) =>
  new Promise<boolean>((responder) => preguntar({ texto, boton, peligro, responder }));

export default function Avisos({ idioma }: { idioma: Idioma }) {
  const t = TEXTOS[idioma];
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const siguiente = useRef(0);

  useEffect(() => {
    mostrarToast = (texto, mal) => {
      const id = ++siguiente.current;
      setToasts((l) => [...l.slice(-2), { id, texto, mal }]);
      setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), mal ? 6000 : 3500);
    };
    preguntar = setPregunta;
  }, []);

  useEffect(() => { if (pregunta) modal.current?.showModal(); }, [pregunta]);

  const responder = (si: boolean) => {
    pregunta?.responder(si);
    setPregunta(null);
    modal.current?.close();
  };

  return (
    <>
      <div className="toasts" aria-live="polite">
        {toasts.map((x) => (
          <p key={x.id} className={x.mal ? "toast mal" : "toast"}>
            {x.mal ? <CircleAlert aria-hidden size={20} /> : <CircleCheck aria-hidden size={20} />}
            {x.texto}
          </p>
        ))}
      </div>
      {/* Escape cuenta como "cancelar" */}
      <dialog ref={modal} className="ayuda modal" onCancel={() => responder(false)}>
        <p>{pregunta?.texto}</p>
        <div className="modal-botones">
          <button type="button" className="chip secundario" autoFocus onClick={() => responder(false)}>{t.cancelar}</button>
          <button type="button" className={pregunta?.peligro ? "chip peligro" : "chip"} onClick={() => responder(true)}>{pregunta?.boton}</button>
        </div>
      </dialog>
    </>
  );
}
