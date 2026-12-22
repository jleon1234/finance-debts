import Anthropic from "@anthropic-ai/sdk";
import { leerIdioma } from "@/lib/i18n-server";
import { modoDemo } from "@/lib/supabase/config";
import { crearClienteServidor } from "@/lib/supabase/server";
import { herramientas, instrucciones, type Hecho } from "@/lib/asistente";

export type Turno = { rol: "user" | "assistant"; texto: string };
export type Respuesta = { texto?: string; hechos: Hecho[]; error?: "chatDemo" | "chatSinClave" | "chatSinPermiso" | "chatFallo" };

const responder = (r: Omit<Respuesta, "hechos"> & { hechos?: Hecho[] }, status = 200) =>
  Response.json({ hechos: [], ...r }, { status });

export async function POST(pedido: Request) {
  if (modoDemo) return responder({ error: "chatDemo" });

  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  if (!data) return responder({ error: "chatSinPermiso" }, 401);

  // El registro está abierto: solo los correos autorizados pueden gastar créditos
  const permitidos = (process.env.CHAT_CORREOS ?? "").toLowerCase().split(",").map((c) => c.trim()).filter(Boolean);
  if (!process.env.ANTHROPIC_API_KEY || !permitidos.length) return responder({ error: "chatSinClave" });
  if (!permitidos.includes(String(data.claims.email ?? "").toLowerCase())) return responder({ error: "chatSinPermiso" }, 403);

  const cuerpo = (await pedido.json().catch(() => null)) as { turnos?: Turno[]; hoy?: string } | null;
  const turnos = (Array.isArray(cuerpo?.turnos) ? cuerpo.turnos : [])
    .filter((t) => (t.rol === "user" || t.rol === "assistant") && typeof t.texto === "string" && t.texto.trim())
    .slice(-12);
  while (turnos[0]?.rol === "assistant") turnos.shift();
  if (turnos.at(-1)?.rol !== "user") return responder({ error: "chatFallo" }, 400);
  const hoy = /^\d{4}-\d{2}-\d{2}$/.test(cuerpo?.hoy ?? "") ? cuerpo!.hoy! : new Date().toISOString().slice(0, 10);

  // Lo que sí se guardó se informa siempre, aunque falle la respuesta
  const hechos: Hecho[] = [];
  try {
    const contexto = { supabase, usuario: data.claims.sub, hoy, idioma: await leerIdioma(), hechos };
    const final = await new Anthropic({ timeout: 60_000 }).beta.messages.toolRunner({
      model: "claude-opus-5-6",
      max_tokens: 4000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thread: false,
      max_iterations: 8,
      system: await instrucciones(contexto),
      tools: herramientas(contexto),
      messages: turnos.map((t) => ({ role: t.rol, content: t.texto.slice(0, 2000) })),
    });
    const texto = final.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
    if (final.stop_reason !== "end_turn" || !texto) return responder({ error: "chatFallo", hechos });
    return responder({ texto, hechos });
  } catch (error) {
    console.error("chat:", error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
    return responder({ error: "chatFallo", hechos });
  }
}
