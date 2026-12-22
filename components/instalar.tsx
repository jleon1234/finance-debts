"use client";

import { Download, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TEXTOS, type Idioma } from "@/lib/i18n";

type Aviso = Event & { prompt: () => Promise<unknown> };

// Android/Chrome deja abrir el instalador; iPhone solo permite hacerlo a mano
export default function Instalar({ idioma }: { idioma: Idioma }) {
  const t = TEXTOS[idioma];
  const [instalada, setInstalada] = useState(true);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [iphone, setIphone] = useState(false);
  const ayuda = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setInstalada(matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    setIphone(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const guardar = (e: Event) => { e.preventDefault(); setAviso(e as Aviso); };
    const lista = () => setInstalada(true);
    window.addEventListener("beforeinstallprompt", guardar);
    window.addEventListener("appinstalled", lista);
    return () => {
      window.removeEventListener("beforeinstallprompt", guardar);
      window.removeEventListener("appinstalled", lista);
    };
  }, []);

  if (instalada) return null;

  const instalar = () => {
    if (!aviso) return ayuda.current?.showModal();
    void aviso.prompt();
    setAviso(null); // cada aviso solo sirve una vez
  };

  return (
    <>
      <button type="button" className="icono" aria-label={t.instalar} title={t.instalar} onClick={instalar}>
        <Download aria-hidden size={20} />
      </button>
      <dialog ref={ayuda} className="ayuda" aria-label={t.instalar}>
        <div className="fila entre">
          <h2>{t.instalar}</h2>
          <button type="button" className="icono" aria-label={t.cerrar} onClick={() => ayuda.current?.close()}><X aria-hidden size={20} /></button>
        </div>
        <ol>{(iphone ? t.pasosIphone : t.pasosOtros).map((p) => <li key={p}>{p}</li>)}</ol>
      </dialog>
    </>
  );
}
